import { CanvasTexture, Group, Mesh, MeshStandardMaterial, SphereGeometry, SRGBColorSpace } from "three";
import { clamp } from "../../systems/interaction/zones.js";

// Shoulder, mitten, marking, width. Dimensions use the 640 x 340 model space.
export const pawCoats = {
  orange:["#bd6529","#dc8945","#803a18",1],
  "british-longhair":["#686163","#80787a","#423d42",1.08],
  "british-shorthair":["#62574e","#72675f","#403730",1.04],
  ragdoll:["#cfaa84","#fff3db","#76503b",1.07],
  siamese:["#bd905f","#38211d","#503125",.82],
  "maine-coon":["#84583a","#997051","#271913",1.15],
  persian:["#ddcbb8","#f5e7d5","#ad9981",1.13],
  bengal:["#c28142","#ca8e53","#301e16",.9],
  "scottish-fold":["#91857e","#b9ada3","#413937",1],
};

export function pawPose(breed,side,target,phase,portrait,still){
  const cx=(breed.shoulder || 21)*6.4, cy=breed.spine?146:162;
  const dx=target.x*6.4-cx, dy=target.y*3.4-cy;
  const distance=Math.hypot(dx,dy);
  const nx=distance>4?dx/distance:-1, ny=distance>4?dy/distance:0;
  const beat=still?0:Math.sin(phase+side*Math.PI/2);
  const swipe=(beat+1)*.5;
  const reach=101+swipe*30+clamp((distance-120)*.05,-4,4);
  // The forelegs sweep around the flanks when the lure goes behind the cat.
  const behind=clamp((nx-.54)*4,0,1);
  const spread=side*(34+9*(1-swipe));
  const minX=(breed.spine?(portrait?45:30):(portrait?29:0))+25;
  const frontX=nx*reach+ny*spread;
  const frontY=ny*reach-nx*spread;
  // Reserve space for the return stroke even near cropped portrait edges.
  const retreat=(1-swipe)*22;
  const x=clamp(cx+frontX*(1-behind)+(65+swipe*35)*behind,minX+retreat,610);
  const y=clamp(cy+frontY*(1-behind)+(side*(91+swipe*12)+ny*19)*behind,36+retreat,304-retreat);
  return {x,y,cx,cy,swipe,behind,nx,ny};
}

function coatMap(id,mitten){
  const [base,tip,mark]=pawCoats[id];
  const c=document.createElement("canvas");
  c.width=256;c.height=128;
  const g=c.getContext("2d"),gradient=g.createLinearGradient(0,0,0,128);
  gradient.addColorStop(0,mitten?tip:base);
  gradient.addColorStop(1,tip);
  g.fillStyle=gradient;g.fillRect(0,0,256,128);
  let seed=781;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  if(!mitten && ["orange","bengal","scottish-fold","maine-coon"].includes(id)){
    g.fillStyle=mark;
    g.globalAlpha=.71;
    for(let i=0;i<4;i++){
      const y=30+21*i;
      g.beginPath();g.moveTo(0,y);
      for(let x=0;x<=256;x+=4)g.lineTo(x,y+Math.sin(x*.09+i)*3+rand()*2);
      for(let x=256;x>=0;x-=4)g.lineTo(x,y+6+Math.sin(x*.09+i)*5+rand()*3);
      g.fill();
    }
  }
  for(let i=0;i<6200;i++){
    const x=rand()*256,y=rand()*128;
    g.strokeStyle=rand()>.55?"#fff6e4":mark;
    g.globalAlpha=.07+rand()*.21;
    g.lineWidth=.5+rand();
    g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*4-2,y+rand()*10);g.stroke();
  }
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;
  return map;
}

export function createPaws(model,breed,surface){
  const group=new Group();
  group.visible=false;
  // Behind the belly, above the cushion, so the limb roots stay hidden.
  group.position.z=-38;
  model.add(group);
  const ball=new SphereGeometry(1,24,16);
  const coat=mitten=>{
    const material=new MeshStandardMaterial({map:coatMap(breed.id,mitten),roughness:1});
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        outgoingLight *= .46 + .54*smoothstep(.05,.96,normal.z);
        #include <opaque_fragment>
      `);
    };
    return material;
  };
  const sleeve=coat(false),paw=coat(true);
  const width=pawCoats[breed.id][3];
  function oval(parent,mat,x,y,z,a,b,c){
    const mesh=new Mesh(ball,mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(a,b,c);
    parent.add(mesh);
    return mesh;
  }
  const legs=[-1,1].map(side=>{
    const arm=oval(group,sleeve,0,0,0,17*width,60,16);
    const foot=new Group();
    group.add(foot);
    foot.scale.setScalar(width);
    oval(foot,paw,0,0,1,16,16,13);
    for(let i=0;i<4;i++){
      const offset=i-1.5;
      oval(foot,paw,offset*7.6,12-offset**2*1.8,6,5.5,8,7);
    }
    return {arm,foot,side};
  });
  let phase=0;
  return (hand,dt,still)=>{
    if(!hand?.feather){group.visible=false;phase=0;return}
    const portrait=getComputedStyle(surface).getPropertyValue("--portrait").trim()==="1";
    phase+=dt*9;
    for(const {arm,foot,side} of legs){
      const pose=pawPose(breed,side,hand,phase,portrait,still);
      const follow=!group.visible||still?1:1-Math.exp(-dt*19);
      const end=foot.position;
      end.x+=(pose.x-end.x)*follow;
      end.y+=(340-pose.y-end.y)*follow;
      end.z=pose.swipe*6;
      const x=pose.cx+side*pose.ny*23*(1-pose.behind);
      const y=340-pose.cy-side*23*(pose.behind-pose.nx*(1-pose.behind));
      const dx=end.x-x,dy=end.y-y;
      arm.position.set(x+dx*.5,y+dy*.5,0);
      arm.scale.y=Math.hypot(dx,dy)*.5+10;
      arm.rotation.z=Math.atan2(-dx,dy);
      foot.rotation.z=arm.rotation.z+side*(pose.swipe-.5)*.32;
    }
    group.visible=true;
  };
}
