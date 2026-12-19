import test from "node:test";
import assert from "node:assert/strict";
import { BREEDS } from "../components/pet/breeds.js";
import { createHunt } from "../components/pet/featherHunt.js";
import { createCarton } from "../components/pet/carton.js";
import { rollBall } from "../components/pet/rollingYarn.js";

const bounds={left:64,right:574,top:12,bottom:325};

test("yarn starts on release, bounces, receives two-paw kicks and expires at 5 seconds",()=>{
  for(const breed of BREEDS){
    let time=0,kicks=0;
    const hunt=createHunt(breed,()=>.5,()=>time);
    const ball={x:50,y:50,startX:50,startY:50,toy:true,toyId:"yarn",onCatch:()=>kicks++};
    assert.equal(hunt(ball,.02).look,0);
    rollBall(ball,bounds,time);
    for(time=20;time<5000;time+=20){
      const before=kicks;
      const pose=hunt(ball,.02);
      assert.ok(ball.x*6.4>=bounds.left && ball.x*6.4<=bounds.right);
      assert.ok(ball.y*3.4>=bounds.top && ball.y*3.4<=bounds.bottom);
      if(before!==kicks){
        assert.equal(pose.paws.length,2);
        assert.ok(pose.paws.every(p=>p.swipe>.5));
      }
    }
    assert.ok(kicks>=2,breed.id);
    const end=ball.roll;
    assert.equal(hunt(ball,.02).paws.length,0);
    assert.equal(end,ball.roll);
  }
});

test("carton stays during petting and exits only for a released ball or food",()=>{
  for(const breed of BREEDS)for(const food of [false,true]){
    let time=0,stage;
    const box=createCarton({x:5,y:90},bounds,breed,s=>stage=s,()=>time);
    const hunt=createHunt(breed,()=>.5,()=>time);
    const step=hand=>hunt(hand,.02,false,100,box);
    step(null);
    assert.equal(stage,"turning");
    time=1100;
    const ready=step(null);
    assert.equal(stage,"ready");
    assert.equal(ready.paws.length,2);
    assert.ok(ready.swish && ready.wiggle);
    time=1850;
    assert.ok(step(null).jump>.9);
    time=2400;
    const {x,y}=step(null);
    time=60000;
    assert.equal(step({down:true,x:50,y:50}).x,x);
    const ball={toy:true,toyId:"yarn",x:25,y:50,startX:20,startY:50};
    assert.equal(step(ball).y,y);
    assert.equal(stage,"inside");
    rollBall(ball,bounds,time);
    step(food?{food:true,x:75,y:55}:ball);
    assert.equal(stage,"leaving");
    time+=800;
    step(null);
    assert.equal(stage,"gone");
  }
});
