import test from "node:test";
import assert from "node:assert/strict";
import { BREEDS } from "../components/pet/breeds.js";
import { pawCoats, pawPose } from "../components/pet/featherPaws.js";

test("both forepaws reach for the lure and alternate even at portrait edges",()=>{
  for(const breed of BREEDS){
    assert.ok(pawCoats[breed.id]);
    for(const portrait of [false,true]){
      for(const target of [{x:0,y:45},{x:25,y:0},{x:25,y:100},{x:100,y:45}]){
        for(const side of [-1,1]){
          const a=pawPose(breed,side,target,0,portrait,false);
          const b=pawPose(breed,side,target,Math.PI,portrait,false);
          assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>8,breed.id);
          assert.ok((a.x-a.cx)*(target.x*6.4-a.cx)+(a.y-a.cy)*(target.y*3.4-a.cy)>0);
          assert.equal(a.swipe,side===1?1:0);
        }
      }
    }
  }
});
test("all nine 3D coats have a texture, skin and seven tail joints",()=>{
  for (const breed of BREEDS) {
    const bytes=readFileSync(new URL("../public/"+breed.id+".glb",import.meta.url));
    assert.equal(bytes.toString("ascii",0,4),"glTF");
    const doc=JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12)));
    const mesh=doc.nodes.find(node=>node.mesh!==undefined);
    const bones=doc.skins[mesh.skin].joints.map(id=>doc.nodes[id].name);
    for(const joint of ["Torso","Neck","Head","EarA","EarB",...Array.from({length:7},(_,i)=>"Tail"+i)])
      assert.ok(bones.includes(joint),breed.id+" "+joint);
    const attrs=doc.meshes[mesh.mesh].primitives[0].attributes;
    for(const key of ["TEXCOORD_0","WEIGHTS_0","JOINTS_0"])
      assert.equal(doc.accessors[attrs[key]].count,doc.accessors[attrs.POSITION].count,breed.id);
    assert.ok(doc.images[0].bufferView!==undefined,breed.id);
  }
});
import { createTail } from "../components/pet/tailPhysics.js";
import { SPINE, bodyOffset, furY } from "../systems/interaction/zones.js";

test("changing body size keeps curled tails in place and touch coordinates aligned", () => {
  for (const breed of BREEDS.slice(1)) {
    assert.equal(hitPart(breed, ...breed.spine.at(-1), 1), "tail", breed.id);
    for (const [x, y] of breed.spine) {
      assert.equal(Math.abs(bodyOffset(breed, x, y)), 0, breed.id);
    }
    for (const fat of [-1, 1]) {
      for (let x = 25; x <= 70; x += 2) {
        let previous = 0;
        for (let y = 15; y <= 82; y++) {
          const screen = y + fat * bodyOffset(breed, x, y);
          assert.ok(screen > previous, breed.id);
          assert.ok(Math.abs(furY(breed, x, screen, fat) - y) < .02, breed.id);
          previous = screen;
        }
      }
    }
  }
});

