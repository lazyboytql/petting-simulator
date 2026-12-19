export function renderRatio(mode,w,h){
  const native=window.devicePixelRatio||1;
  const budget=mode==="auto" && (navigator.deviceMemory<=4 || navigator.hardwareConcurrency<=4);
  const factor=mode==="low" ? .62 : mode==="medium" || budget ? .82 : 1;
  return Math.min(native,2016/w,1072/h)*factor;
}
