import {
  BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, DataTexture,
  DoubleSide, LinearFilter, MeshBasicMaterial, SkinnedMesh
} from "three";
import { clamp } from "../../systems/interaction/zones.js";

const width=320, height=170;

// RG stores lateral comb direction, B the exposed roots, A the lifted edges.
export function combField() {
  const data=new Uint8Array(width*height*4);
  const map=new DataTexture(data,width,height);
  map.minFilter=map.magFilter=LinearFilter;
  const active=new Set();
  let dirty=true;
  for(let i=0;i<data.length;i+=4) data[i]=data[i+1]=128;
  function stroke(from,to,pressure,brush) {
    const x=to.x*width, y=to.y*height;
    const ax=from.x*width, ay=from.y*height;
    const dx=x-ax, dy=y-ay, len=Math.hypot(dx,dy);
    if(len>55) return stroke(to,to,pressure,brush);
    const radius=(brush?14:11)*Math.sqrt(pressure);
    const nx=len>.1?-dy/len:0, ny=len>.1?dx/len:1;
    for(let j=Math.max(0,Math.floor(Math.min(y,ay)-radius));j<=Math.min(height-1,Math.max(y,ay)+radius);j++){
      for(let i=Math.max(0,Math.floor(Math.min(x,ax)-radius));i<=Math.min(width-1,Math.max(x,ax)+radius);i++){
        const u=i+.5-ax,v=j+.5-ay;
        const t=clamp((u*dx+v*dy)/(len*len||1),0,1);
        const d=Math.hypot(u-dx*t,v-dy*t)/radius;
        if(d>=1)continue;
        const side=Math.tanh((nx*u+ny*v)*.86);
        const fall=(1-d*d)**2;
        const force=fall*Math.min(1,pressure)*(brush?1:.88);
        const k=(j*width+i)*4;
        const drag=len>.1 ? .28/len : 0;
        // Preserve the groove behind the finger as the next segment passes.
        const blend=Math.min(1,fall*2.5)*(t===0 && len>.1 ? .18 : 1);
        const push=(c,value)=>Math.round(data[k+c]*(1-blend)+value*blend);
        data[k]=push(0,128+94*force*(side*nx+dx*drag));
        data[k+1]=push(1,128+94*force*(side*ny+dy*drag));
        data[k+2]=Math.max(data[k+2],255*force*Math.exp(-d*d*28));
        data[k+3]=push(3,255*force*Math.exp(-((d-.4)**2)*16));
        active.add(k);
      }
    }
    dirty=true;
  }
  let elapsed=0;
  function update(dt){
    elapsed+=dt;
    if(active.size && elapsed>=1/60){
      const decay=Math.exp(-elapsed*1.85);
      for(const k of active){
        data[k]=128+Math.trunc((data[k]-128)*decay);
        data[k+1]=128+Math.trunc((data[k+1]-128)*decay);
        data[k+2]*=decay;
        data[k+3]*=decay;
        if(data[k]===128 && data[k+1]===128 && !data[k+2] && !data[k+3])active.delete(k);
      }
      dirty=true;
    }
    if(elapsed>=1/60)elapsed=0;
    if(dirty)map.needsUpdate=true;
    dirty=false;
  }
  return {map,stroke,update};
}

