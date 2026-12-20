"use client";

import { useEffect, useRef, useState } from "react";
import { createCarton } from "./carton";
import { bellyPart } from "./catGestures";
import { releaseMouse } from "./scurryingMouse";
import { ballLifetime, playBounds, rollBall } from "./rollingYarn";
import { petAudio } from "@/systems/audio/PetAudio";
import { toys } from "./toys";
import Meal from "./Meal";
import dynamic from "next/dynamic";
const OrangeTrial = dynamic(() => import("./OrangeTrial"), { ssr:false });

import { canComfort, shouldReactToMove, clamp, meshSource, hitPart, keyboardStroke } from "@/systems/interaction/zones";
import { usePetRenderer } from "./usePetRenderer";
import { createLooseFur } from "./looseFur";


const MASK_WIDTH = 256;
const MASK_HEIGHT = 136;

export default function PhotoPet({ carton, boxStage, placeCarton, boxChanged, quality, onHesitate, previewing, onFeed, tool, breed, fat, mood, resetVersion, onTouchPart, onContactEnd }) {
 const playing = Boolean(toys[tool]);
 const { plate } = breed.scene;
 const wrapRef = useRef(null);
 const canvasRef = useRef(null);
 const handRef = useRef(null);
 const pawsRef=useRef(null);
 const looseRef=useRef(null);
 const photoRef=useRef(null);
 const loose=useRef(null);
 useEffect(()=>{
  loose.current=createLooseFur(looseRef.current,photoRef.current,breed.coatLength);
  loose.current.prepare();
  return ()=>loose.current.clear();
 },[breed.photo,breed.coatLength,resetVersion]);
 const contactRef = useRef(null);
 const releaseTimer=useRef(null);
 const keyboardFrame = useRef(0);
 const maskRef = useRef(null);
 const pointersRef = useRef(new Map());
 const fatRef = useRef(fat);
 const hint=useRef(null);
 const roll=useRef({time:0,amount:0,hint});
 const visualMood = useRef(mood);
 const feedHandler=useRef(onFeed);
 feedHandler.current=onFeed;
 const hesitateHandler=useRef(onHesitate);
 hesitateHandler.current=onHesitate;
 const touchHandler = useRef(onTouchPart);
 const meshRef = useRef(null);
 const pick = useRef(null);
 const [trial,setTrial] = useState(() => typeof window!=="undefined" &&
  new URLSearchParams(window.location.search).get("mode")!=="2d");
 const qualityRef=useRef({mode:quality});
 useEffect(()=>{
  qualityRef.current.mode=quality;
  qualityRef.current.resize?.();
 },[quality]);
 const gpuReady = usePetRenderer(breed, wrapRef, canvasRef, pointersRef, contactRef, fatRef, visualMood, meshRef, trial, pawsRef, qualityRef);
 fatRef.current = fat;
 visualMood.current = {...mood,carton,roll:roll.current,petByHand:tool==="hand"};
 touchHandler.current = onTouchPart;

 useEffect(() => {
  const mask = new Image();
  mask.onload = () => {
   const surface = document.createElement("canvas");
   surface.width = MASK_WIDTH;
   surface.height = MASK_HEIGHT;
   const ctx = surface.getContext("2d", { willReadFrequently: true });
   if (!ctx) return;
   ctx.drawImage(mask, 0, 0, MASK_WIDTH, MASK_HEIGHT);
   maskRef.current = ctx.getImageData(0, 0, MASK_WIDTH, MASK_HEIGHT).data;
  };
  mask.src = breed.mask;
  const pointers = pointersRef.current;
  return () => {
   mask.onload = null;
   maskRef.current = null;
   cancelAnimationFrame(keyboardFrame.current);
   clearTimeout(releaseTimer.current);
   pointers.clear();
   onContactEnd();
  };
 }, [breed.mask, onContactEnd]);

 useEffect(() => {
  clearTimeout(releaseTimer.current);
  pointersRef.current.clear();
  contactRef.current = null;
  cancelAnimationFrame(keyboardFrame.current);
  handRef.current.dataset.active = "false";
  if(tool.food){
   const point=tool.keyboard ? {x:50,y:50} : locate(tool);
   const food={
    ...point,food:true,waitMs:tool.waitMs,down:tool.keyboard,tilt:0,
    onHesitate:value=>hesitateHandler.current?.(value),
    onEat:()=>feedHandler.current?.()
   };
   pointersRef.current.set("meal",food);
   syncHand();
  }
  onContactEnd();
 }, [resetVersion, tool, onContactEnd]);

 useEffect(() => {
  if (mood.phase !== "sulking") return;
  const timer = window.setInterval(() => {
   const now = performance.now();
   const comfort = [...pointersRef.current.values()].find(
    (pointer) => canComfort(pointer, now),
   );
   if (!comfort || visualMood.current.phase !== "sulking") return;
   comfort.lastMoodAt = now;
   comfort.reaction = touchHandler.current(comfort.part);
  }, 120);
  return () => window.clearInterval(timer);
 }, [mood.phase]);

 function stopSoundWhenReleased() {
  if (![...pointersRef.current.values()].some((pointer) => pointer.down)) onContactEnd();
 }

 function locate(event) {
  const surface = wrapRef.current;
  const bounds = surface.getBoundingClientRect();
  const horizontal = (event.clientX - bounds.left) * 100 / bounds.width;
  const vertical = (event.clientY - bounds.top) * 100 / bounds.height;
  const portrait = getComputedStyle(surface).getPropertyValue("--portrait").trim() === "1";
  return { x: portrait ? vertical : horizontal, y: portrait ? horizontal : vertical };
 }

 function partAt(x, y, stroke, pressure) {
  if(pick.current){
   const part=pick.current(x,y,stroke,pressure,tool==="brush");
   return tool==="hand" && part ? bellyPart(roll.current,stroke.furUV.x*100,stroke.furUV.y*100,part) : part;
  }
  const mesh = meshRef.current;
  const source = mesh ? meshSource(mesh, x, y) : { x, y };
  if (!source || !maskRef.current) return null;
  const col = Math.floor(source.x * MASK_WIDTH / 100);
  const row = Math.floor(source.y * MASK_HEIGHT / 100);
  if (col < 0 || row < 0 || col >= MASK_WIDTH || row >= MASK_HEIGHT ||
      maskRef.current[(row * MASK_WIDTH + col) * 4] < 128) return null;
  if(tool==="brush") stroke.furUV={x:source.x/100,y:source.y/100};
  const part=hitPart(breed, source.x, source.y);
  return tool==="hand"?bellyPart(roll.current,source.x,source.y,part):part;
 }

 function syncHand() {
  const hand = handRef.current;
  const pointer = [...pointersRef.current.values()].find((item) => item.down || (item.food && !item.hidden));
  hand.dataset.active = String(Boolean(pointer));
  if (!pointer) return;
  hand.style.left = pointer.x + "%";
  hand.style.top = pointer.y + "%";
  hand.style.setProperty("--tilt", clamp(pointer.tilt, -18, 18) + "deg");
 }

 function moveMeal(event){
  const target=pointersRef.current.get("meal");
  if(!target || !event.isPrimary)return;
  const {x,y}=locate(event);
  const frame=wrapRef.current.parentElement.getBoundingClientRect();
  target.down=event.clientX>=frame.left && event.clientX<=frame.right &&
    event.clientY>=frame.top && event.clientY<=frame.bottom;
  target.hidden=!target.down;
  target.x=x;
  target.y=y;
  syncHand();
 }

 function onDown(event) {
  if (previewing || (playing && pointersRef.current.size)) return;
  if (event.button !== 0) return;
  if(onFeed){
   event.currentTarget.setPointerCapture(event.pointerId);
   moveMeal(event);
   return;
  }
  const { x, y } = locate(event);
  if(tool==="box"){
   placeCarton(createCarton({x,y},playBounds(wrapRef.current),breed,boxChanged));
   return;
  }
  const pressure = event.pointerType === "mouse" ? 1 : clamp(.72 + event.pressure * .55, .72, 1.25);
  const stroke = {};
  const part = playing ? "toy" : partAt(x,y,stroke,pressure);
  if (!part) return;
  event.currentTarget.setPointerCapture(event.pointerId);
  const pointer=beginStroke(event.pointerId, x, y, pressure, part);
  if(playing && !["yarn","mouse"].includes(tool) && pointer.reaction!=="rest")carton?.leave({x,y});
  pointer.furUV=pointer.lastShedUV=stroke.furUV;
 }

 function beginStroke(id, x, y, pressure, part) {
  const now = performance.now();
  const toy=playing && part==="toy";
  const pointer = {
   x, y, lx: x, ly: y, down: true, onFur: true, speed: 0, lastT: now, tilt: 0, pressure,
   toy, toyId:toy ? tool : null,
   onCatch:()=>touchHandler.current("toy"),
   onFrustrated:()=>touchHandler.current("frustrated"),
   onMiss:()=>{petAudio.play("miss");if(tool==="mouse")touchHandler.current("mouseMiss")},
   onResume:()=>touchHandler.current("hunt"),
   tail: part === "tail", startX: x, startY:y, tapUntil: now + 85,
   keyboard: id === "keyboard", part, currentPart: part, lastMoodAt: now, moodX:x, moodY:y, reaction: toy && ["yarn","mouse"].includes(tool) ? null : onTouchPart(toy?"hunt":part,true),
  };
  pointersRef.current.set(id, pointer);
  if (pointer.reaction !== "furious") contactRef.current = { ...pointer };
  syncHand();
  return pointer;
 }

 function onMove(event) {
  if(onFeed){moveMeal(event);return;}
  const pointer = pointersRef.current.get(event.pointerId);
  if (!pointer) return;
  const { x, y } = locate(event);
  const pressure = event.pointerType !== "mouse" && event.pressure > 0
   ? clamp(.72 + event.pressure * .55, .72, 1.25) : pointer.pressure;
  moveStroke(pointer, x, y, pointer.toy ? "toy" : partAt(x,y,pointer,pressure), pressure);
 }

 function moveStroke(pointer, x, y, hit, pressure) {
  const now = performance.now();
  const moved = Math.hypot(x - pointer.x, y - pointer.y);
  if(tool==="brush" && pointer.onFur && hit && pointer.reaction!=="furious"){
   loose.current?.shed(pointer,x,y);
  } else {
   pointer.combed=0;
   pointer.lastShedUV=hit ? pointer.furUV : null;
  }
  if (!pointer.onFur) {
   pointer.lx = x;
   pointer.ly = y;
  }
  if(pointer.toyId==="yarn"){
   pointer.roll=(pointer.roll||0)+(x-pointer.x)*14+(y-pointer.y)*5;
   handRef.current.style.setProperty("--roll",pointer.roll+"deg");
  }
  pointer.tilt = pointer.tilt * .55 + (y - pointer.y) * 2.8;
  pointer.x = x;
  pointer.y = y;
  pointer.speed = clamp(moved / Math.max(1, now - pointer.lastT) * 1.4, 0, 1.6);
  pointer.lastT = now;
  if (!pointer.keyboard && hit && hit !== "tail") pointer.tail = false;
  pointer.onFur = Boolean(hit);
  pointer.down = pointer.onFur || pointer.tail;
  pointer.pressure = pressure;
  const travel = Math.hypot(x-pointer.moodX,y-pointer.moodY);
  // Keyboard strokes already applied their single action in beginStroke.
  if (!pointer.keyboard && hit) {
   pointer.currentPart = hit;
  }
  if (!pointer.toy && shouldReactToMove(pointer, now, travel)) {
   pointer.part = pointer.currentPart;
   pointer.reaction = onTouchPart(pointer.part);
   pointer.lastMoodAt = now;
   pointer.moodX = x;
   pointer.moodY = y;
  }
  if (pointer.onFur && pointer.reaction !== "furious") {
   contactRef.current = { x, y, toy: pointer.toy, tail: pointer.tail, pressure: pointer.pressure, tapUntil: 0 };
  }
  syncHand();
  stopSoundWhenReleased();
 }

 function releaseStroke(event){
  const p=pointersRef.current.get(event.pointerId);
  if(!["yarn","mouse"].includes(p?.toyId))return endStroke(event.pointerId);
  if(touchHandler.current("hunt")==="rest")return endStroke(event.pointerId);
  const pointers=pointersRef.current;
  pointers.delete(event.pointerId);
  pointers.set("rolling",p);
  Object.assign(p,locate(event));
  p.paint=()=>{
   handRef.current.style.setProperty("--roll",p.roll+"deg");
   syncHand();
  };
  carton?.leave(p);
  if(p.toyId==="mouse"){
   p.finish=()=>{releaseTimer.current=setTimeout(()=>endStroke("rolling"),650)};
   releaseMouse(p,playBounds(wrapRef.current),performance.now());
   return;
  }
  rollBall(p,playBounds(wrapRef.current),performance.now());
  releaseTimer.current=setTimeout(()=>endStroke("rolling"),ballLifetime);
 }

 function endStroke(id) {
  if (!pointersRef.current.delete(id)) return;
  syncHand();
  stopSoundWhenReleased();
 }

 function stopKeyboardStroke() {
  cancelAnimationFrame(keyboardFrame.current);
  endStroke("keyboard");
 }

 function onKeyDown(event) {
  const tail = event.key.toLowerCase() === "t";
  if (!tail && event.code !== "Space") return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (previewing || event.repeat || !maskRef.current || pointersRef.current.size) return;

  const stroke = keyboardStroke(breed, tail);
  const pointer = beginStroke("keyboard", stroke.x, stroke.y, tail ? .8 : .85, stroke.part);
  const start = performance.now();
  const step = (now) => {
   const progress = clamp((now - start)/650,0,1);
   const ease = progress*progress*(3-2*progress);
   const x = stroke.x + ease * stroke.dx;
   const y = stroke.y + ease * stroke.dy;
   moveStroke(pointer,x,y,partAt(x,y,pointer,pointer.pressure),pointer.pressure);
   if (progress < 1) keyboardFrame.current = requestAnimationFrame(step);
   else endStroke("keyboard");
  };
  keyboardFrame.current = requestAnimationFrame(step);
 }

 return (
  <div data-feeding={!!onFeed} ref={wrapRef} className={breed.spine ? "photo-pet is-framed" : "photo-pet"} role="group" tabIndex={0}
   aria-label={`Vuốt ve mèo ${breed.name}`} aria-describedby="pet-guide pet-shortcuts"
   onKeyDown={onKeyDown} onBlur={stopKeyboardStroke} onPointerDown={onDown} onPointerMove={onMove}
   onPointerLeave={event=>{
    const food=pointersRef.current.get("meal");
    if(food && event.pointerType==="mouse"){
     food.down=false;
     food.hidden=true;
     syncHand();
    }
   }}
   onPointerUp={releaseStroke}
   onPointerCancel={event=>{
    const food=pointersRef.current.get("meal");
    if(food)food.down=false;
    endStroke(event.pointerId);
   }}
   onLostPointerCapture={(event) => endStroke(event.pointerId)}>
   <img src={plate} alt="" draggable={false} />
   <div className="coat-base" style={{visibility:gpuReady?"hidden":undefined}}>
    <img ref={photoRef} onLoad={()=>loose.current?.prepare()} src={breed.photo} alt={`Mèo ${breed.name} nhìn từ trên xuống`} draggable={false}
     style={breed.spine ? undefined : { maskImage: `url(${breed.mask})`, maskMode: "luminance", maskSize: "100% 100%", maskRepeat: "no-repeat" }} />
   </div>
   {carton && <div className="cat-carton" style={carton.style} data-stage={boxStage} aria-hidden="true"><i/><b/></div>}
   {trial ? <OrangeTrial qualityRef={qualityRef} breed={breed} pointers={pointersRef} contact={contactRef} visualMood={visualMood} fat={fatRef} pick={pick} setTrial={setTrial}/> :
    <canvas ref={canvasRef} aria-hidden="true" style={{ visibility: gpuReady ? "visible" : "hidden" }} />}
   {!trial && <canvas ref={pawsRef} width={960} height={510} aria-hidden="true"/>}
   <canvas ref={looseRef} width={960} height={510} className="loose-fur" aria-hidden="true"/>
   {mood.sleeping && <div className="sleep-cloud" style={carton?{left:carton.style.left,top:carton.style.top}:undefined} aria-hidden="true">
    {[0,1,2].map(i=><span key={i} style={{animationDelay:(i*.85)+"s"}}>Zzz</span>)}
   </div>}
   <span ref={hint} className="belly-hint" hidden>Vuốt bụng nè</span>
   <div ref={handRef} className="pet-hand" aria-hidden="true">
    {tool.food ? <span className="meal-cursor"><Meal food={tool.food}/></span> : tool === "laser" ? <span className="laser-dot" /> : playing ? <span className={"comb "+tool}>{toys[tool].icon}</span> : tool === "brush" ? <span className="comb">🪮</span> : <img src="/textures/hand.png" alt="" draggable={false} />}
   </div>
  </div>
 );
}
