import { updateRoll } from "./catGestures";
import { useEffect, useState } from "react";
import { SPINE, headWeight, earWeight, bodyOffset, clamp, furY } from "@/systems/interaction/zones";
import { renderRatio } from "./quality";
import { createHunt } from "./featherHunt";
import { createTail } from "./tailPhysics";
import { furSpring, followTarget } from "./motion";

const VERT=[
 "attribute vec2 aPos; attribute vec2 aUv; varying vec2 vUv; uniform vec2 uShadowShift;",
 "void main(){ vUv=aUv; gl_Position=vec4(aPos+uShadowShift,0.0,1.0); }",
].join("\n");
const FRAG=[
 "precision highp float; varying vec2 vUv;",
 "uniform sampler2D uPhoto; uniform sampler2D uGroove; uniform sampler2D uPlate; uniform sampler2D uMask; uniform float uLayer;",
 "uniform vec2 uHand; uniform float uPress; uniform float uTime; uniform float uAnger; uniform float uPurr;",
 "uniform vec2 uPScale; uniform vec2 uPOffset; uniform vec2 uRes; uniform vec2 uStroke; uniform vec3 uSceneLight;",
 "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }",
 "float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);",
 "  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }",
 // Sợi lông: nhiễu bị KÉO DÀI dọc theo thân (đầu->đuôi = trục ngang) nên khe rẽ là nhiều đường mảnh song song với chiều lông.
 "float streak(vec2 uv){",
 "  float n1 = noise(vec2(uv.x*10.0, uv.y*150.0));",
 "  float n2 = noise(vec2(uv.x*26.0+3.7, uv.y*330.0));",
 "  return smoothstep(0.34, 0.74, n1*0.6 + n2*0.4); }",
 // Rãnh = ALPHA của canvas (mờ dần thật sự) x sợi lông. Ngưỡng 0.07 bỏ phần dư do làm tròn 8-bit.
 "float groove(vec2 uv){ float a = texture2D(uGroove, uv).a; return smoothstep(0.07, 0.60, a) * (0.30 + 0.70*streak(uv)); }",
 "void main(){",
 // LỚP 0 = NỀN SẠCH (đã xoá mèo), đứng yên, không bị bẻ cong bởi béo/gầy hay tay vuốt.
 "  if(uLayer < 0.5){ gl_FragColor = vec4(texture2D(uPlate, vUv*uPScale + uPOffset).rgb, 1.0); return; }",
 "  float breath = 1.0 + sin(uTime*1.35)*0.0045 + sin(uTime*28.0)*0.0008*uPurr;",
 "  vec2 buv = (vUv-0.5)*breath + 0.5;",
 "  if (uLayer > 1.5) {",
 "    float contact = texture2D(uMask,buv).r;",
 "    float penumbra = texture2D(uMask,buv+vec2(-0.009,-0.014)).r;",
 "    penumbra += texture2D(uMask,buv+vec2(0.009,-0.014)).r;",
 "    penumbra += texture2D(uMask,buv+vec2(-0.009,0.014)).r;",
 "    penumbra += texture2D(uMask,buv+vec2(0.009,0.014)).r;",
 "    gl_FragColor = vec4(0.19,0.12,0.08,contact*0.21+penumbra*0.055); return;",
 "  }",
 "  float part = groove(buv);",
 "  float ge = 0.003;",
 "  float gx = groove(buv+vec2(ge,0.0)) - groove(buv-vec2(ge,0.0));",
 "  float gy = groove(buv+vec2(0.0,ge)) - groove(buv-vec2(0.0,ge));",
 "  vec2 p = vUv*uRes; vec2 hp = uHand*uRes; float d = length(p-hp); float R = uRes.x*0.065;",
 "  float press = (1.0 - smoothstep(R*0.30, R, d)) * uPress;",
 "  float ring = smoothstep(R*0.72, R*1.04, d) * (1.0 - smoothstep(R*1.06, R*1.5, d)) * uPress;",
 "  vec2 radial = d>0.001 ? (p-hp)/d : vec2(0.0);",
 // DỊCH UV của chính ảnh: sợi lông bị đẩy sang hai bên khe (chủ yếu theo trục dọc, vuông góc chiều lông)
 "  vec2 off = vec2(gx*0.40,gy) * 0.014;",
 "  off += radial*(press*0.011+ring*0.004)*vec2(0.55,1.0)-uStroke*press*0.012;",
 "  off *= 1.0 - press*0.13;",
 "  vec2 puv = buv*uPScale + uPOffset + off*uPScale;",
 "  vec3 col = texture2D(uPhoto, puv).rgb;",
 "  vec2 bt = vec2(0.006,0.006);",
 "  vec3 blur = (texture2D(uPhoto,puv).rgb + texture2D(uPhoto,puv+vec2(bt.x,0.0)).rgb + texture2D(uPhoto,puv-vec2(bt.x,0.0)).rgb + texture2D(uPhoto,puv+vec2(0.0,bt.y)).rgb + texture2D(uPhoto,puv-vec2(0.0,bt.y)).rgb) * 0.2;",
 "  col = mix(col, blur, press*0.20);",
 // Khe rẽ: chỉ tối nhẹ (~15-25%), NHÂN với màu gốc nên vẫn thấy sợi lông và vân sọc, không phải màu nâu đặc.
 "  float depth = clamp(part*1.20 + uAnger*0.06*noise(vUv*36.0), 0.0, 0.85) * (1.0-press*0.7);",
 "  col = mix(col, col*vec3(0.80,0.72,0.66), depth);",
 "  col *= 1.0 - gy*0.15 - press*0.16;",                                         // gờ sáng/tối hai mép khe cho có chiều sâu
 "  col += (ring*0.046+max(-gx,0.0)*0.022)*sqrt(max(col,vec3(0.0)));",
 "  float catA = texture2D(uMask, buv*uPScale+uPOffset).r;",                           // LỚP 1 = chỉ con mèo, alpha theo viền mèo
 "  gl_FragColor = vec4(col*uSceneLight, catA);",
 "}",
].join("\n");

