import test from "node:test";
import assert from "node:assert/strict";
import {combField} from "../components/pet/orangeFur.js";
import {createLooseFur} from "../components/pet/looseFur.js";

test("fast brushing samples each patch of fur and clears after settling",t=>{
  const colors=new Set();
  let frame;
  const pixels=new Uint8Array(320*170*4);
  for(let i=0;i<pixels.length;i+=4){
    pixels[i/4%320<160?i:i+2]=235;
    pixels[i+3]=255;
  }
  const noop=()=>{};
  const ctx={drawImage:noop,getImageData:()=>({data:pixels}),clearRect:noop,
    save:noop,restore:noop,translate:noop,rotate:noop,beginPath:noop,moveTo:noop,
    bezierCurveTo:noop,stroke(){
      if(this.strokeStyle.startsWith("rgb(")){
        const [r,,b]=this.strokeStyle.slice(4,-1).split(",").map(Number);
        colors.add(r>b?"red":"blue");
      }
    }};
  const canvas={width:960,height:510,getContext:()=>ctx};
  const mocks={document:{createElement:()=>canvas},matchMedia:()=>({matches:false}),
    getComputedStyle:()=>({getPropertyValue:()=>"0"}),requestAnimationFrame:fn=>{frame=fn;return 1}};
  for(const [key,value] of Object.entries(mocks)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    globalThis[key]=value;
    t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
  }
  const fur=createLooseFur(canvas,{naturalWidth:320});
  fur.shed({x:40,y:45,furUV:{x:.60,y:.45}},60,45);
  frame(performance.now()+150);
  assert.deepEqual(colors,new Set(["red","blue"]));
  colors.clear();
  frame(performance.now()+3000);
  assert.equal(colors.size,0);
});

test("a stroke separates both sides of the coat, then fully settles",()=>{
  const field=combField();
  const data=field.map.image.data;
  const rest=data.slice();
  field.stroke({x:.4,y:.5},{x:.5,y:.5},1,false);
  const at=(x,y,c)=>data[4*(y*320+x)+c];
  assert.ok(at(145,81,1)<128 && at(145,88,1)>128);
  assert.ok(at(145,85,2)>at(145,89,2));
  assert.ok(at(145,85,0)>128);
  field.stroke({x:.5,y:.5},{x:.4,y:.5},1,false);
  assert.ok(at(145,85,0)<128);
  for(let i=0;i<180;i++)field.update(1/60);
  assert.deepEqual(data,rest);
  field.map.dispose();
});

test("brush reaches wider and separate touches do not leave a connecting line",()=>{
  const field=combField();
  const point={x:.3,y:.5};
  const data=field.map.image.data;
  const sample=4*(96*320+96)+1;
  field.stroke(point,point,1,false);
  assert.equal(data[sample],128);
  field.stroke(point,point,1,true);
  assert.ok(data[sample]>128);
  field.stroke(point,{x:.75,y:.5},1,false);
  assert.equal(data[4*(85*320+160)+2],0);
  field.map.dispose();
});