// Tapered three-vertex strands inherit the skin weights of the closest coat root.
export function addFur(body,breed) {
  const field=combField();
  const {position,normal,skinIndex,skinWeight,uv}=body.geometry.attributes;
  const pos=[],indices=[],weights=[],coords=[],tips=[];
  let seed=107;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let k=0;k<position.count;k++){
    const nz=normal.getZ(k);
    if(nz<.02)continue;
    const x=position.getX(k),y=position.getY(k),z=position.getZ(k);
    const nx=normal.getX(k),ny=normal.getY(k);
    const tail=breed.spine ? x>breed.spine[0][0]*6.4 || (y<115 && x>310) : x>420;
    const head=x<(breed.shoulder||20)*6.4-25;
    const angle=tail ? Math.atan2(y-140,x-(breed.spine?390:456))-Math.PI/2 :
      Math.atan2((y-(breed.spine?198:178))*.025,head?.65:1.9);
    const count=nz<.55?6:3;
    for(let n=0;n<count;n++){
      const ox=(random()-.5)*1.9,oy=(random()-.5)*1.9;
      const a=angle+(random()-.5)*.46;
      const length=(head?2.4:tail?3.3:4.6)*(.6+random()*.85)*(breed.coatLength||1);
      const fx=Math.cos(a)*length+nx*2.3,fy=Math.sin(a)*length+ny*2.3;
      const half=.19+random()*.26;
      const light=.74+random()*.53;
      const base=z+.5-clamp((nx*ox+ny*oy)/nz,-2,2);
      const rise=clamp(-(fx*nx+fy*ny)/nz,-1,4)+1.6;
      for(const sign of [-1,1,0]){
        const tip=sign===0;
        pos.push(x+ox+(tip?fx:-sign*half*Math.sin(a)),
          y+oy+(tip?fy:sign*half*Math.cos(a)),base+(tip?rise:0));
        coords.push(uv.getX(k),uv.getY(k));
        tips.push(+tip,light);
        for(let j=0;j<4;j++){
          indices.push(skinIndex.getComponent(k,j));
          weights.push(skinWeight.getComponent(k,j));
        }
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(pos,3));
  geometry.setAttribute("uv",new Float32BufferAttribute(coords,2));
  geometry.setAttribute("strand",new Float32BufferAttribute(tips,2));
  geometry.setAttribute("skinIndex",new Uint16BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new Float32BufferAttribute(weights,4));
  const mat=new MeshBasicMaterial({map:body.material.map,side:DoubleSide,transparent:true,
    opacity:.78,depthWrite:false});
  mat.forceSinglePass=true;
  field.roll={value:0};
  const bellyTint=`
      vec2 spot=(vMapUv-vec2(.44,.55))/vec2(.17,.125);
      float belly=roll*(1.-smoothstep(.46,1.16,length(spot)));
      diffuseColor.rgb=mix(diffuseColor.rgb,sqrt(diffuseColor.rgb)*vec3(1.,.94,.86),belly*.86);
  `;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.roll=field.roll;
    shader.uniforms.comb={value:field.map};
    shader.vertexShader="uniform sampler2D comb; attribute vec2 strand; varying vec2 tuft;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vec4 field = texture2D(comb,uv);
      vec2 push = (field.rg - vec2(128./255.))*2.7;
      transformed.xy += push * strand.x * 7.5;
      transformed.z += (field.a * 2. - field.b) * strand.x;
      tuft = vec2(strand.x,strand.y*(1.+field.a*.19-field.b*.54));
    `);
    shader.fragmentShader="uniform float roll; varying vec2 tuft;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      ${bellyTint}
      diffuseColor.rgb *= tuft.y;
      diffuseColor.a *= 1.-smoothstep(.38,1.,tuft.x);
    `);
  };

  body.material.onBeforeCompile=shader=>{
    shader.uniforms.roll=field.roll;
    shader.uniforms.comb={value:field.map};
    shader.fragmentShader="uniform float roll; uniform sampler2D comb;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      vec4 fur = texture2D(comb,vMapUv);
      vec2 flow = fur.rg - vec2(128./255.);
      diffuseColor *= texture2D(map,vMapUv-flow*vec2(.013,.024),-.4);
      ${bellyTint}
      diffuseColor.rgb *= 1.-fur.b*.60+fur.a*.15;
    `);
  };
  const hairs=new SkinnedMesh(geometry,mat);
  hairs.bind(body.skeleton,body.bindMatrix);
  hairs.frustumCulled=false;
  body.parent.add(hairs);
  return field;
}