test("tail rotation stays smooth during dragging and preserves tip width", () => {
  const aspect = 2016 / 1072;
  for (const breed of BREEDS) {
    const spine = breed.spine || SPINE;
    const radius = breed.tailRadius || 7.5;
    const tail = createTail(spine, radius, aspect, breed.id);
    assert.equal(tail.weight(...spine[0]), 0);
    // The lower flank used to move with the curled tip.
    for (let x = 25; x <= 59; x++) {
      for (let y = 30; y <= 62; y++) assert.equal(tail.weight(x, y), 0, breed.id);
    }
    const [x, y] = spine.at(-1);
    for (const side of [-1, 1]) {
      assert.equal(tail.weight(x + side * radius * .95 / aspect, y), 1);
    }
    let last = 0;
    for (let i = 0; i < 360; i++) {
      const drag = { tail: true, startX: x, x: i < 180 ? 0 : 100 };
      const mood = { happiness: 80, anger: i > 60 ? 100 : 0 };
      const { sin, cosDelta } = tail.step(1 / 60, mood, [drag], false);
      assert.ok(Math.abs(sin) <= .09 && Math.abs(sin - last) < .03);
      assert.ok(Math.abs(Math.hypot(sin, 1 + cosDelta) - 1) < 1e-6);
      last = sin;
    }
  }
});
test("angry flicks move farther and faster than happy sweeps at different frame rates", () => {
  for (const fps of [30, 60, 120]) {
    for (const breed of BREEDS) {
      function measure(anger) {
        const tail = createTail(breed.spine || SPINE, breed.tailRadius || 7.5, 2016 / 1072, breed.id);
        let peak = 0, speed = 0, previous = 0;
        for (let i = 0; i < fps * 6; i++) {
          const { sin } = tail.step(1 / fps, { anger, happiness: 100 - anger }, [], false);
          peak = Math.max(peak, Math.abs(sin));
          speed = Math.max(speed, Math.abs(sin - previous) * fps);
          previous = sin;
        }
        return { peak, speed };
      }
      const happy = measure(0), angry = measure(95);
      assert.ok(happy.peak > .01 && angry.peak > happy.peak * 2);
      assert.ok(angry.speed > happy.speed * 3 && angry.peak <= .09);
    }
  }
});
import { canComfort, hitPart, keyboardStroke, shouldReactToMove } from "../systems/interaction/zones.js";
import { BODY_PARTS, createMood, finishFury, touchMood as touch } from "../systems/mood.js";


test("Space and T start on the intended part for every cat", () => {
  for (const breed of BREEDS) {
    for (const tail of [false, true]) {
      const { x, y, part } = keyboardStroke(breed, tail);
      assert.equal(part, tail ? "tail" : "back");
      assert.equal(hitPart(breed, x, y), part, breed.id);
    }
  }
  const key = { keyboard: true, onFur: true, lastMoodAt: 0, reaction: "comfort" };
  assert.equal(shouldReactToMove(key, 650, 15), false);
  assert.equal(canComfort(key, 650), false);
});

test("body width changes preserve the original touch zone", () => {
  assert.equal(hitPart(BREEDS[0], 43, 39), "belly");
  for (const breed of BREEDS) {
    for (const x of [37, 43, 45, 50, 52]) {
      for (const y of [44, 47, 50]) assert.equal(hitPart(breed, x, y), "back", breed.id);
    }
    assert.equal(hitPart(breed, 43, 57), "belly");
  }
  for (const fat of [-1, 0, 1]) {
    assert.equal(hitPart(BREEDS[0], 43, 47 - 3 * (1 + .38 * fat), fat), "back");
  }
});

test("stroking the favorite spot does not postpone comfort", () => {
  const p = { onFur: true, reaction: "comfort", part: "cheeks", currentPart: "cheeks", lastMoodAt: 0 };
  assert.equal(shouldReactToMove(p, 480, 4), false);
  assert.equal(canComfort(p, 600), false);
  assert.equal(canComfort(p, 720), true);
  p.currentPart = "ears";
  assert.equal(canComfort(p, 720), false);
  assert.equal(shouldReactToMove(p, 720, 4), true);
  p.onFur = false;
  assert.equal(shouldReactToMove(p, 720, 4), false);
});

test("at 70% anger every spot responds and sensitive touches can reach 100%", () => {
  const mood = { ...createMood(), phase: "sulking", anger: 70 };
  for (const part of Object.keys(BODY_PARTS)) {
    const next = touch(mood, part);
    if (["cheeks", "head", "back"].includes(part)) {
      assert.equal(next.reaction, "comfort");
      assert.equal(next.anger, part === "back" ? 64 : 55);
    } else {
      assert.ok(next.anger > 70);
      assert.equal(next.reaction, next.anger === 100 ? "furious" : "grumpy");
    }
  }
  assert.equal(touch(touch(mood, "belly"), "belly").phase, "furious");
});

