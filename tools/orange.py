"""Run from project root with Blender 5.0 bpy. Units below are photo pixels."""
import bpy, numpy as np
import json, subprocess, sys
from pathlib import Path
from math import exp, sqrt, hypot
root=Path.cwd()
# python tools/orange.py [breed-id] under bpy 5 with Node available
name=sys.argv[1] if len(sys.argv)>1 else 'orange'
other=name!='orange'
if other:
    source="""
    import {BREEDS} from './components/pet/breeds.js';
    import {earTips} from './systems/interaction/zones.js';
    import {hipBounds} from './components/pet/tailPhysics.js';
    const b=BREEDS.find(b=>b.id===process.argv[1]);
    console.log(JSON.stringify({...b,ears:earTips[b.id],hip:hipBounds[b.id]}));
    """
    cfg=json.loads(subprocess.check_output(['node','--input-type=module','-e',source,name]))
    neck=cfg['shoulder']*6.4
    right,bottom=np.array(cfg['hip'])*[6.4,3.4]
    ea,eb=np.array(cfg['ears']).reshape(2,2)*[6.4,3.4]
    radius=cfg['tailRadius']*3
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mask=bpy.data.images.load(str(root/'public'/(cfg['mask'][1:] if other else 'textures/cat-mask.png')))
mask.scale(640,340)
inside=np.array(mask.pixels[:]).reshape(340,640,4)[::-1,:,0]>.57
# Rounded solid with a narrower section at the neck and a raised ridge on each ear.
dist=np.zeros_like(inside,dtype=float)
layer=inside.copy()
while layer.any():
    dist+=layer
    layer=np.logical_and.reduce([np.roll(layer,(dy,dx),(0,1)) for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]])
for _ in range(8):
    dist=sum(np.roll(dist,(dy,dx),(0,1)) for dx in range(-1,2) for dy in range(-1,2))/9
def smooth(a,b,x):
    t=min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)
rig=bpy.data.armatures.new(name)
arm=bpy.data.objects.new(name+'Rig',rig)
scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,x,y,z,parent=None):
    b=rig.edit_bones.new(name)
    b.head=(x,340-y,z)
    b.tail=(x,340-y+12,z)
    if parent: b.parent=rig.edit_bones[parent]
bone('Torso',245,161,43)
if other:
    bone('Neck',neck+10,144,46,'Torso')
    bone('Head',neck-17,140,48,'Neck')
    bone('EarA',ea[0]+10,ea[1]+17,55,'Head')
    bone('EarB',eb[0]+9,eb[1]-14,55,'Head')
    curve=np.array(cfg['spine'])*[6.4,3.4]
    arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(curve,axis=0),axis=1))]
    path=np.array([np.interp(np.linspace(0,arc[-1],8),arc,col) for col in curve.T]).T
else:
    bone('Neck',153,164,46,'Torso')
    bone('Head',122,161,48,'Neck')
    bone('EarA',90,125,55,'Head')
    bone('EarB',83,176,55,'Head')
    path=[(413,152),(443,152),(473,157),(496,173),(507,197),(499,222),(483,237),(466,246)]
for i,(x,y) in enumerate(path[:-1]):
    bone('Tail'+str(i),x,y,19,'Torso' if not i else 'Tail'+str(i-1))
