import { clamp } from "../../systems/interaction/zones.js";

export function releaseMouse(p,bounds,now,random=Math.random){
  let last=now, turn=now, pause=0, vx=0, vy=0;
  const caught=p.onCatch;
  p.onCatch=()=>{
    pause=Infinity;
    caught();
    p.finish();
  };
  p.dodge=()=>{
    if(random()<.48){
      turn=last;
      pause=0;
      return true;
    }
    pause=last+380;
    return false;
  };
  p.advance=time=>{
    const dt=clamp((time-last)/1000,0,.08);
    last=time;
    if(time<pause)return;
    let x=p.x*6.4,y=p.y*3.4;
    if(time>=turn){
      const angle=Math.atan2(bounds.top+random()*(bounds.bottom-bounds.top)-y,
        bounds.left+random()*(bounds.right-bounds.left)-x);
      const speed=85+random()*95;
      vx=speed*Math.cos(angle);
      vy=speed*Math.sin(angle);
      turn=time+600+random()*850;
    }
    x+=vx*dt;
    y+=vy*dt;
    p.x=clamp(x,bounds.left+18,bounds.right-18)/6.4;
    p.y=clamp(y,bounds.top+18,bounds.bottom-18)/3.4;
    if(Math.abs(p.x*6.4-x)+Math.abs(p.y*3.4-y)>.01)turn=time;
    p.paint();
  };
  p.advance(now);
}
