// Sample once from the original coat, without the scene or tool overlay.
export function createLooseFur(canvas, photo, length = 1) {
  const ctx=canvas.getContext("2d");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const tufts=[];
  let pixels, frame=0;
  const w=canvas.width, h=canvas.height;
  function prepare(){
      if(pixels || !photo.naturalWidth)return;
      const sampler=document.createElement("canvas");
      sampler.width=320;
      sampler.height=170;
      const source=sampler.getContext("2d",{willReadFrequently:true});
      if(!source)return;
      source.drawImage(photo,0,0,320,170);
      pixels=source.getImageData(0,0,320,170).data;
  }
  function sample(u,v) {
    if(!pixels)prepare();
    if(!pixels)return;
    const i=4*(Math.floor(v*170)*320+Math.floor(u*320));
    if(!(pixels[i+3]>100))return;
    return pixels.slice(i,i+3);
  }
  function draw(now){
    ctx.clearRect(0,0,w,h);
    const portrait=getComputedStyle(canvas).getPropertyValue("--portrait").trim()==="1";
    for(let i=tufts.length-1;i>=0;i--){
      const t=tufts[i], age=Math.max(0,(now-t.start)/t.life);
      if(age>=1){tufts.splice(i,1);continue}
      // A short kick from the comb, then flutter and settle on the blanket.
      const progress=Math.min(1,age/.83);
      const flutter=Math.sin(progress*7+t.phase)*Math.sin(progress*Math.PI);
      const drift=t.wind*progress+16*flutter+t.kick*(1-Math.exp(-age*10));
      const fall=t.drop*progress*progress*(3-2*progress)-13*Math.sin(progress*Math.PI*2);
      ctx.save();
      ctx.translate(t.x+(portrait?fall:drift),t.y+(portrait?drift:fall));
      ctx.rotate(t.phase+progress*t.spin+.45*flutter);
      ctx.globalAlpha=Math.min(1,age*12,(1-age)*5);
      ctx.lineCap="round";
      for(const strand of t.strands){
        const {offset,size,bend,color,fan}=strand;
        const spread=offset*(.35+progress);
        const curl=bend+flutter*3;
        ctx.save();
        ctx.rotate(fan*(.45+progress));
        ctx.beginPath();
        ctx.moveTo(-size*.52,spread*.4);
        ctx.bezierCurveTo(-size*.17,spread+curl,size*.14,spread+curl*.65,size*.55,spread*.85);
        ctx.strokeStyle="rgba(47,24,12,.12)";
        ctx.lineWidth=1.85;
        ctx.stroke();
        ctx.strokeStyle=color;
        ctx.lineWidth=.88;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    frame=tufts.length?requestAnimationFrame(draw):0;
  }
  function shed(pointer,x,y){
    if(!ctx || reduced.matches)return;
    const travel=Math.hypot((x-pointer.x)*w/100,(y-pointer.y)*h/100);
    const uv=pointer.furUV || {x:x/100,y:y/100};
    const prev=pointer.lastShedUV || {x:pointer.x/100,y:pointer.y/100};
    pointer.lastShedUV=uv;
    const carry=pointer.combed||0;
    pointer.combed=carry+travel;
    if(pointer.combed<18 || travel<.01)return;
    const count=Math.min(6,Math.floor(pointer.combed/18));
    pointer.combed%=18;
    const portrait=getComputedStyle(canvas).getPropertyValue("--portrait").trim()==="1";
    const kick=portrait?(y-pointer.y)*h/100:(x-pointer.x)*w/100;
    for(let i=0;i<count;i++){
      const t=(travel-pointer.combed)*(i+1)/count/travel;
      const rgb=sample(prev.x+(uv.x-prev.x)*t,prev.y+(uv.y-prev.y)*t);
      if(!rgb)continue;
      const curve=Math.random()*14-7;
      const strands=Array.from({length:3+Math.floor(Math.random()*4)},()=>{
        const shade=Math.random()*54-19;
        return {offset:Math.random()*11-5.5,size:(14+Math.random()*13)*length,
          fan:Math.random()*.8-.4,bend:curve+Math.random()*6-3,
          color:"rgb("+Array.from(rgb,c=>Math.round(c+shade)).join(",")+")"};
      });
      tufts.push({x:(pointer.x+(x-pointer.x)*t)*w/100,y:(pointer.y+(y-pointer.y)*t)*h/100,
        start:performance.now(),life:1560+Math.random()*650,phase:Math.random()*6.28,
        kick:Math.tanh(kick/10)*28,wind:Math.random()*114-57,
        drop:142+Math.random()*70,spin:Math.random()*3.6-1.8,strands});
      if(tufts.length>65)tufts.shift();
    }
    if(!frame)frame=requestAnimationFrame(draw);
  }
  function clear(){
    cancelAnimationFrame(frame);
    frame=0;
    tufts.length=0;
    ctx?.clearRect(0,0,w,h);
  }
  return {shed,clear,prepare};
}