bpy.ops.object.mode_set(mode='OBJECT')
def skin(x,y):
    if (x>right-18 or y>bottom-5) if other else x>410:
        best=1e6
        for i,((ax,ay),(bx,by)) in enumerate(zip(path,path[1:])):
            u,v=bx-ax,by-ay
            t=min(1,max(0,((x-ax)*u+(y-ay)*v)/(u*u+v*v)))
            d=hypot(x-ax-u*t,y-ay-v*t)
            if d<best: best,s=d,i+t
        f=min(6,max(-1,s-.5))
        if other:
            influence=max(smooth(right-18,right+14,x),smooth(bottom-5,bottom+11,y))
            f=(f+1)*influence-1
        elif y<210: f=max(-1,min(f,(x-414)/26-.5))
        j=max(-1,min(5,int(np.floor(f))))
        q=smooth(0,1,f-j)
        return {('Torso' if j<0 else 'Tail'+str(j)):1-q,'Tail'+str(j+1):q}
    if other:
        n=1-smooth(neck-15,neck+50,x)
        h=1-smooth(neck-37,neck+8,x)
        a=h*(1-smooth(5,28,hypot(x-ea[0],y-ea[1])))
        b=h*(1-smooth(5,27,hypot(x-eb[0],y-eb[1])))
        return {'Torso':1-n,'Neck':n-h,'Head':h-a-b,'EarA':a,'EarB':b}
    h=1-smooth(93,140,x)
    n=1-smooth(122,191,x)
    a=1-smooth(6,32,hypot(x-75,y-101))
    b=1-smooth(6,31,hypot(x-60,y-192))
    return {'Torso':1-n,'Neck':n-h,'Head':h-a-b,'EarA':a,'EarB':b}
verts=[];faces=[];weights=[];ids={}
def vertex(x,y,side):
    key=(x,y,side)
    if key in ids: return ids[key]
    d=dist[y,x]
    r=62-(62-radius)*max(smooth(right-44,right+22,x),smooth(bottom-16,bottom+15,y)) if other else 62-44*smooth(382,447,x)
    z=sqrt(max(0,r*r-max(0,r-d)**2))
    ear=exp(-((x-78)**2+(y-110)**2)/360)+exp(-((x-68)**2+(y-188)**2)/360)
    if other:
        ear=sum(exp(-((x-ex)**2+(y-ey)**2)/360) for ex,ey in (ea,eb))
        if name=='scottish-fold': ear*=.3
    ids[key]=len(verts)
    verts.append((x,340-y,r+side*z*.87+ear*39))
    weights.append(skin(x,y))
    return ids[key]
edges=set()
for y in range(2,338,2):
    for x in range(2,638,2):
        if dist[y+1,x+1]<2.3:continue
        ring=[(x,y),(x,y+2),(x+2,y+2),(x+2,y)]
        for side in [1,-1]:
            faces.append([vertex(*p,side) for p in ring[::side]])
        for p,q in zip(ring,ring[1:]+ring[:1]):
            if (q,p) in edges:edges.remove((q,p))
            else:edges.add((p,q))
for p,q in edges:
    faces.append([vertex(*q,1),vertex(*p,1),vertex(*p,-1),vertex(*q,-1)])
mesh=bpy.data.meshes.new('OrangeCoat')
mesh.from_pydata(verts,[],faces)
obj=bpy.data.objects.new('Coat' if other else 'CamMuop',mesh)
scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.shade_smooth()
mod=obj.modifiers.new('Smooth outline','SMOOTH')
mod.iterations=5
bpy.ops.object.modifier_apply(modifier=mod.name)
uv=mesh.uv_layers.new()
for loop in mesh.loops:
    x,y,z=mesh.vertices[loop.vertex_index].co
    uv.data[loop.index].uv=(x/640,y/340)
mat=bpy.data.materials.new('TabbyFur')
mat.use_nodes=True
tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
tex.image=bpy.data.images.load(str(root/'public'/(cfg['photo'][1:] if other else 'textures/cat-orange.jpg')))
tex.image.pack()
mat.node_tree.links.new(tex.outputs[0],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
obj.data.materials.append(mat)
for b in rig.bones:
    group=obj.vertex_groups.new(name=b.name)
    for i,w in enumerate(weights):
        if w.get(b.name,0)>0:group.add([i],w[b.name],'REPLACE')
obj.parent=arm
obj.modifiers.new('Skeleton','ARMATURE').object=arm
arm.show_in_front=True
rig.display_type='STICK'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools'/(name+'.blend')))
bpy.ops.export_scene.gltf(filepath=str(root/'public'/(name+'.glb')),export_yup=False,export_animations=False)

