"use client";
import { useEffect, useRef, useState } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import { createCoatPicker } from "./coatPicker";
import { createPaws } from "./featherPaws";
import { followTarget } from "./motion";
import { addFur } from "./orangeFur";
import { chase, clamp, hitPart } from "@/systems/interaction/zones";

export default function OrangeTrial({ breed, pointers, contact, visualMood, fat, pick, setTrial }) {
  const canvas = useRef(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const surface = canvas.current;
    const scene = new Scene();
    const camera = new OrthographicCamera(0,640,340,0,1,1500);
    camera.position.z = 800;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame, renderer, stopped = false, observer, fur;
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
      renderer = new WebGLRenderer({canvas:surface, alpha:true, antialias:devicePixelRatio<1.5});
      const resize = () => {
        const w=surface.clientWidth,h=surface.clientHeight;
        if(!w || !h)return;
        const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(850000/(w*h)));
        renderer.setDrawingBufferSize(w,h,ratio);
      };
      resize();
      observer = new ResizeObserver(resize);
      observer.observe(surface);
      const light = new DirectionalLight(0xffeedb, .62);
      light.position.set(-3,4,6);
      scene.add(new AmbientLight(0xffffff,2.78),light);
      body.material.roughness=1;
      body.frustumCulled=false;
      fur=addFur(body,breed);
      const sampleCoat=createCoatPicker(body);
      let paws;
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
      let yaw=0, speed=0, sx=0, sy=0, vx=0, vy=0;
      let clock=0, twitch=0, lastMood, last=performance.now(), phase=0, tension=0;
      const draw=now=>{
        const dt=clamp((now-last)/1000,0,.05);
        last=now;
        clock+=dt;
        const m=visualMood.current;
        const active=!reduced.matches && !m.sleeping;
        const hand=[...pointers.current.values()].find(p=>p.down);
        if(hand?.feather && !paws)paws=createPaws(model,breed,surface);
        paws?.(hand,dt,reduced.matches);
        const target=hand || contact.current;
        const alert=hand?.toy || m.reaction==="grumpy" || m.phase==="furious";
        const aim=active && alert && target ? clamp((46-target.y)*.009,-.19,.19) : 0;
        [yaw,speed]=followTarget(yaw,speed,aim,dt,14);
        const [dx,dy]=chase(active?hand:null);
        [sx,vx]=followTarget(sx,vx,dx*3,dt,7);
        [sy,vy]=followTarget(sy,vy,-dy*1.8,dt,7);
        model.position.set(sx,sy,0);
        if(m!==lastMood && m.reaction && active) twitch=.36;
        lastMood=m;
        twitch=Math.max(0,twitch-dt);
        const flick=active?Math.sin(twitch*17.45)*twitch*(breed.id==="scottish-fold"?.16:.52):0;
        bone("Neck").rotation.z=-yaw*.4;
        bone("Head").rotation.z=-yaw*.6;
        const head=bone("Head");
        head.rotation.y+=((active && hand?.toy ? .045 : 0)-head.rotation.y)*(1-Math.exp(-dt*9));
        bone("EarA").rotation.x=flick;
        bone("EarA").rotation.z=flick*.65;
        bone("EarB").rotation.x=-flick*.78;
        bone("EarB").rotation.z=-flick*.55;
        const root=bone("Torso");
        root.scale.y=1+fat.current*.13+(reduced.matches?0:.008*Math.sin(clock*1.55));
        tension+=(m.anger/100-tension)*(1-Math.exp(-dt*6));
        phase+=dt*(1.9+5*tension);
        tail.forEach((b,i)=>{
          const wave=phase-i*.21;
          const swing=(.009+.005*m.happiness/100+.058*tension)*Math.sin(wave);
          const drag=hand?.tail?clamp((hand.x-hand.startX)*.003,-.03,.03):0;
          const goal=active?(swing+drag)*Math.min(1,i*.45)*(breed.tailRadius>=10?.66:1):0;
          b.rotation.z+=(goal-b.rotation.z)*(1-Math.exp(-dt*15));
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
  },[breed,pointers,contact,visualMood,fat,pick,setTrial]);
  return <canvas ref={canvas} aria-hidden="true" className="orange-trial" data-ready={visible}
    style={{visibility:visible?"visible":"hidden",filter:"drop-shadow(3px 5px 5px #36201260)"}}/>;
}

