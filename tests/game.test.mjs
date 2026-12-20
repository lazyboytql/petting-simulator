import { createHunt } from "../components/pet/featherHunt.js";
import test from "node:test";
import assert from "node:assert/strict";
import { BREEDS } from "../components/pet/breeds.js";
import { forelegGeometry, pawCoats } from "../components/pet/featherPaws.js";

test("all forelegs have complete texture coordinates and a tapered wrist",()=>{
  for(const breed of BREEDS)for(const side of [-1,1]){
    const mesh=forelegGeometry(breed,side);
    const {position,normal,color,uv}=mesh.attributes;
    for(const attr of [position,normal,color,uv]){
      assert.equal(attr.count,position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(uv.array.every(n=>n>=0 && n<=1));
    const span=row=>position.getX(row*64+16)-position.getX(row*64+48);
    assert.ok(span(6)<span(2) && span(6)<span(9),breed.id);
    mesh.dispose();
  }
});

test("only contact during a pounce scores, once per held lure",()=>{
  for(const breed of BREEDS){
    assert.ok(pawCoats[breed.id]);
    const hunt=createHunt(breed,()=>.5);
    let hits=0,resumes=0;
    const hand={toy:true,onCatch:()=>hits++,onResume:()=>resumes++};
    for(const [x,y] of [[57,45],[0,45],[50,0],[50,100],[100,45],[50,50]]){
      Object.assign(hand,{x,y});
      const before=hits;
      for(let i=0;i<210;i++){
        const last=hits;
        const pose=hunt(hand,1/60);
        if(i<15)assert.equal(hits,before);
        if(hits>last)assert.ok(pose.paws.some(p=>Math.hypot(p.worldX-x*6.4,p.worldY-y*3.4)<=16*pose.scale));
      }
      assert.equal(hits,before+1,breed.id);
      assert.equal(resumes,before);
    }
    for(let i=0;i<120;i++)assert.equal(hunt(null,1/60).paws.length,0);
    assert.equal(hunt(null,1/60).active,false);
  }
});

test("dodging a committed swipe misses and the cat tries again",()=>{
  const hunt=createHunt(BREEDS[0],()=>.5);
  let hits=0;
  const h={toy:true,x:15,y:50,onCatch:()=>hits++};
  for(let i=0;i<120;i++)if(hunt(h,.02).paws[0].swipe>.1)break;
  h.x=90;
  for(let i=0;i<23;i++)hunt(h,.02);
  assert.equal(hits,0);
  for(let i=0;i<160;i++)hunt(h,.02);
  assert.equal(hits,1);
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
import { BODY_PARTS, createMood, touchMood as touch } from "../systems/mood.js";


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

test("fury requires comforting strokes even after reloading", () => {
  const furious = touch(touch(createMood(), "tail"), "tail");
  assert.equal(furious.phase, "furious");
  assert.equal(touch(furious,"tail"),furious);
  let m=touch(furious,"cheeks");
  assert.equal(m.anger,85);
  m=resumeMood({...m,time:0},60000);
  assert.equal(m.anger,85);
  assert.equal(touch(m,"toy"),m);
  assert.equal(coolDown(m),m);
  for(let i=0;i<4;i++)m=touch(m,"head");
  assert.equal(m.phase,"calm");
  assert.equal(m.needsComfort,false);
  assert.equal(feed(furious),furious);
  assert.equal(coolDown(furious),furious);
  assert.equal(createMood().anger,0);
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

import { tickNeeds } from "../systems/mood.js";
import { gestures } from "../components/pet/catGestures.js";
import { toys } from "../components/pet/toys.js";
import { progress } from "../systems/awards.js";

test("hunger recovers after meals and removes the refusal at 10%",()=>{
  const full={...feed({...createMood(),hunger:20}),reaction:"full"};
  assert.equal(full.hunger,0);
  assert.equal(tickNeeds(full,false,full.lastMeal+39999).reaction,"full");
  const ready=tickNeeds(full,false,full.lastMeal+40000);
  assert.equal(ready.hunger,10);
  assert.equal(ready.reaction,null);
});
test("exhaustion ends a hunt and rest allows play again",()=>{
  let m=tickNeeds({...createMood(),energy:3,part:"toy"},true);
  assert.equal(m.energy,0);
  assert.equal(m.part,null);
  assert.equal(m.reaction,"rest");
  for(let i=0;i<9;i++)m=tickNeeds(m,false);
  assert.equal(m.energy,27);
  assert.equal(m.reaction,null);
  assert.equal(tickNeeds({...m,sleeping:true},false).energy,33);
});
test("each cat has a playable preference and individual temperament",()=>{
  assert.equal(new Set(BREEDS.map(b=>b.personality)).size,9);
  for(const cat of BREEDS){
    const favorite=cat.favorite;
    const part=toys[favorite]?"toy":favorite==="brush"?"back":favorite;
    const tool=toys[favorite]||favorite==="brush"?favorite:"hand";
    const m=createMood();
    assert.equal(touch(m,part,tool,0,cat).happiness,touch(m,part,tool).happiness+3);
    assert.equal(touch(m,"tail","hand",0,cat).anger,52+cat.sensitivity);
  }
});
test("idle gestures extend, groom, yawn, settle and retract",()=>{
  const pose={cx:134,cy:162};
  assert.equal(gestures(6,pose).paws.length,2);
  assert.equal(gestures(13.5,pose).paws.length,1);
  assert.ok(gestures(21,pose).yawn>.9);
  assert.ok(gestures(25,pose).settle>.9);
  assert.equal(gestures(30,pose).paws.length,0);
});
test("progress is capped and old saved awards remain complete",()=>{
  assert.equal(progress("hunter",{seen:[],catches:3}),"3/5");
  assert.equal(progress("hunter",{seen:[],catches:7}),"5/5");
  assert.equal(progress("chef",{seen:[],chef:true}),"3/3");
});
import { drawFood } from "../systems/food.js";
test("food follows the muzzle, never a paw, and is eaten once after contact",()=>{
  for(const breed of BREEDS){
    const hunt=createHunt(breed);
    let meals=0;
    const food={food:true,x:80,y:40,onEat:()=>meals++};
    for(let i=0;i<90;i++){
      food.x=i%12<6?15:85;
      assert.equal(hunt(food,1/60).paws.length,0);
    }
    assert.equal(meals,0);
    food.x=60;
    for(let i=0;i<240;i++)hunt(food,1/60);
    assert.equal(meals,1);
    assert.equal(hunt(null,.02,true).active,false);
  }
});

test("rice requires uninterrupted muzzle contact for the selected 1, 2 or 3 seconds",()=>{
  for(const waitMs of [1000,2000,3000]){
    let time=0,meals=0,waiting=false;
    const hunt=createHunt(BREEDS[0],Math.random,()=>time);
    const rice={food:true,waitMs,x:20,y:50,onHesitate:value=>waiting=value,onEat:()=>meals++};
    const approach=()=>{for(let i=0;i<180&&!waiting;i++)hunt(rice,1/60);assert.ok(waiting)};
    approach();
    time=waitMs-1;
    hunt(rice,.02);
    assert.equal(meals,0);
    rice.x=80;
    hunt(rice,.02);
    assert.equal(waiting,false);
    approach();
    time+=waitMs-1;
    hunt(rice,.02);
    assert.equal(meals,0);
    time++;
    hunt(rice,.02);
    hunt(rice,.02);
    assert.equal(meals,1);
  }
});

test("food draw uses 55/30/15 weighted intervals",()=>{
  const counts={};
  for(let i=0;i<100;i++){
    const {id}=drawFood(()=>i/100);
    counts[id]=(counts[id]||0)+1;
  }
  assert.deepEqual(counts,{pate:55,soup:30,rice:15});
});

test("meals count distinct dishes and breeds without petting badges",()=>{
  const before={...createMood(),happiness:90};
  let history={seen:[]};
  for(const breed of BREEDS){
    for(const dish of ["pate","pate","rice"])
      history=unlock(history,before,feed(before,dish),breed.id);
  }
  assert.ok(history.dinner && !history.chef && !history.gold && !history.first);
  history=unlock(history,before,feed(before,"soup"),"orange");
  assert.ok(history.chef);
});

test("achievements track catches, matching laser partners and distinct brushed cats",()=>{
  const before=createMood();
  let h={seen:[]};
  const play=(tool,id,part="toy")=>{h=unlock(h,before,touch(before,part,tool),id)};
  play("laser","bengal");
  for(let i=0;i<4;i++)play("feather","orange");
  assert.ok(!h.hunter && !h.playmate);
  play("feather","bengal");
  assert.ok(h.hunter && h.playmate);
  for(const id of ["orange","orange","siamese"])play("brush",id,"back");
  assert.ok(!h.groomer);
  play("brush","bengal","back");
  assert.ok(h.groomer);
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

import { PetAudio, calls, catCall } from "../systems/audio/PetAudio.js";
test("each touch zone has its own cat cue and all clips exist",()=>{
  const before=createMood();
  const sounds=Object.keys(BODY_PARTS).map(zone=>{
    const cue=catCall(zone,touch(before,zone),before);
    assert.equal(cue,zone);
    return calls[cue].join("/");
  });
  assert.equal(new Set(sounds).size,9);
  for(const [name] of Object.values(calls)){
    const ext=name==="Meow"?"ogg":"mp3";
    assert.ok(readFileSync("public/audio/"+name+"."+ext).length>1000);
  }
});
test("toy catches and strong feelings select the right call",()=>{
  const before=createMood();
  for(const [tool,sound] of Object.entries({laser:"dot",yarn:"kick",mouse:"happy",feather:"caught"})){
    assert.equal(catCall("toy",touch(before,"toy",tool),before),sound);
  }
  assert.equal(catCall("head",touch({...before,happiness:98},"head"),before),"happy");
  assert.equal(catCall("tail",touch(touch(before,"tail"),"tail"),before),"furious");
  assert.equal(catCall("back",touch(before,"back","brush"),before),"brush");
});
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

test("dragging the laser outside the frame cannot award a hit",()=>{
  const hunt=createHunt(BREEDS[0],()=>.5);
  let hits=0;
  const dot={toy:true,x:122,y:-40,onCatch:()=>hits++};
  for(let i=0;i<180;i++)hunt(dot,.02);
  assert.equal(hits,0);
  dot.x=80;dot.y=40;
  for(let i=0;i<180;i++)hunt(dot,.02);
  assert.equal(hits,1);
  assert.equal(hunt(null,.02,true).active,false);
});

test("bond reduces irritation and improves comforting",()=>{
 const m={...createMood(),anger:50};
 assert.ok(touch(m,"belly","hand",100).anger < touch(m,"belly").anger);
 assert.ok(touch(m,"head","hand",100).anger < touch(m,"head").anger);
});

import { resumeMood } from "../systems/mood.js";
test("reload preserves the lock until replay",()=>{
 const m={time:0,happiness:15,anger:100,phase:"furious"};
 assert.equal(resumeMood(m,1000).phase,"furious");
 assert.equal(resumeMood(m,30000).anger,100);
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
