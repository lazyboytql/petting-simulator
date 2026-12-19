// Local recordings with Web Audio synthesis as fallback. See public/audio/README.md.
export class PetAudio{
 recordings = new Map();
 preload(){
  if(this.loading || !this.ensure()) return;
  this.loading = Promise.allSettled(["Meow", "Cat_purring"].map(async name=>{
   const response = await fetch("/audio/"+name+".ogg");
   if(!response.ok) throw Error(name);
   this.recordings.set(name,await this.ctx.decodeAudioData(await response.arrayBuffer()));
  }));
 }
 recorded(name,loop=false){
  const buffer=this.recordings.get(name);
  if(!buffer) return false;
  const o=this.ctx.createBufferSource(),g=this.ctx.createGain();
  o.buffer=buffer;
  o.loop=loop;
  o.connect(g);
  g.connect(this.master);
  g.gain.value=loop ? .9 : .45;
  if(loop) this.purrNodes={o,g};
  o.start();
  return true;
 }
 constructor(){this.ctx=null;this.master=null;this.volume=0.8;this.muted=false;this.lastPlay=0;this.purrNodes=null;}
 ensure(){ if(this.ctx) { if(this.ctx.state==="suspended") this.ctx.resume(); return true;}
  try{ this.ctx=new (window.AudioContext||window.webkitAudioContext)(); this.master=this.ctx.createGain(); this.master.gain.value=this.muted?0:this.volume; this.master.connect(this.ctx.destination); return true;}catch{return false} }
 setVolume(v){this.volume=v; if(this.master) this.master.gain.value=this.muted?0:v;}
 setMuted(m){this.muted=m; if(this.master) this.master.gain.value=m?0:this.volume;}
 env(g,t0,a,peak,dur){g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(Math.max(peak,0.0002),t0+a);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);}
 voice({type="sawtooth",f0=600,f1=350,dur=0.45,peak=0.22,band=900,q=4,vibrato=6}){
  if(!this.ensure())return; const t=this.ctx.currentTime;
  const o=this.ctx.createOscillator(); o.type=type;
  o.frequency.setValueAtTime(f0*0.8,t); o.frequency.exponentialRampToValueAtTime(f0,t+dur*0.25); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  const lfo=this.ctx.createOscillator(); lfo.frequency.value=vibrato; const lg=this.ctx.createGain(); lg.gain.value=f0*0.03; lfo.connect(lg); lg.connect(o.frequency);
  const bp=this.ctx.createBiquadFilter(); bp.type="bandpass"; bp.frequency.value=band; bp.Q.value=q;
  const g=this.ctx.createGain(); this.env(g,t,0.05,peak,dur);
  o.connect(bp); bp.connect(g); g.connect(this.master); o.start(t); lfo.start(t); o.stop(t+dur+0.05); lfo.stop(t+dur+0.05);
 }
 noise({dur=0.3,peak=0.08,freq=500}={}){ if(!this.ensure())return; const t=this.ctx.currentTime; const len=this.ctx.sampleRate*dur; const buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate); const d=buf.getChannelData(0); for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  const s=this.ctx.createBufferSource(); s.buffer=buf; const f=this.ctx.createBiquadFilter(); f.type="lowpass"; f.frequency.value=freq; const g=this.ctx.createGain(); this.env(g,t,0.03,peak,dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(t); }
 eat(food){
  if(this.muted || !this.ensure())return;
  const ctx=this.ctx;
  for(let i=0;i<3;i++){
   const time=ctx.currentTime+.31*i;
   const sound=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
   const samples=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.18),ctx.sampleRate);
   const data=samples.getChannelData(0);
   for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1;
   sound.buffer=samples;
   filter.type="bandpass";
   filter.frequency.setValueAtTime(food==="soup"?540:1650,time);
   filter.frequency.exponentialRampToValueAtTime(food==="soup"?1250:430,time+.16);
   this.env(gain,time,.022,.23,.17);
   sound.connect(filter).connect(gain).connect(this.master);
   sound.start(time);
  }
 }
 startPurr(species="cat"){ if(!this.ensure()||this.purrNodes||this.recorded("Cat_purring",true))return; const t=this.ctx.currentTime;
  const o=this.ctx.createOscillator(); o.type=species==="cat"?"sawtooth":"sine"; o.frequency.value=species==="cat"?52:38;
  const am=this.ctx.createOscillator(); am.frequency.value=species==="cat"?25:7; const amg=this.ctx.createGain(); amg.gain.value=0.5; am.connect(amg);
  const g=this.ctx.createGain(); g.gain.value=0.0; g.gain.linearRampToValueAtTime(0.14,t+0.4); amg.connect(g.gain);
  const f=this.ctx.createBiquadFilter(); f.type="lowpass"; f.frequency.value=400;
  o.connect(f); f.connect(g); g.connect(this.master); o.start(); am.start(); this.purrNodes={o,am,g}; }
 stopPurr(){ if(!this.purrNodes)return; const {o,am,g}=this.purrNodes; const t=this.ctx.currentTime; try{if(g.gain.cancelAndHoldAtTime)g.gain.cancelAndHoldAtTime(t);else g.gain.setValueAtTime?.(g.gain.value,t);g.gain.linearRampToValueAtTime(0.0001,t+0.3); o.stop(t+0.35); am?.stop(t+0.35);}catch{} this.purrNodes=null; }
 // zone-aware one-shot, with cooldown + random variation so it never loops mechanically
 play(species,zoneId,kind){
  const now=performance.now(); if(now-this.lastPlay<380) return; this.lastPlay=now;
  if(!this.ensure())return; const r=0.92+Math.random()*0.16;
  if(species==="cat"){
   if(this.recorded("Meow"))return;
   if(kind==="purr"){this.voice({f0:500*r,f1:380*r,dur:0.35,peak:0.10,band:800});}
   else if(kind==="trill"){this.voice({type:"triangle",f0:700*r,f1:950*r,dur:0.22,peak:0.18,band:1200,vibrato:22});}
   else if(kind==="chirp"){this.voice({type:"triangle",f0:1100*r,f1:800*r,dur:0.12,peak:0.14,band:1600}); setTimeout(()=>this.voice({type:"triangle",f0:1200*r,f1:900*r,dur:0.1,peak:0.1,band:1600}),130);}
   else if(kind==="surprise"){this.voice({f0:800*r,f1:500*r,dur:0.3,peak:0.2,band:1000});}
   else if(kind==="protest"){this.voice({f0:420*r,f1:260*r,dur:0.5,peak:0.24,band:600,vibrato:3}); this.noise({dur:0.25,peak:0.05,freq:3000});}
   else if(kind==="sigh"){this.noise({dur:0.5,peak:0.06,freq:600});}
   else {this.voice({f0:680*r,f1:390*r,dur:0.5,peak:0.22,band:950});} // meow
  } else {
   if(kind==="purr"||kind==="sigh"){this.noise({dur:0.55,peak:0.09,freq:500});}
   else if(kind==="protest"){this.voice({type:"square",f0:180*r,f1:120*r,dur:0.28,peak:0.16,band:400,vibrato:2});}
   else if(kind==="surprise"){this.voice({type:"triangle",f0:520*r,f1:700*r,dur:0.2,peak:0.16,band:900});}
   else if(kind==="chirp"||kind==="trill"){this.voice({type:"triangle",f0:600*r,f1:820*r,dur:0.18,peak:0.15,band:1000});}
   else {this.voice({type:"triangle",f0:420*r,f1:300*r,dur:0.35,peak:0.18,band:700});} // soft whine / woof
  }
 }
 growl(){ // gầm gừ: sawtooth trầm + điều chế biên độ ~11Hz + chút noise, không cần file ngoài
  if(!this.ensure())return; const t=this.ctx.currentTime;
  const o=this.ctx.createOscillator(); o.type="sawtooth"; o.frequency.setValueAtTime(82,t); o.frequency.exponentialRampToValueAtTime(48,t+0.75);
  const am=this.ctx.createOscillator(); am.frequency.value=11; const amg=this.ctx.createGain(); amg.gain.value=0.5; am.connect(amg);
  const f=this.ctx.createBiquadFilter(); f.type="lowpass"; f.frequency.value=320;
  const g=this.ctx.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.30,t+0.07); g.gain.exponentialRampToValueAtTime(0.0001,t+0.8); amg.connect(g.gain);
  o.connect(f); f.connect(g); g.connect(this.master); o.start(t); am.start(t); o.stop(t+0.85); am.stop(t+0.85);
  this.noise({dur:0.7,peak:0.05,freq:300}); }
 yawn(species){ this.voice({type:"triangle",f0:species==="cat"?500:300,f1:200,dur:0.8,peak:0.1,band:600,vibrato:2}); }
}
export const petAudio=new PetAudio();
