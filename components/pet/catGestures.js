// Smooth envelopes keep the skeleton at rest between gestures.
function pulse(t,start,duration){
  const u=(t-start)/duration;
  return u>0 && u<1 ? Math.sin(Math.PI*u)**2 : 0;
}

export function gestures(seconds,pose){
  const t=seconds%30;
  const stretch=pulse(t,4,4);
  const groom=pulse(t,11,5);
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