test("fury blocks input briefly and staying at 100% does not trigger another video", () => {
  const furious = touch(touch(createMood(), "tail"), "tail");
  assert.equal(furious.phase, "furious");
  assert.equal(touch(furious, "cheeks"), furious);
  let mood = finishFury(furious);
  assert.equal(mood.showVideo, true);
  assert.equal(touch(mood, "tail").phase, "sulking");
  assert.equal(touch(mood, "head").anger, 85);
  for (let i = 0; i < 5; i++) {
    assert.equal(mood.phase, "sulking");
    mood = touch(mood, "cheeks");
  }
  assert.equal(mood.phase, "calm");
  assert.equal(mood.anger, 25);
  assert.equal(createMood().showVideo, false);
});

test("moving tail maps back to its source triangle, not the previous position", async () => {
  const { meshSource } = await import("../systems/interaction/zones.js");
  const mesh = { indices: [0,1,2], uv: [.7,.25,.75,.25,.7,.2], breath: 1 };
  for (const offset of [-.04, 0, .04]) {
    mesh.positions = [.4+offset,-.5,.5+offset,-.5,.4+offset,-.6];
    const p = meshSource(mesh, 71 + offset*50, 76);
    assert.ok(Math.abs(p.x - 71) < .001 && Math.abs(p.y - 76) < .001);
    if (offset > 0) assert.equal(meshSource(mesh, 71, 76), null);
  }
});

import { coolDown } from "../systems/mood.js";
test("idle anger drops to zero without interrupting fury", () => {
  let m = { ...createMood(), anger: 35, phase: "sulking" };
  assert.equal(coolDown(m).phase, "calm");
  for (let i=0;i<10;i++) m=coolDown(m);
  assert.equal(m.anger,0);
  assert.equal(coolDown({...m,anger:100,phase:"furious"}).anger,100);
});

import { nap } from "../systems/mood.js";
test("eight gentle strokes allow sleep and the next touch wakes without anger",()=>{
  let m=createMood();
  for(let i=0;i<8;i++){assert.equal(nap(m).sleeping,false);m=touch(m,"back")}
  assert.equal(nap(m).sleeping,true);
  assert.equal(touch(nap(m),"tail").reaction,"awake");
});

import { feed } from "../systems/mood.js";
test("pate calms and feeds without exceeding limits",()=>{
  const m=feed(touch(createMood(),"tail"));
  assert.equal(m.anger,22);assert.equal(m.happiness,60);
  assert.equal(feed(feed(feed(m))).happiness,100);
});

test("brushing back rewards more than petting and tail stays sensitive",()=>{
  assert.equal(touch(createMood(),"back","brush").happiness,62);
  assert.equal(touch(createMood(),"tail","brush").anger,52);
});

import { PetAudio } from "../systems/audio/PetAudio.js";
import { readFileSync } from "node:fs";
test("real cat audio files and loop stop",()=>{
  const audio = new PetAudio();
  for(const name of ["Meow","Cat_purring"]) {
    const file=readFileSync("public/audio/"+name+".ogg");
    assert.equal(file.toString("ascii",0,4),"OggS");
    audio.recordings.set(name,file);
  }
  let stopped=false;
  audio.ctx={currentTime:0,createGain:()=>({gain:{linearRampToValueAtTime(){}},connect(){}}),
    createBufferSource:()=>({connect(){},start(){},stop(){stopped=true}})};
  audio.startPurr();
  assert.equal(audio.purrNodes.o.loop,true);
  audio.stopPurr();
  assert.ok(stopped);
});

import { earWeight } from "../systems/interaction/zones.js";
test("ear flick never pulls the back or tail",()=>{
 assert.ok(earWeight(BREEDS[0],10,57)<0);
 assert.ok(earWeight(BREEDS[6],28,44)<0);
 assert.equal(earWeight(BREEDS[6],22,54),0);
 assert.ok(Math.abs(earWeight(BREEDS[8],27,49)) < .5);
 for(const b of BREEDS) {
   assert.ok(earWeight(b,b.spine?22:13,b.spine?27:32)>0);
   assert.equal(earWeight(b,42,38),0);
 }
});

import { headWeight } from "../systems/interaction/zones.js";
test("turn pivots at neck without moving the back",()=>{
 for(const b of BREEDS) {assert.equal(headWeight(b,13),1);assert.equal(headWeight(b,37),0)}
});

