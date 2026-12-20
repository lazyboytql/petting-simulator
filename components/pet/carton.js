import { clamp } from "../../systems/interaction/zones.js";

const mix=(a,b,t)=>a+(b-a)*t;
function smooth(t){
  const u=clamp(t,0,1);
  return u*u*(3-2*u);
}

// Positions use the same top-down plane as the skinned cat and hit testing.
export function createCarton(point,bounds,breed,change,now=()=>performance.now()){
  // Centre the opening under the belly, excluding the curled tail.
  const width=234;
  const [mid,size,depth]={
    orange:[281,.82,106],
    "british-longhair":[283,1,126],
    "british-shorthair":[280,.96,124],
    ragdoll:[282,1.04,126],
    siamese:[282,1,104],
    "maine-coon":[282,1.08,122],
    persian:[286,1.07,128],
    bengal:[280,.98,106],
    "scottish-fold":[283,1,120],
  }[breed.id];
  const center=mid-(breed.spine?31:44);
  const height=depth*.74;
  const x=clamp(point.x*6.4,bounds.left+214,bounds.right-214);
  const direction=x<=320?1:-1;
  const y=clamp(point.y*3.4,bounds.top+(direction>0?100:146),bounds.bottom-(direction>0?146:100));
  const angle=direction>0?0:(y<170?Math.PI:-Math.PI);
  const run=direction*Math.min(246,(direction>0?bounds.right-x:x-bounds.left)-65);
  const start=now();
  let stage="",origin,exitAt,exitFrom,requested;
  function transition(next){
    if(stage===next)return;
    stage=next;
    change(next);
  }

  function step(pose,target,still){
    const time=now();
    if(!origin){
      const pivot=center-pose.cx;
      origin={x:pose.x+Math.cos(pose.angle)*pivot*pose.scale,
        y:pose.y+Math.sin(pose.angle)*pivot*pose.scale,angle:pose.angle,scale:pose.scale};
    }
    target=target || requested;
    if(target && exitAt===undefined){
      exitAt=time;
      const pivot=(center-pose.cx)*pose.scale;
      const mx=pose.x+Math.cos(pose.angle)*pivot,my=pose.y+Math.sin(pose.angle)*pivot;
      const dx=target.x*6.4-mx,dy=target.y*3.4-my;
      const heading=Math.hypot(dx,dy)<40 ? (direction>0?Math.PI:0) : Math.atan2(-dy,-dx);
      const delta=heading-pose.angle;
      exitFrom={mx,my,angle:pose.angle,scale:pose.scale,
        turn:Math.atan2(Math.sin(delta),Math.cos(delta)),heading};
    }
    const elapsed=(time-start)/1000;
    const turn=still?1:smooth(elapsed/.8);
    const ready=still?0:Math.sin(Math.PI*clamp((elapsed-.72)/.97,0,1));
    const lift=still?1:clamp((elapsed-1.56)/.64,0,1);
    const jump=Math.sin(Math.PI*lift);
    const landing=smooth(lift);
    const facing=mix(origin.angle,angle,turn);
    const scale=mix(mix(origin.scale,.43,turn),size,landing)+jump*.115;
    const pivot=(center-pose.cx)*scale;
    const midX=mix(origin.x,x+run,turn)-run*landing;
    const midY=mix(origin.y,clamp(y,95,245),turn)*(1-landing)+y*landing;
    const next={active:true,angle:facing,scale,look:0,chew:0,lip:0,paws:[],
      tuck:smooth((lift-.25)/.75),
      x:midX-Math.cos(facing)*pivot,
      y:midY-Math.sin(facing)*pivot-direction*(breed.spine?5:0)*scale-26*jump,
      wiggle:ready*Math.sin(elapsed*28),swish:ready*Math.sin(elapsed*12),jump};
    if(exitAt!==undefined){
      const t=still?1:clamp((time-exitAt)/720,0,1);
      const leap=clamp((t-.36)/.64,0,1);
      const arc=Math.sin(leap*Math.PI);
      const angle=exitFrom.angle+exitFrom.turn*smooth(t/.55);
      const scale=mix(exitFrom.scale,.52,smooth(t))+.09*arc;
      const offset=(center-pose.cx)*scale;
      const mx=clamp(exitFrom.mx-Math.cos(exitFrom.heading)*152,bounds.left+94,bounds.right-94);
      const my=clamp(exitFrom.my-Math.sin(exitFrom.heading)*130,bounds.top+88,bounds.bottom-88);
      Object.assign(next,{angle,scale,jump:arc,wiggle:0,swish:0,tuck:next.tuck*(1-smooth(t/.55)),
        x:mix(exitFrom.mx,mx,smooth(leap))-Math.cos(angle)*offset,
        y:mix(exitFrom.my,my,smooth(leap))-Math.sin(angle)*offset-arc*25});
      transition(t>=1?"gone":"leaving");
    }else{
      transition(lift===1?"inside":lift>0?"jumping":elapsed<.72?"turning":"ready");
      if(lift<1 && (ready>.001 || jump>.001)){
        const spread=34-ready*22;
        const reach=44+ready*63+jump*76;
        next.paws=[-1,1].map(side=>{
          const lateral=side*spread;
          return {side,swipe:ready,x:pose.cx-reach,y:pose.cy+lateral,
            worldX:next.x-direction*reach*scale,worldY:next.y+direction*lateral*scale};
        });
      }
    }
    return Object.assign(pose,next);
  }
  return {step,leave:point=>{requested=point},style:{left:x/6.4+"%",top:y/3.4+"%",width:width/6.4+"%",height:height/3.4+"%"}};
}
