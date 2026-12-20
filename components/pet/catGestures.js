// Smooth envelopes keep the skeleton at rest between gestures.
function pulse(t,start,duration){
  const u=(t-start)/duration;
  return u>0 && u<1 ? Math.sin(Math.PI*u)**2 : 0;
}

export function gestures(seconds,pose){
  const t=seconds%30;
  const stretch=pulse(t,4,4);
  const groom=pulse(t,12.5,2);
  const lick=groom*Math.sin(11*t);
  const yawn=pulse(t,19,3.8);
  const settle=pulse(t,21,9);
  const paws=[];
  if(stretch || groom){
    for(const side of [-1,1]){
      if(groom && side===-1)continue;
      const reach=38+stretch*87+groom*57;
      paws.push({side,swipe:stretch,x:pose.cx-reach,y:pose.cy+side*(26+stretch*13+groom*4+lick*4)});
    }
  }
  return {paws,stretch,groom,yawn,settle,
    yaw:-(groom*.27+lick*.07)+settle*.2,
    pitch:.17*yawn-.07*stretch-.09*groom+.055*lick};
}

// Freeze the exposed side while a finger follows the belly.
export function updateRoll(state,dt,hand,pose,mood,reduced){
  const blocked=reduced || mood.sleeping || mood.phase==="furious" || pose.active || mood.carton;
  if(blocked || (hand && hand.currentPart!=="bellyRub"))state.time=0;
  else if(!hand)state.time+=dt;
  const t=state.time%30;
  const envelope=pulse(t,7.5,5);
  const target=envelope*(.84+.16*Math.cos((t-10)*5));
  state.amount+=(target-state.amount)*(blocked?1:1-Math.exp(-dt*12));
  state.swing=state.amount*Math.sin((t-10)*5);
  if(state.hint.current)state.hint.current.hidden=!mood.petByHand || state.amount<.45 || !!hand;
}

export function bellyPart(state,x,y,part){
  if(part && state.amount>=.45 && ((x-44)/15)**2+((y-55)/10)**2<=1)return "bellyRub";
  return part;
}
