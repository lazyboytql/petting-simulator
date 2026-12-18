import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BREEDS } from "../components/pet/breeds.js";
import { createCoatPicker } from "../components/pet/coatPicker.js";

test("animated coat picking agrees with Three.js at head, back, moving tail and empty space",async()=>{
  for(const breed of BREEDS){
    const bytes=readFileSync(new URL("../public/"+breed.id+".glb",import.meta.url));
    const end=20+bytes.readUInt32LE(12);
    const doc=JSON.parse(bytes.toString("utf8",20,end));
    // Node has no image decoder. Keep the original binary geometry and skip materials.
    delete doc.images;
    delete doc.textures;
    delete doc.materials;
    for(const mesh of doc.meshes)for(const part of mesh.primitives)delete part.material;
    bytes.write(JSON.stringify(doc).padEnd(end-20),20,end-20,"utf8");
    const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),"");
    const body=scene.getObjectByName(breed.spine?"Coat":"CamMuop");
    const pick=createCoatPicker(body);
    scene.position.set(12,-8,0);
    body.skeleton.getBoneByName("Head").rotation.z=.13;
    body.skeleton.getBoneByName("Torso").scale.y=1.12;
    for(let i=1;i<7;i++)body.skeleton.getBoneByName("Tail"+i).rotation.z=.04;
    scene.updateMatrixWorld(true);
    for(const [x,y] of [[0,0],[280,182],[breed.spine?165:109,178],
      ...[2,4,6].map(i=>body.skeleton.getBoneByName("Tail"+i).getWorldPosition(new Vector3()).toArray())]){
      const ray=new Raycaster(new Vector3(x,y,800),new Vector3(0,0,-1));
      const reference=ray.intersectObject(body,false)[0]?.uv;
      const actual=pick(x,y);
      assert.equal(Boolean(actual),Boolean(reference),breed.id);
      if(reference)assert.ok(actual.distanceTo(reference)<1e-5,breed.id);
    }
  }
});