test("happiness reaches 100 then falls after a tail touch",()=>{
 let m=createMood();for(let i=0;i<4;i++) m=touch(m,"head");
 assert.equal(m.happiness,100);assert.equal(touch(m,"tail").happiness,90);
});

test("playing with feather is positive even while sulking",()=>{
 assert.equal(touch({...createMood(),phase:"sulking",anger:70},"toy").anger,64);
});

import { chase } from "../systems/interaction/zones.js";
test("laser chase stays in bounds and returns home",()=>{
 assert.deepEqual(chase({laser:true,x:122,y:-40}),[9,-7]);assert.deepEqual(chase(null),[0,0]);
});

test("bond reduces irritation and improves comforting",()=>{
 const m={...createMood(),anger:50};
 assert.ok(touch(m,"belly","hand",100).anger < touch(m,"belly").anger);
 assert.ok(touch(m,"head","hand",100).anger < touch(m,"head").anger);
});

import { resumeMood } from "../systems/mood.js";
test("offline rest never reopens video on resume",()=>{
 const m={time:0,happiness:15,anger:100,phase:"furious"};
 assert.equal(resumeMood(m,1000).phase,"sulking");
 assert.equal(resumeMood(m,30000).anger,0);
 assert.equal(resumeMood(m,30000).happiness,15);
});

import { buzz } from "../systems/mood.js";
test("short haptics only on angry touches, including unsupported devices",()=>{
 const pulses=[],device={vibrate:ms=>pulses.push(ms)};
 for(const reaction of ["liked","grumpy","comfort","furious"])buzz(device,reaction);
 assert.deepEqual(pulses,[18,45]);assert.equal(buzz({},"grumpy"),false);
});

test("nine separate scenery plates exist",()=>{
 assert.equal(new Set(BREEDS.map(b=>b.scene.plate)).size,9);
 for(const b of BREEDS)assert.equal(readFileSync("public"+b.scene.plate).toString("ascii",8,12),"WEBP");
});

import {unlock} from "../systems/awards.js";
const award=(before,part)=>unlock({seen:[]},before,touch(before,part),"orange");
test("first pet excludes toys and irritated touches",()=>{
 assert.ok(award(createMood(),"back").first);
 assert.ok(!award(createMood(),"tail").first);
 assert.ok(!award(createMood(),"toy").first);
});

test("gold at full happiness",()=>{assert.ok(award({...createMood(),happiness:90},"head").gold);assert.ok(!award(createMood(),"head").gold)});

test("calming badge only when recovering",()=>{assert.ok(award({...createMood(),phase:"sulking",anger:40},"head").calm);assert.ok(!award(createMood(),"head").calm)});

test("fury badge requires max anger",()=>{assert.ok(!award(createMood(),"tail").fury);assert.ok(award(touch(createMood(),"tail"),"tail").fury)});

test("nine different cats unlock collection, repeats do not count",()=>{let h={seen:[]};const m=createMood();for(const b of BREEDS){assert.ok(!h.all);for(let i=0;i<2;i++)h=unlock(h,m,touch(m,"back"),b.id)}assert.ok(h.all)});

test("toy play does not count as strokes or put a cat to sleep",()=>{
  let m=createMood();
  for(let i=0;i<10;i++) m=touch(m,"toy","laser");
  assert.equal(nap(m).sleeping,false);
  assert.equal(m.strokes,0);
});
import { furSpring, followTarget } from "../components/pet/motion.js";
test("fur settles and laser follows consistently across refresh rates",()=>{
 const sample=fps=>{
   let x=1,v=0,p=0,s=0;
   const [a,b,c,d]=furSpring(1/fps);
   for(let i=0;i<fps/2;i++){
     [x,v]=[a*x+b*v,c*x+d*v];
     [p,s]=followTarget(p,s,1,1/fps,8);
     assert.ok(x>=0 && x<=1 && p>=0 && p<=1);
   }
   return [x,p];
 };
 const expected=sample(60);
 for(const fps of [30,90,144])sample(fps).forEach((n,i)=>assert.ok(Math.abs(n-expected[i])<1e-9));
});
