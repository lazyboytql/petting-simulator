import { clamp } from "../../systems/interaction/zones.js";

export const ballLifetime=5000;

// The play plane is 640 by 340, including cropped margins in portrait.
export function playBounds(surface){
  const area=surface.getBoundingClientRect();
  const view=surface.parentElement.getBoundingClientRect();
  const portrait=getComputedStyle(surface).getPropertyValue("--portrait").trim()==="1";
  const horizontal=[(view.left-area.left)/area.width,(view.right-area.left)/area.width];
  const vertical=[(view.top-area.top)/area.height,(view.bottom-area.top)/area.height];
  const [l,r]=portrait?vertical:horizontal,[t,b]=portrait?horizontal:vertical;
  return {left:Math.max(l,0)*640,right:Math.min(r,1)*640,top:Math.max(0,t)*340,bottom:Math.min(b,1)*340};
}

export function rollBall(p,bounds,now){
  const dx=(p.x-p.startX)*6.4,dy=(p.y-p.startY)*3.4;
  const moved=Math.hypot(dx,dy);
  const angle=moved>6?Math.atan2(dy,dx):Math.atan2(50-p.y,50-p.x)+.42;
  const speed=clamp(118+moved,118,280);
  let vx=speed*Math.cos(angle),vy=speed*Math.sin(angle),last=now,side=1;
  const radius=16;
  p.expires=now+ballLifetime;
  p.advance=time=>{
    const dt=clamp((time-last)/1000,0,.12);
    last=time;
    const x=p.x*6.4+vx*dt,y=p.y*3.4+vy*dt;
    p.x=clamp(x,bounds.left+radius,bounds.right-radius)/6.4;
    p.y=clamp(y,bounds.top+radius,bounds.bottom-radius)/3.4;
    p.roll=(p.roll||0)+Math.hypot(vx,vy)*dt*180/(Math.PI*radius)*Math.sign(vx||vy);
    if(x<bounds.left+radius)vx=Math.abs(vx)*.83;
    if(x>bounds.right-radius)vx=-Math.abs(vx)*.83;
    if(y<bounds.top+radius)vy=Math.abs(vy)*.83;
    if(y>bounds.bottom-radius)vy=-Math.abs(vy)*.83;
    vx*=Math.exp(-1.55*dt);
    vy*=Math.exp(-1.55*dt);
    p.paint?.();
  };
  p.kick=heading=>{
    const direction=heading+Math.PI+side*.47;
    side*=-1;
    vx=270*Math.cos(direction);
    vy=270*Math.sin(direction);
  };
  p.advance(now);
}
