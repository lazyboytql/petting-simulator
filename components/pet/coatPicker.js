import { Box3, Matrix4, Vector2, Vector3 } from "three";

// The camera looks straight down -Z. Group adjacent triangles in the rest pose.
// A skinned point is a weighted average of its joint transforms, so the union
// box of those transforms also contains it while the cat moves.
export function createCoatPicker(body) {
  const {position,skinIndex,skinWeight,uv}=body.geometry.attributes;
  const index=body.geometry.index.array;
  const bins=new Map(), point=new Vector3();
  for(let i=0;i<index.length;i+=3){
    const root=index[i];
    const key=Math.floor(position.getX(root)/16)+64*Math.floor(position.getY(root)/16);
    if(!bins.has(key))bins.set(key,{bounds:new Box3(),bones:new Set(),faces:[]});
    const bin=bins.get(key);
    bin.faces.push(i);
    for(let j=i;j<i+3;j++){
      const id=index[j];
      bin.bounds.expandByPoint(point.fromBufferAttribute(position,id));
      for(let k=0;k<4;k++){
        if(skinWeight.getComponent(id,k)>0)bin.bones.add(skinIndex.getComponent(id,k));
      }
    }
  }
  const {bones,boneInverses}=body.skeleton;
  const transforms=bones.map(()=>new Matrix4());
  const bounds=new Box3(), scratch=new Box3(), world=new Matrix4();
  const verts=[], stamps=new Uint32Array(position.count);
  let pass=0;
  function vertex(id){
    if(stamps[id]!==pass){
      stamps[id]=pass;
      const v=verts[id]??=new Vector3();
      body.getVertexPosition(id,v).applyMatrix4(body.matrixWorld);
    }
    return verts[id];
  }
  return (x,y)=>{
    pass++;
    world.multiplyMatrices(body.matrixWorld,body.bindMatrixInverse);
    for(let i=0;i<bones.length;i++){
      transforms[i].multiplyMatrices(world,bones[i].matrixWorld)
        .multiply(boneInverses[i]).multiply(body.bindMatrix);
    }
    let top=-Infinity, hit=null;
    for(const bin of bins.values()){
      bounds.makeEmpty();
      for(const id of bin.bones)bounds.union(scratch.copy(bin.bounds).applyMatrix4(transforms[id]));
      if(x<bounds.min.x || x>bounds.max.x || y<bounds.min.y || y>bounds.max.y || top>bounds.max.z)continue;
      for(const i of bin.faces){
        const ia=index[i], ib=index[i+1], ic=index[i+2];
        const a=vertex(ia), b=vertex(ib), c=vertex(ic);
        const bx=b.x-a.x, by=b.y-a.y, cx=c.x-a.x, cy=c.y-a.y;
        const det=bx*cy-by*cx;
        if(det<=1e-9)continue;
        const u=((x-a.x)*cy-(y-a.y)*cx)/det;
        const v=(bx*(y-a.y)-by*(x-a.x))/det;
        const w=1-u-v;
        if(u<0 || v<0 || w<0)continue;
        const z=a.z*w+b.z*u+c.z*v;
        if(z<=top)continue;
        top=z;
        hit=new Vector2(uv.getX(ia)*w+uv.getX(ib)*u+uv.getX(ic)*v,
                        uv.getY(ia)*w+uv.getY(ib)*u+uv.getY(ic)*v);
      }
    }
    return hit;
  };
}
