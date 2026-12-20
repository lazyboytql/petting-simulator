// Local recordings with Web Audio fallback. Attribution: public/audio/README.md.
export const calls={
  // clip, playback speed, gain
  head:["trill",1.12,.55], cheeks:["coo",1.08,.53], back:["murmur",.94,.49],
  nose:["Meow",1.26,.65], ears:["complain",1.16,.44], belly:["rumble",1,.52],
  frontPaws:["chirp",.9,.47], hindPaws:["Meow",.83,.78], tail:["hiss",1,.52],
  brush:["coo",.88,.52], comfort:["happy",.98,.52], happy:["greet",1.03,.57],
  furious:["angry",.93,.62], warning:["rumble",.78,.56], awake:["sleepy",1,.43],
  invite:["ask",1.02,.55], tired:["sleepy",.85,.4], refuse:["complain",.92,.37],
  feather:["chatter",1.07,.46], laser:["chirp",1.1,.42], yarn:["Meow",1.15,.6],
  mouse:["chirp",.95,.47], box:["murmur",1.15,.46], inside:["coo",.95,.56],
  miss:["chatter",.88,.38], caught:["happy",1.15,.55], kick:["chirp",1.22,.4],
  dot:["Meow",1.32,.65],
};

export function catCall(part,mood,before){
  if(mood.phase==="furious")return "furious";
  if(mood.reaction==="awake")return "awake";
  if(part==="bellyRub")return "cheeks";
  if(part==="frustrated")return "warning";
  if(part==="toy")return ({yarn:"kick",laser:"dot",mouse:"happy"})[mood.tool] || "caught";
  if(mood.reaction==="grumpy")return mood.anger>=65 && part!=="tail" ? "warning" : part;
  if(mood.happiness===100 && before.happiness<100)return "happy";
  if(mood.reaction==="comfort")return "comfort";
  return mood.tool==="brush"?"brush":part;
}

export class PetAudio{
 recordings=new Map();
 constructor(){
  this.ctx=null;
  this.master=null;
  this.volume=.8;
  this.muted=false;
  this.lastPlay=-Infinity;
  this.lastCue="";
  this.purrNodes=null;
 }
 preload(){
  if(this.loading || !this.ensure())return;
  const names=new Set(["Cat_purring",...Object.values(calls).map(([name])=>name)]);
  this.loading=Promise.allSettled([...names].map(async name=>{
   const ext=["Meow","Cat_purring"].includes(name)?"ogg":"mp3";
   const response=await fetch("/audio/"+name+"."+ext);
   if(response.ok)this.recordings.set(name,await this.ctx.decodeAudioData(await response.arrayBuffer()));
  }));
 }
 ensure(){
  if(this.ctx)return true;
  try{
   this.ctx=new (window.AudioContext||window.webkitAudioContext)();
   this.master=this.ctx.createGain();
   this.master.gain.value=this.muted?0:this.volume;
   this.master.connect(this.ctx.destination);
   return true;
  }catch{return false}
 }
 unlock(){
  if(this.ensure() && this.ctx.state==="suspended")this.ctx.resume().catch(()=>{});
 }
 setVolume(v){this.volume=v;if(this.master)this.master.gain.value=this.muted?0:v}
 setMuted(m){
  this.muted=m;
  if(m)this.stop();
  if(this.master)this.master.gain.value=m?0:this.volume;
 }
 fade(nodes,duration){
  if(!nodes)return;
  const {o,am,g}=nodes,t=this.ctx.currentTime;
  if(g.gain.cancelAndHoldAtTime)g.gain.cancelAndHoldAtTime(t);
  else {
   g.gain.cancelScheduledValues?.(t);
   g.gain.setValueAtTime?.(g.gain.value,t);
  }
  g.gain.linearRampToValueAtTime(.0001,t+duration);
  o.stop(t+duration+.01);
  am?.stop(t+duration+.01);
 }
 stop(){
  this.stopPurr();
  this.fade(this.current,.035);
  this.current=null;
  this.lastPlay=-Infinity;
 }
 recorded(name,loop=false,rate=1,level=.28){
  const buffer=this.recordings.get(name);
  if(!buffer)return false;
  const o=this.ctx.createBufferSource(),g=this.ctx.createGain();
  o.buffer=buffer;
  o.loop=loop;
  if(o.playbackRate)o.playbackRate.value=rate;
  o.connect(g);
  g.connect(this.master);
  g.gain.value=0;
  g.gain.linearRampToValueAtTime(level,this.ctx.currentTime+(loop ? .18 : .025));
  if(loop)this.purrNodes={o,g};
  else {
   this.current={o,g};
   o.onended=()=>{if(this.current?.o===o)this.current=null};
  }
  o.start();
  return true;
 }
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

 startPurr(){
  clearTimeout(this.purrEnd);
  if(this.muted || !this.ensure() || this.ctx.state==="suspended" || this.purrNodes || this.recorded("Cat_purring",true,1,.24))return;
  const t=this.ctx.currentTime,o=this.ctx.createOscillator(),am=this.ctx.createOscillator();
  const g=this.ctx.createGain(),depth=this.ctx.createGain();
  o.type="triangle"; o.frequency.value=102;
  am.frequency.value=25;
  depth.gain.value=.055;
  g.gain.value=0;
  g.gain.linearRampToValueAtTime(.08,t+.24);
  am.connect(depth).connect(g.gain);
  o.connect(g).connect(this.master);
  o.start();am.start();
  this.purrNodes={o,am,g};
 }
 stopPurr(){
  clearTimeout(this.purrEnd);
  this.fade(this.purrNodes,.18);
  this.purrNodes=null;
 }
 purrFor(ms){
  this.startPurr();
  if(this.purrNodes)this.purrEnd=setTimeout(()=>this.stopPurr(),ms);
 }
 play(cue){
  const spec=calls[cue];
  if(!spec || this.muted || !this.volume || !this.ensure() || this.ctx.state==="suspended")return;
  const now=performance.now();
  const important=["furious","tail","warning","belly","happy","caught","dot","kick"].includes(cue);
  if(cue===this.lastCue && now-this.lastPlay<(cue==="kick"?850:1550))return;
  if(!important && now-this.lastPlay<(cue==="miss"?1300:480))return;
  this.fade(this.current,.05);
  this.current=null;
  this.lastCue=cue;
  this.lastPlay=now;
  const [name,speed,level]=spec;
  if(this.recorded(name,false,speed*(.97+Math.random()*.06),level))return;
  if(["hiss","angry","rumble","complain"].includes(name)){
   this.noise({dur:.44,peak:.14,freq:3200});
   this.voice({f0:236,f1:115,dur:.62,peak:.13,band:490,vibrato:12});
  }else this.voice({type:"triangle",f0:510*speed,f1:740*speed,dur:.32,peak:.13,band:860});
 }
}
export const petAudio=new PetAudio();
