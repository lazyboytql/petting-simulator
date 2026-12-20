import { clamp } from "../../systems/interaction/zones.js";

const wrap = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
const mix = (a,b,k) => a+(b-a)*k;

// Coordinates match the model's top-down 640 x 340 plane, with Y down.
// The same joint positions drive rendering and contact detection.
export function createHunt(breed,random=Math.random,now=()=>performance.now()) {
  const cx=(breed.shoulder||21)*6.4, cy=breed.spine?146:162;
  // Nose landmarks on the 640 × 340 coat plane, measured at the muzzle.
  const noseX={orange:53,"british-longhair":121,"british-shorthair":102,
    ragdoll:121,siamese:101,"maine-coon":129,persian:138,bengal:98,"scottish-fold":108};
  const muzzle=cx-(noseX[breed.id]??cx-68);
  const state={cx,cy,muzzle,x:cx,y:cy,angle:0,scale:1,look:0,paws:[],active:false};
  let waitingSince=null,chewStart=null;
  let grumpAt, misses;
  function resetPatience(){grumpAt=now()+5500; misses=0}
  let owner,delay,elapsed,aim,lead,offset,landing,lock;
  function step(hand,dt,still=false,energy=100,carton=null){
    const yarn=hand?.toyId==="yarn";
    const mouse=hand?.toyId==="mouse";
    const h=mouse ? (hand.advance ? hand : null) : yarn ? (hand.advance && now()<hand.expires ? hand : null)
      : hand?.toy || hand?.food ? hand : null;
    if((mouse || yarn) && h)h.advance(now());
    state.tuck=state.wiggle=state.swish=state.jump=0;
    if(carton){
      owner=null;
      chewStart=null;
      return carton.step(state,h,still);
    }
    const k=still?1:1-Math.exp(-dt*8);
    const pivot=113;
    const bx=state.x+Math.cos(state.angle)*pivot*state.scale;
    const by=state.y+Math.sin(state.angle)*pivot*state.scale;
    if(owner!==h && waitingSince!==null){
      owner?.onHesitate?.(false);
      waitingSince=null;
    }
    state.chew=state.lip=0;
    if(chewStart!==null){
      const age=(now()-chewStart)/1000;
      if(!h && age<1.35 && !hand && !still){
        state.chew=age<.95 ? Math.sin(age*Math.PI/.31)**2 : 0;
        state.lip=age>.95 ? Math.sin((age-.95)*Math.PI/.4)**2 : 0;
        return state;
      }
      if(!h || owner!==h)chewStart=null;
    }
    if(!h){
      owner=null;
      if(!state.active)return state;
      state.paws=[];
      state.angle*=1-k;
      state.scale=mix(state.scale,1-.45*Math.abs(Math.sin(state.angle)),k);
      state.x=mix(bx,cx+pivot,k)-Math.cos(state.angle)*pivot*state.scale;
      state.y=mix(by,cy,k)-Math.sin(state.angle)*pivot*state.scale;
      state.look=0;
      state.active=Math.abs(state.angle)>.002 || Math.hypot(state.x-cx,state.y-cy)>.1;
      if(!state.active)Object.assign(state,{x:cx,y:cy,scale:1,angle:0});
      return state;
    }
    state.active=true;
    const tx=h.x*6.4,ty=h.y*3.4;
    if(owner!==h){
      resetPatience();
      owner=h; delay=yarn ? .15 : (h.toyId==="mouse" ? .2 : .42)+random()*.45; elapsed=0; aim=null; lock=null;
    }
    const touching=()=>h.x>=0&&h.x<=100&&h.y>=0&&h.y<=100&&
      state.paws.some(p=>Math.hypot(p.worldX-tx,p.worldY-ty)<=16*state.scale);
    if(h.food && lock)return state;
    if(lock){
      // Hold the exact contact pose until the target leaves both paws.
      if(!yarn && touching())return state;
      lock=null;
      elapsed=.34;
      resetPatience();
      h.onResume?.();
    }
    if(aim){
      elapsed+=dt;
      if(elapsed>.49){if(!aim.hit){misses++;h.onMiss?.()}aim=null;delay=.3+random()*.56}
    }
    if(!aim && (h.toyId==="laser" || h.toyId==="feather") && (misses>=3 || now()>=grumpAt)){
      resetPatience();
      h.onFrustrated?.();
    }
    const x=yarn?tx:aim?.x??tx,y=yarn?ty:aim?.y??ty;
    // Turn around the chest, approaching from inside the play area.
    const heading=Math.abs(x-320)<42 && Math.abs(y-170)<86
      ? (Math.cos(state.angle)<0 ? Math.PI : 0)
      : Math.atan2(170-y,(320-x)*1.65);
    const delta=wrap(heading-state.angle);
    if(!aim)state.angle=wrap(state.angle+clamp(delta*k,-dt*5.4,dt*5.4));
    const c=Math.cos(state.angle),s=Math.sin(state.angle);
    // Portrait framing crops both ends of the model plane. Reserve room
    // behind the lure for the haunches and the curved tip of the tail.
    const length=breed.spine ? 450 : 540;
    const roomX=(c>0?540-x:x-98)/(length*Math.abs(c)+.001);
    const roomY=(s>0?330-y:y-10)/(length*Math.abs(s)+.001);
    const scale=Math.max(.48,Math.min(breed.spine ? .63 : .57,roomX,roomY));
    state.scale=mix(state.scale,scale,still?1:1-Math.exp(-dt*5));
    if(!h.food && !aim && (delay-=dt)<=0 && Math.abs(delta)<.22 &&
      Math.hypot(state.x-x-c*151*scale,state.y-y-s*151*scale)<22){
      aim={x,y};elapsed=0;lead=random()<.5?-1:1;
      offset=mouse ? (h.dodge() ? lead*49 : 0) : yarn?0:(random()-.5)*62;
      landing=mouse || yarn?124:114+random()*19;
    }
    const progress=aim?clamp((elapsed-.06)/.2,0,1):0;
    const strike=progress*progress*(3-2*progress)*(aim?clamp((.49-elapsed)/.17,0,1):1);
    const reach=h.food ? muzzle : 151-strike*28;
    const goalX=x+c*(reach+pivot)*state.scale, goalY=y+s*(reach+pivot)*state.scale;
    const d=Math.hypot(goalX-bx,goalY-by);
    const follow=Math.min(1-Math.exp(-dt*(aim?19:7)),dt*(h.toyId==="mouse"?510:430)*(breed.speed||1)*(h.toy ? .5+.005*energy : 1)/(d||1));
    state.x=mix(bx,goalX,follow)-c*pivot*state.scale;
    state.y=mix(by,goalY,follow)-s*pivot*state.scale;
    state.look=clamp((-s*(x-state.x)+c*(y-state.y))/state.scale,-40,40);
    if(h.food){
      state.paws=[];
      const distance=Math.hypot(state.x-c*muzzle*state.scale-tx,state.y-s*muzzle*state.scale-ty);
      const near=Math.abs(delta)<.18 && distance<13*state.scale &&
        h.x>=0 && h.x<=100 && h.y>=0 && h.y<=100;
      elapsed=near ? elapsed+dt : 0;
      if(h.waitMs){
        if(!near && waitingSince!==null){
          waitingSince=null;
          h.onHesitate?.(false);
        }
        if(!near)return state;
        const time=now();
        if(waitingSince===null){
          waitingSince=time;
          h.onHesitate?.(true);
        }
        const waited=time-waitingSince;
        if(!still && waited<750)state.look=25*Math.sin(waited*Math.PI/187.5);
        if(waited<h.waitMs)return state;
      }
      if(h.waitMs || elapsed>=.32){
        lock=true;
        chewStart=now();
        h.onEat?.();
      }
      return state;
    }
    state.paws=[-1,1].map(side=>{
      const swipe=strike*(yarn || side===lead?1:.87);
      const length=mix(84,landing||121,swipe);
      const lateral=side*(43-32*swipe)+(offset||0)*swipe;
      return {side,swipe,x:cx-length,y:cy+lateral,
        worldX:state.x+(-c*length-s*lateral)*state.scale,
        worldY:state.y+(-s*length+c*lateral)*state.scale};
    });
    if(aim&&elapsed>=.19&&elapsed<=.33&&!aim.hit&&touching()){
      lock=true;
      aim.hit=true;
      if(yarn)h.kick(state.angle);
      h.onCatch?.();
    }
    return state;
  }
  return step;
}
