import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three";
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


// Unwrap the cat's own shoulder and flank onto the leg. The two sides
// sample different strips, so even tabby markings aren't mirrored copies.
function coatMap(image,breed,side){
  const c=document.createElement("canvas");
  c.width=128;c.height=384;
  const ctx=c.getContext("2d");
  const [base,tip]=pawCoats[breed.id];
  ctx.fillStyle=base;
  ctx.fillRect(0,0,128,384);
  ctx.save();
  ctx.translate(128,0);
  ctx.rotate(Math.PI/2);
  const row=side<0?.327:.454;
  ctx.drawImage(image,image.width*.315,image.height*row,image.width*.222,image.height*.107,0,0,384,128);
  ctx.restore();
  // Retain fine local highlights beneath points and pale socks.
  const pixels=ctx.getImageData(0,0,128,384);
  const data=pixels.data;
  const color=[1,3,5].map(i=>parseInt(tip.slice(i,i+2),16));
  const point=breed.id==="siamese",sock=breed.id==="ragdoll";
  let seed=side+813;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let y=0;y<384;y++)for(let x=0;x<128;x++){
    const k=4*(128*y+x);
    const t=y/384+.014*Math.sin(x*.15)+.025*random();
    const blend=point?clamp((t-.33)*2.1,0,.95):sock?clamp((t-.66)*8,0,.88):clamp((t-.66)*2.1,0,.61);
    const noise=(random()-.5)*16;
    for(let j=0;j<3;j++)data[k+j]+=blend*(color[j]-data[k+j])+noise;
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<4200;i++){
    const x=random()*128,y=random()*384;
    ctx.strokeStyle=random()>.54?"#fff6dc":"#281709";
    ctx.globalAlpha=.025+random()*.115;
    ctx.lineWidth=.6+random();
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x+(x-64)*.055+random()*3-1.5,y+random()*14);ctx.stroke();
  }
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;
  return map;
}

// Rings run from the upper foreleg through the carpus to the four toes.
// Negative stations are measured from the wrist, in source-image pixels.
const profile=[
  [-132,16,14],[-105,22,18],[-78,20,17],[-55,17.6,15],
  [-38,15.7,14],[-24,13.8,12],[-16,13,11],[-10,14,11],
  [-4,15.3,12],[1,16,12],[6,15.7,11],[10,14.9,9],
  [13,13,7],[15,10,5],[16.5,6,3],[17,.1,.1],
];

export function forelegGeometry(breed,side){
  const width=pawCoats[breed.id][3],length=breed.coatLength||1;
  const pos=[],uv=[],colors=[],indices=[];
  const segments=64;
  function point(y,w,h,angle,lift=0,lean=0){
    const s=Math.sin(angle),c=Math.cos(angle);
    const x=s*w*width;
    const toe=clamp((y+3)/13,0,1);
    const groove=Math.pow(Math.max(0,Math.cos(x*2*Math.PI/(7.75*width))),3)*toe;
    const z=h*c*(1-.26*groove);
    const bend=side*(Math.sin(clamp(-y/132,0,1)*Math.PI)*5+toe*1.6);
    // The middle digits extend beyond the shorter outer pair.
    const crown=toe*(3.5-9*(x/(16*width))**2);
    pos.push(x+bend+lift*s+lean,y+crown-2.8*groove,z+lift*c);
    uv.push(.5+x/(width*46),1-clamp((y+132)/150,0,1));
    const light=(.45+.63*Math.sqrt(Math.max(0,c)))*(1-.45*groove);
    colors.push(light,light,light);
  }
  for(let r=0;r<profile.length;r++)for(let j=0;j<segments;j++){
    const a=r*segments+j,b=r*segments+(j+1)%segments;
    point(...profile[r],j*2*Math.PI/segments);
    if(r)indices.push(a-segments,b-segments,a,b-segments,b,a);
  }
  const geometry=new BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position",new Float32BufferAttribute(pos,3));
  geometry.computeVertexNormals();
  const normals=Array.from(geometry.attributes.normal.array);
  // Individual tapered guard hairs break up the silhouette of the wrist.
  let seed=side+728;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<1500;i++){
    const r=1+Math.floor(random()*11),t=random();
    const [y,w,h]=profile[r].map((n,k)=>n+(profile[r+1][k]-n)*t);
    const a=(random()-.5)*3.6, size=(1.5+random()*4)*length*(y>0?.43:1);
    const idx=pos.length/3;
    point(y,w,h,a,.24,-.31);
    point(y+.35,w,h,a+.017,.32,.31);
    point(y+size,w,h,a,.55+size*.36,(random()-.5)*1.8);
    for(let j=0;j<3;j++)normals.push(Math.sin(a),0,Math.cos(a));
    indices.push(idx,idx+1,idx+2);
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position",new Float32BufferAttribute(pos,3));
  geometry.setAttribute("normal",new Float32BufferAttribute(normals,3));
  geometry.setAttribute("uv",new Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  return geometry;
}

export function createPaws(model,breed,surface,image){
  const group=new Group();
  group.visible=false;
  group.position.z=-38;
  model.add(group);
  const legs=[-1,1].map(side=>{
    const material=new MeshStandardMaterial({
      map:coatMap(image,breed,side),roughness:1,vertexColors:true,side:DoubleSide
    });
    const extension={value:1},flex={value:0};
    material.onBeforeCompile=shader=>{
      shader.uniforms.extension=extension;
      shader.uniforms.flex=flex;
      shader.vertexShader="uniform float extension; uniform float flex;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        // Only the hidden upper arm shortens. Paw size stays constant.
        transformed.y += min(0.,position.y+25.)*(extension-1.);
        float wrist=smoothstep(-20.,10.,position.y);
        transformed.x += flex*wrist;
        transformed.z += 3.*wrist;
      `);
    };
    const arm=new Mesh(forelegGeometry(breed,side),material);
    group.add(arm);
    return {arm,side,extension,flex};
  });
  return hunt=>{
    group.visible=hunt.paws.length>0;
    for(const {arm,side} of legs)arm.visible=hunt.paws.some(p=>p.side===side);
    for(const pose of hunt.paws){
      const {arm,side,extension,flex}=legs[pose.side===-1?0:1];
      arm.position.set(pose.x,340-pose.y,pose.swipe*6);
      const dx=pose.x-hunt.cx,dy=hunt.cy+side*32-pose.y;
      extension.value=clamp((Math.hypot(dx,dy)-18)/107,.4,1.5);
      flex.value=side*(pose.swipe-.5)*4;
      arm.rotation.z=Math.atan2(-dx,dy);
    }
  };
}