function makeProgram(gl,fsSrc){
  const vs=gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vs,VERT); gl.compileShader(vs);
  const fs=gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(fs,fsSrc); gl.compileShader(fs);
  if(!gl.getShaderParameter(fs,gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(fs));
  const pr=gl.createProgram(); gl.attachShader(pr,vs); gl.attachShader(pr,fs); gl.linkProgram(pr);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){ console.error(gl.getProgramInfoLog(pr)); gl.deleteProgram(pr); return null; }
  return pr;
}

export function usePetRenderer(breed, wrapRef, canvasRef, pointersRef, contactRef, fatRef, visualMood, meshRef, trial, pawsRef, qualityRef) {
 const { plate, light } = breed.scene;
 const [gpuReady, setGpuReady] = useState(false);
 // ------------------------- vòng đời WebGL + vật lý -------------------------
 useEffect(()=>{
  const canvas=canvasRef.current, wrap=wrapRef.current; if(trial||!canvas||!wrap) return;
  const gl=canvas.getContext("webgl",{antialias:false,alpha:true});
  if(!gl)return;
  const prog=makeProgram(gl,FRAG);
  if(!prog)return;
  gl.useProgram(prog);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const uniforms = new Map();
  const uL = (name) => {
   if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(prog, name));
   return uniforms.get(name);
  };
  // --- lưới đỉnh (mesh warp) ---
  
  const ASP=2016 / 1072;
  const COLS=110, ROWS=Math.max(40,Math.round(COLS/ASP));
  const N=COLS*ROWS;
  const baseX=new Float32Array(N), baseY=new Float32Array(N);
  const offX=new Float32Array(N), offY=new Float32Array(N), velX=new Float32Array(N), velY=new Float32Array(N);
  const head=new Float32Array(N);
  const ears=new Float32Array(N);
  const fatDY=new Float32Array(N), tailW=new Float32Array(N);
  const posArr=new Float32Array(N*2), uvArr=new Float32Array(N*2);
  const tailRadius=breed.tailRadius || 7.5;
  const hunt=createHunt(breed);
  const paws=pawsRef.current.getContext("2d");
  let showingPaws=false;
  const tail = createTail(breed.spine || SPINE, tailRadius, ASP, breed.id);
  for(let j=0;j<ROWS;j++) for(let i=0;i<COLS;i++){ const k=j*COLS+i, x=i/(COLS-1)*100, y=j/(ROWS-1)*100;
    baseX[k]=x; baseY[k]=y; uvArr[k*2]=x/100; uvArr[k*2+1]=1-y/100;
    // béo/gầy: chỉ phình theo chiều dày thân (trục y quanh đường giữa thân y=47), đuôi & đầu gần như không đổi
    fatDY[k] = bodyOffset(breed, x, y);
    head[k] = headWeight(breed,x);
    ears[k] = earWeight(breed,x,y);
    tailW[k] = tail.weight(x, y);
  }
  const idx=[]; for(let j=0;j<ROWS-1;j++) for(let i=0;i<COLS-1;i++){ const a=j*COLS+i,b=a+1,c=a+COLS,d=c+1; idx.push(a,b,c, b,d,c); }
  const mesh = { positions: posArr, indices: idx, uv: uvArr, breath: 1 };
  const posBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,posBuf); gl.bufferData(gl.ARRAY_BUFFER,posArr,gl.DYNAMIC_DRAW);
  const aPos=gl.getAttribLocation(prog,"aPos"); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0);
  const statArr=new Float32Array(N*2); for(let k=0;k<N;k++){ statArr[k*2]=(baseX[k]/100)*2-1; statArr[k*2+1]=1-(baseY[k]/100)*2; }
  const statBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,statBuf); gl.bufferData(gl.ARRAY_BUFFER,statArr,gl.STATIC_DRAW); // lưới nền KHÔNG biến dạng
  const uvBuf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,uvBuf); gl.bufferData(gl.ARRAY_BUFFER,uvArr,gl.STATIC_DRAW);
  const aUv=gl.getAttribLocation(prog,"aUv"); gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv,2,gl.FLOAT,false,0,0);
  const idxBuf=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
  // --- texture ảnh gốc (chỉ đọc, không ghi đè) ---
  let loaded=0, imgReady=false; const NEED=3; const textureImages = [];
  const loadTex=(src,unit)=>{ const tex=gl.createTexture(); const im=new Image(); textureImages.push(im);
    im.onload=()=>{ gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); if(++loaded===NEED) imgReady=true; };
    im.src=src; return tex; };
  const photoTex=loadTex(breed.photo,0);
  const plateTex=loadTex(plate,2);
  const maskTex=loadTex(breed.mask,3);
  // --- canvas rãnh lông (lớp phủ riêng, phai dần mỗi frame) ---
  const GW=512, GH=Math.round(GW/ASP);
  const gc=document.createElement("canvas"); gc.width=GW; gc.height=GH; const g2=gc.getContext("2d");
  g2.clearRect(0,0,GW,GH);
  const grooveTex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,grooveTex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  // --- trạng thái tương tác ---
  const pointers=pointersRef.current; // pointerId -> {x,y,lx,ly,down,tail:boolean}
  const S={press:0,purr:0,frame:0,idle:0,strokeX:0,strokeY:0};
  let W=0,H=0;
  const resize=()=>{ const dpr=renderRatio(qualityRef.current.mode,wrap.clientWidth,wrap.clientHeight);
    W=wrap.clientWidth; H=wrap.clientHeight; canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
    gl.viewport(0,0,canvas.width,canvas.height); };
  qualityRef.current.resize=resize;
  resize(); const ro=new ResizeObserver(resize); ro.observe(wrap);
  const distSeg=(px,py,ax,ay,bx,by)=>{ const abx=bx-ax, aby=by-ay; const t=clamp(((px-ax)*abx+(py-ay)*aby)/Math.max(1e-6,abx*abx+aby*aby),0,1); const qx=ax+abx*t, qy=ay+aby*t; return Math.hypot(px-qx,py-qy); };
  let turn=0, lastTouch=null, twitch=0;
  let turnSpeed=0;
  let raf=0, lastT=performance.now();
  const draw=(now)=>{ raf=requestAnimationFrame(draw); const dt=Math.min(0.05,(now-lastT)/1000||0.016); lastT=now; const t=now/1000; S.frame++;
   if(!imgReady) return; // chờ ảnh gốc tải xong mới vẽ WebGL, tránh khung đen
   const { phase, anger } = visualMood.current;
   const downPtrs=[...pointers.values()].filter(p=>p.down);
   const nDown=downPtrs.length;

   let { sin, cosDelta } = tail.step(dt, visualMood.current, downPtrs, reducedMotion.matches || visualMood.current.sleeping);
   // ---------- LỰC VUỐT lên lưới + RÃNH LÔNG ----------
   // Phai dần rồi dọn sạch hẳn khi không còn ai chạm (tránh dư lượng 8-bit để lại vệt kẹt).
   g2.globalCompositeOperation="destination-out"; g2.fillStyle=`rgba(0,0,0,${1 - Math.exp(-dt * 2.6)})`; g2.fillRect(0,0,GW,GH);
   if(nDown===0){ S.idle+=dt; if(S.idle>2.2){ g2.clearRect(0,0,GW,GH); S.idle=0; } } else S.idle=0;
   g2.globalCompositeOperation="source-over"; g2.lineCap="round";
   for(const p of downPtrs){
     if(p.toy || p.tail || p.currentPart === "tail" || !p.onFur) continue;
     const mx=p.x-p.lx, my=p.y-p.ly; const segLen=Math.hypot(mx,my);
     const dirx=segLen>0.01?mx/segLen:0, diry=segLen>0.01?my/segLen:0;
     const against = dirx < -0.15; // vuốt ngược chiều lông (đuôi -> đầu)
     if(p.onFur && segLen>0.05){
       // Nhiều sợi MẢNH, xếp VUÔNG GÓC hướng vuốt (nên các khe chạy SONG SONG hướng tay đi, không chéo/vuông góc lông).
       const fx=p.x, fy=furY(breed, p.x,p.y,fatRef.current), gx0=p.lx, gy0=furY(breed, p.lx,p.ly,fatRef.current);          // vị trí đầu ngón tay (%)
       const ax0=gx0/100*GW, ay0=gy0/100*GH, bx0=fx/100*GW, by0=fy/100*GH;
       let ux=bx0-ax0, uy=by0-ay0; const ul=Math.hypot(ux,uy)||1; ux/=ul; uy/=ul;
       const nx=-uy, ny=ux;                                           // pháp tuyến (px canvas)
       const STR=11, span=GW*0.039;                                    // 9 sợi, tổng bề ngang ~ bàn tay
       const base=clamp(0.18+p.speed*0.26,0,0.42)*(against?1.3:1);
       g2.strokeStyle=against?"rgba(255,255,255,0.33)":"rgba(255,255,255,0.23)";
       g2.lineWidth=span*1.5;
       g2.beginPath(); g2.moveTo(ax0,ay0); g2.lineTo(bx0,by0); g2.stroke();
       for(let si=0;si<STR;si++){
         const u=(si/(STR-1))*2-1;                                    // -1..1
         const wob=Math.sin(t*2.3+si*1.7)*GW*0.0025;                  // mỗi sợi lệch nhẹ, không đều
         const off=u*span+wob;
         const ax=ax0+nx*off, ay=ay0+ny*off, bx=bx0+nx*off, by=by0+ny*off;
         g2.strokeStyle="rgba(255,255,255,"+(base*(0.55+0.45*Math.abs(Math.sin(si*2.1+1.3))))+")";
         g2.lineWidth=GW*0.0016+((si*7)%3)*0.5+(against?0.5:0);       // ~1.6-3px, ổn định theo sợi
         g2.beginPath(); g2.moveTo(ax,ay); g2.lineTo(bx,by); g2.stroke();
       }
       if(against){ // vuốt ngược: thêm vài đoạn ngắn xù, rối
         for(let rr=0;rr<4;rr++){ const f=Math.random(), o=(Math.random()*2-1)*span;
           const qx=ax0+(bx0-ax0)*f+nx*o, qy=ay0+(by0-ay0)*f+ny*o;
           g2.strokeStyle="rgba(255,255,255,0.14)"; g2.lineWidth=1+Math.random();
           g2.beginPath(); g2.moveTo(qx,qy); g2.lineTo(qx+ux*(6+Math.random()*8)+(Math.random()-0.5)*4, qy+uy*(6+Math.random()*8)+(Math.random()-0.5)*4); g2.stroke(); } }
     }
     // lực lên các đỉnh quanh đoạn vuốt (chỉ xét đỉnh trong hộp bao quanh cho nhanh)
     const R=8.5, minx=Math.min(p.lx,p.x)-R, maxx=Math.max(p.lx,p.x)+R, miny=Math.min(p.ly,p.y)-R, maxy=Math.max(p.ly,p.y)+R;
     const fSpeed=Math.min(segLen*.4, 2*dt*60)*p.pressure;
     for(let k=0;k<N;k++){ const bx=baseX[k], by=baseY[k]; if(bx<minx||bx>maxx||by<miny||by>maxy) continue;
       const d=distSeg(bx,by,p.lx,p.ly,p.x,p.y); if(d>=R) continue;
       const fall=(1-d/R)*(1-d/R);
       velX[k]+=dirx*fall*0.29*fSpeed; velY[k]+=diry*fall*0.29*fSpeed;
       const rx=bx-p.x, ry=by-p.y, rm=Math.hypot(rx,ry)||1;
       const push=fall*.027*p.pressure*dt*60;
       velX[k]+=(rx/rm)*push; velY[k]+=(ry/rm)*push;
     }
   }
   // ---------- tích phân lò xo đỉnh + vị trí cuối ----------
   const fat=fatRef.current;
   const mood=visualMood.current;
   if (lastTouch !== mood && mood.reaction && !mood.sleeping) twitch = .34;
   lastTouch = mood;
   twitch = Math.max(0,twitch-dt);
   const pose=hunt(downPtrs[0],dt,reducedMotion.matches,mood.energy,mood.carton);
   updateRoll(mood.roll,dt,downPtrs[0],pose,mood,reducedMotion.matches);
   if(pose.swish || pose.tuck){
     const angle=Math.atan2(sin,cosDelta+1)*(1-pose.tuck)+pose.swish*.21+pose.tuck*.14;
     sin=Math.sin(angle);
     cosDelta=Math.cos(angle)-1;
   }
   const C=Math.cos(pose.angle)*pose.scale,SN=Math.sin(pose.angle)*pose.scale;
   if(showingPaws)paws.clearRect(0,0,960,510);
   showingPaws=pose.paws.length>0;
   for(const paw of pose.paws){
     // Sample the shoulder coat for the lightweight photo renderer.
     const photo=textureImages[0];
     paws.save();
     paws.setTransform(1.5*C,1.5*SN,-1.5*SN,1.5*C,1.5*paw.worldX,1.5*paw.worldY);
     paws.rotate(Math.atan2(pose.cy+32*paw.side-paw.y,pose.cx-paw.x));
     paws.beginPath();
     paws.roundRect(-15,-14,78,28,14);
     paws.clip();
     paws.drawImage(photo,.32*photo.width,.41*photo.height,.13*photo.width,.08*photo.height,-15,-14,78,28);
     paws.restore();
   }
   const target = downPtrs[0] || contactRef.current;
   const look = target && (target.toy && downPtrs.length || mood.reaction === "grumpy" || mood.phase === "furious");
   const aim = pose.active ? pose.look*.003 : look && !reducedMotion.matches ? clamp((target.y-46)*.011,-.145,.145) : 0;
   [turn,turnSpeed]=followTarget(turn,turnSpeed,aim,dt,15);
   const pivot = breed.shoulder ?? 20;
   const hx=Math.sin(turn), hy=Math.cos(turn)-1;
   const flick = reducedMotion.matches ? 0 : pose.wiggle*2+Math.sin(twitch*18.48)*twitch*4;
   const [a,b,c,d]=furSpring(dt);
   for(let k=0;k<N;k++){
     const ox=offX[k], oy=offY[k];
     offX[k]=a*ox+b*velX[k]; offY[k]=a*oy+b*velY[k];
     velX[k]=c*ox+d*velX[k]; velY[k]=c*oy+d*velY[k];
     const m=Math.hypot(offX[k],offY[k]); if(m>1.35){ offX[k]*=1.35/m; offY[k]*=1.35/m; } // CLAMP chống xé ảnh
     const tw = tailW[k], dx = (baseX[k] - tail.px) * ASP, dy = baseY[k] - tail.py;
     const pressureScale = 1 - tw;
     let x = baseX[k] + offX[k] * pressureScale + tw * (dx * cosDelta - dy * sin) / ASP;
     let y = baseY[k] + offY[k] * pressureScale + fatDY[k] * fat + tw * (dx * sin + dy * cosDelta);
     const rx = (pivot-baseX[k])*ASP, ry=baseY[k]-44;
     x += head[k]*(ry*hx-rx*hy)/ASP;
     y += head[k]*(rx*hx+ry*hy) + ears[k]*flick;
     if(pose.active){
       // Bend the whole outer silhouette together to avoid folding the photo mesh.
       const hip=breed.spine ? breed.rear : 62;
       const outside=Math.max(0,x-hip);
       const u=(x-outside*.5*pose.tuck)*6.4-pose.cx;
       const v=(y*3.4-pose.cy)*(1+pose.tuck*(.23-.49*Math.min(1,outside/10)));
       posArr[k*2]=(pose.x+C*u-SN*v)/320-1;
       posArr[k*2+1]=1-(pose.y+SN*u+C*v)/170;
     }else{
       posArr[k*2]=(x/100)*2-1;
       posArr[k*2+1]=1-((y+mood.roll.swing*(x-40)*.085+mood.roll.amount*(y-46)*.1)/100)*2;
     }
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,posBuf); gl.bufferSubData(gl.ARRAY_BUFFER,0,posArr);
   // ---------- uniforms + vẽ ----------
   const prim=downPtrs.find((pointer) => pointer.onFur);
   const contact=prim || contactRef.current;
   const pressure=contact?.toy || contact?.tail || contact?.currentPart === "tail" ? 0 : prim ? prim.pressure : contact && now < contact.tapUntil ? contact.pressure : 0;
   S.press += (pressure - S.press) * (1 - Math.exp(-dt * (pressure ? 31 : 13)));
   const purring=downPtrs.some(p=>p.reaction==="liked" || p.reaction==="comfort");
   S.purr+=((purring?1:0)-S.purr)*(1-Math.exp(-dt*3));
   mesh.breath = 1 + Math.sin(t*1.35)*.0045 + Math.sin(t*28)*.0008*S.purr;
   meshRef.current = mesh;
   const strokeX=prim ? clamp((prim.x-prim.lx)*0.7,-1,1) : 0;
   const strokeY=prim ? clamp((prim.ly-prim.y)*0.7,-1,1) : 0;
   const steer=1-Math.exp(-dt*18);
   S.strokeX += (strokeX-S.strokeX)*steer;
   S.strokeY += (strokeY-S.strokeY)*steer;
   gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,photoTex); gl.uniform1i(uL("uPhoto"),0);
   gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,grooveTex);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,gc);
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.uniform1i(uL("uGroove"),1);
   gl.uniform2f(uL("uRes"),canvas.width,canvas.height);
   gl.uniform2f(uL("uHand"), contact ? contact.x/100 : 0.5,
     contact ? 1-furY(breed, contact.x,contact.y,fatRef.current)/100 : -1);
   gl.uniform2f(uL("uStroke"),S.strokeX,S.strokeY);
   gl.uniform3f(uL("uSceneLight"),...light);
   gl.uniform1f(uL("uPress"),S.press); gl.uniform1f(uL("uTime"),t);
   gl.uniform1f(uL("uAnger"),phase==="furious" ? 1 : anger/350); gl.uniform1f(uL("uPurr"),S.purr);
   gl.uniform2f(uL("uPScale"),1,1);
   gl.uniform2f(uL("uPOffset"),0,0);
   gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,plateTex); gl.uniform1i(uL("uPlate"),2);
   gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,maskTex); gl.uniform1i(uL("uMask"),3);
   // Lớp 0: nền sạch trên lưới tĩnh. Béo/gầy, tay vuốt, đuôi chỉ tác động lớp 1 (con mèo) nên nền không bao giờ bị bẻ cong hay đổi màu.
   gl.disable(gl.BLEND); gl.uniform1f(uL("uLayer"),0);
   gl.uniform2f(uL("uShadowShift"),0,0);
   gl.bindBuffer(gl.ARRAY_BUFFER,statBuf); gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0);
   if(mood.carton){
     gl.clearColor(0,0,0,0);
     gl.clear(gl.COLOR_BUFFER_BIT);
   }else gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
   // Lớp 1: con mèo (lưới biến dạng) trộn lên nền theo alpha của hình bóng mèo.
   gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.bindBuffer(gl.ARRAY_BUFFER,posBuf); gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0);
   // The shadow follows the same moving mesh as the tail and body.
   gl.uniform1f(uL("uLayer"),2);
   gl.uniform2f(uL("uShadowShift"),.010,-.020);
   gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
   gl.uniform2f(uL("uShadowShift"),0,0);
   gl.uniform1f(uL("uLayer"),1);
   gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
   if (loaded === NEED) { setGpuReady(true); loaded++; }
   // lưu vị trí cũ cho frame sau
   for(const p of pointers.values()){ p.lx=p.x; p.ly=p.y; }
  };

  const syncVisibility = () => {
   cancelAnimationFrame(raf);
   if (document.hidden || gl.isContextLost()) return;
   lastT = performance.now();
   raf = requestAnimationFrame(draw);
  };
  document.addEventListener("visibilitychange", syncVisibility);
  syncVisibility();
  const onContextLost = () => {
   cancelAnimationFrame(raf);
   meshRef.current = null;
   setGpuReady(false);
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  return () => {
   document.removeEventListener("visibilitychange", syncVisibility);
   cancelAnimationFrame(raf);
   meshRef.current = null;
   ro.disconnect();
   qualityRef.current.resize=null;
   canvas.removeEventListener("webglcontextlost", onContextLost);
   for (const image of textureImages) image.onload = null;
   for (const texture of [photoTex, plateTex, maskTex, grooveTex]) gl.deleteTexture(texture);
   for (const buffer of [posBuf, statBuf, uvBuf, idxBuf]) gl.deleteBuffer(buffer);
   gl.deleteProgram(prog);
  };
 }, [breed, light, plate, wrapRef, canvasRef, pointersRef, contactRef, fatRef, visualMood, meshRef, trial, pawsRef, qualityRef]);
 return gpuReady;
}
