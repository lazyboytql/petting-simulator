"use client";
import { useEffect, useRef, useState } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Mesh, SphereGeometry, MeshStandardMaterial, AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import { createCoatPicker } from "./coatPicker";
import { createPaws } from "./featherPaws";
import { renderRatio } from "./quality";
import { gestures, updateRoll } from "./catGestures";
import { createHunt } from "./featherHunt";
import { followTarget } from "./motion";
import { addFur } from "./orangeFur";
import { clamp, hitPart } from "@/systems/interaction/zones";

export default function OrangeTrial({ qualityRef, breed, pointers, contact, visualMood, fat, pick, setTrial }) {
  const canvas = useRef(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const surface = canvas.current;
    const scene = new Scene();
    const camera = new OrthographicCamera(0,640,340,0,1,1500);
    camera.position.z = 800;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame, renderer, stopped = false, observer, fur, clearResize;
    const fallback=()=>setTrial(false);
    surface.addEventListener("webglcontextlost",fallback);
    const release = model => model.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
      o.skeleton?.dispose();
    });
    new GLTFLoader().loadAsync("/"+breed.id+".glb").then(({scene:model}) => {
      if (stopped) return release(model);
      scene.add(model);
      const body = model.getObjectByName(breed.spine ? "Coat" : "CamMuop");
      const bone = name => body.skeleton.getBoneByName(name);
      const tail = Array.from({length:7},(_,i)=>bone("Tail"+i));
      const curl=breed.id==="orange" ? [-.74,-.68,-.46,-.08,.18,.32,.12]
        : ["bengal","siamese"].includes(breed.id) ? [-.32,-.39,-.25,-.12,-.13,-.21,-.18]
        : [-.17,-.28,-.22,-.12,-.13,-.21,-.18];
      renderer = new WebGLRenderer({canvas:surface, alpha:true, antialias:devicePixelRatio<1.5});
      const resize = () => {
        // Include the CSS rotation and vertical stretch of the portrait view.
        const rect=surface.getBoundingClientRect();
        const portrait=getComputedStyle(surface).getPropertyValue("--portrait").trim()==="1";
        const w=portrait?rect.height:rect.width,h=portrait?rect.width:rect.height;
        if(!w || !h)return;
        // All nine coat textures are 2016 x 1072. Bound GPU cost at their native size.
        const ratio=renderRatio(qualityRef.current.mode,w,h);
        renderer.setDrawingBufferSize(Math.round(w*ratio),Math.round(h*ratio),1);
      };
      qualityRef.current.resize=resize;
      resize();
      observer = new ResizeObserver(resize);
      observer.observe(surface);
      window.addEventListener("resize",resize);
      clearResize=()=>window.removeEventListener("resize",resize);
      const light = new DirectionalLight(0xffeedb, .62);
      light.position.set(-3,4,6);
      scene.add(new AmbientLight(0xffffff,2.78),light);
      body.material.roughness=1;
      body.frustumCulled=false;
      fur=addFur(body,breed);
      const sampleCoat=createCoatPicker(body);
      let paws;
      const hunt=createHunt(breed);
      const tongue=new Mesh(new SphereGeometry(1,12,8),new MeshStandardMaterial({color:0xd78284}));
      model.add(tongue);
      pick.current=(x,y,stroke,pressure,brush)=>{
        const uv=sampleCoat(x*6.4,(100-y)*3.4);
        if(!uv) {
          stroke.furUV=null;
          return null;
        }
        fur.stroke(stroke.furUV || uv,uv,pressure,brush);
        stroke.furUV=uv;
        const sx=uv.x*100, sy=uv.y*100;
        return !breed.spine && sx>66 ? "tail" : hitPart(breed,sx,sy);
      };
      let yaw=0, speed=0;
      let clock=0, twitch=0, lastMood, last=performance.now(), phase=0, tension=0;
      const draw=now=>{
        const dt=clamp((now-last)/1000,0,.05);
        last=now;
        clock+=dt;
        const m=visualMood.current;
        const active=!reduced.matches && !m.sleeping;
        const hand=[...pointers.current.values()].find(p=>p.down);
        const pose=hunt(hand,dt,reduced.matches,m.energy,m.carton);
        updateRoll(m.roll,dt,hand,pose,m,reduced.matches);
        fur.roll.value=m.roll.amount;
        const gesture=gestures(m.roll.time,pose);
        const limbs=pose.active ? pose : {...pose,paws:gesture.paws};
        if(limbs.paws.length && !paws)paws=createPaws(model,breed,surface,body.material.map.image);
        paws?.(limbs);
        const lick=pose.lip || gesture.groom*Math.max(0,Math.sin(11*m.roll.time));
        tongue.visible=lick>.05;
        tongue.position.set(pose.cx-pose.muzzle-2*lick,340-pose.cy-gesture.groom*22,42);
        tongue.scale.set(7*lick,4*lick,2*lick);
        const target=hand || contact.current;
        const alert=hand?.toy || m.reaction==="grumpy" || m.phase==="furious";
        const aim=hand?.toy || hand?.food ? clamp(-pose.look*.006,-.19,.19) :
          active && alert && target ? clamp((46-target.y)*.009,-.19,.19) : 0;
        [yaw,speed]=followTarget(yaw,speed,aim+gesture.yaw+.14*m.roll.swing,dt,14);
        const c=Math.cos(pose.angle)*pose.scale,s=Math.sin(pose.angle)*pose.scale;
        model.rotation.z=-pose.angle;
        model.scale.setScalar(pose.scale);
        model.position.set(pose.x-c*pose.cx-s*(340-pose.cy),
          340-pose.y+s*pose.cx-c*(340-pose.cy),0);
        if(m.reaction!==lastMood?.reaction && m.reaction && active) twitch=.36;
        lastMood=m;
        twitch=Math.max(0,twitch-dt);
        const flick=pose.wiggle*.32+(active?Math.sin(twitch*17.45)*twitch*(breed.id==="scottish-fold"?.16:.52):0);
        bone("Neck").rotation.z=-yaw*.4;
        bone("Head").rotation.z=-yaw*.6;
        const head=bone("Head");
        head.rotation.y+=((active && hand?.toy ? .045 : gesture.pitch-.11*pose.chew-.05*pose.lip)-head.rotation.y)*(1-Math.exp(-dt*9));
        bone("EarA").rotation.x=flick;
        bone("EarA").rotation.z=flick*.65;
        bone("EarB").rotation.x=-flick*.78;
        bone("EarB").rotation.z=-flick*.55;
        const root=bone("Torso");
        root.rotation.x=.43*m.roll.amount+.22*m.roll.swing;
        root.rotation.z=.032*gesture.settle+.06*m.roll.swing;
        root.scale.x=1+.022*gesture.stretch;
        root.scale.y=1+.13*m.roll.amount-.035*gesture.stretch+fat.current*(.13-.09*pose.tuck)+.23*pose.tuck+(reduced.matches?0:.008*Math.sin(clock*1.55));
        tension+=(m.anger/100-tension)*(1-Math.exp(-dt*6));
        phase+=dt*(1.9+5*tension);
        tail.forEach((b,i)=>{
          const wave=phase-i*.21;
          const swing=pose.swish*.048+(.009+.005*m.happiness/100+.058*tension)*Math.sin(wave);
          const drag=hand?.tail?clamp((hand.x-hand.startX)*.003,-.03,.03):0;
          const free=active?(swing+drag)*Math.min(1,i*.45)*(breed.tailRadius>=10?.66:1):0;
          const goal=free*(1-pose.tuck)+curl[i]*pose.tuck;
          b.rotation.z+=(goal-b.rotation.z)*(reduced.matches?1:1-Math.exp(-dt*19));
        });
        fur.update(dt);
        renderer.render(scene,camera);
        frame=requestAnimationFrame(draw);
      };
      draw(last);
      show(true);
    }).catch(error=>{
      if(!stopped){
        pick.current=null;
        console.warn(breed.name+" 3D",error);
        fallback();
      }
    });
    return ()=>{
      stopped=true;
      surface.removeEventListener("webglcontextlost",fallback);
      pick.current=null;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      clearResize?.();
      qualityRef.current.resize=null;
      fur?.map.dispose();
      release(scene);
      renderer?.dispose();
      // Breed changes unmount the canvas. Release its GPU slot promptly,
      // but leave a reused canvas available during React effect replays.
      if (!surface.isConnected && renderer) {
        const gl = renderer.getContext();
        if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
  },[breed,pointers,contact,visualMood,fat,pick,setTrial,qualityRef]);
  return <canvas ref={canvas} aria-hidden="true" className="orange-trial" data-ready={visible}
    style={{visibility:visible?"visible":"hidden",filter:"drop-shadow(3px 5px 5px #36201260)"}}/>;
}

