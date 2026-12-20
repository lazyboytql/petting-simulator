"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlayStats, usePlayStats } from "./PlayStats";
import { toys } from "./toys";
import Meal from "./Meal";
import { foods, drawFood } from "@/systems/food";
import { awards, progress, unlock } from "@/systems/awards";
import Image from "next/image";
import PhotoPet from "./PhotoPet";
import { BREEDS } from "./breeds";
import { MoodDashboard, MoodReaction } from "./MoodDisplay";
import { catCall,petAudio } from "@/systems/audio/PetAudio";
import { load, save } from "@/systems/persistence/store";
import { buzz, frustrate, tickNeeds, resumeMood, feed, coolDown, nap, createMood, touchMood } from "@/systems/mood";
import "@/styles/app.css";

function initialBreed() {
  const legacy = load("real-cat-breed", "orange");
  try {
    const id = localStorage.getItem("petting:breedId") || legacy;
    return BREEDS.find((breed) => breed.id === id) || BREEDS[0];
  } catch {
    return BREEDS[0];
  }
}

export default function PettingApp() {
  const [breed, setBreed] = useState(initialBreed);
  const [stats,record]=usePlayStats();
  const [history,setHistory] = useState(() => {
    const saved = load("awards",null);
    return Array.isArray(saved?.seen) ? saved : {seen:[]};
  });
  const previousAwards=useRef(history);
  const [notification,notify]=useState("");
  useEffect(()=>{
    save("awards",history);
    const earned=awards.filter(([key])=>history[key] && !previousAwards.current[key]);
    previousAwards.current=history;
    if(earned.length)notify(earned.map(([,name])=>name).join(" · "));
  },[history]);
  useEffect(()=>{
    if(!notification)return;
    const timer=setTimeout(()=>notify(""),3000);
    return ()=>clearTimeout(timer);
  },[notification]);
  const [bonds,setBonds] = useState(() => load("bonds", {}) || {});
  const bond = Math.min(100,Math.max(0,Number(bonds[breed.id]) || 0));
  useEffect(() => save("bonds",bonds),[bonds]);
  const [names,setNames] = useState(() => load("names", {}) || {});
  const nickname = typeof names[breed.id] === "string" ? names[breed.id] : "";
  useEffect(() => save("names",names),[names]);
  const [muted, setMuted] = useState(() => load("muted", false) === true);
  const [volume, setVolume] = useState(() => {
    const saved = load("volume", .8);
    return typeof saved === "number" ? Math.max(0, Math.min(1, saved)) : .8;
  });
  const [carton,setCarton]=useState(null);
  const [boxStage,setBoxStage]=useState("");
  function placeCarton(box){
    if(moodRef.current.needsComfort)return;
    petAudio.play("box");
    setCarton(box);
    setBoxStage("turning");
    setTool("hand");
    publishMood({...moodRef.current,sleeping:false,strokes:0,reaction:null,part:null});
  }
  function boxChanged(stage){
    if(stage==="inside"){petAudio.play("inside");petAudio.purrFor(2100)}
    setBoxStage(stage);
    if(stage==="gone")setCarton(null);
  }
  const [tool, setTool] = useState("hand");
  const [hesitating,setHesitating]=useState(false);
  const meal=tool.food || foods.find(item=>item.id===tool);
  const [vibrate,setVibrate] = useState(() => load("buzz",true) === true);
  const [quality,setQuality]=useState(()=>load("quality","auto"));
  const [night, setNight] = useState(() => load("night", false) === true);
  const [fat, setFat] = useState(() => Math.max(-1, Math.min(1, Number(load("fat", 0)) || 0)));
  const [mood, setMood] = useState(() => resumeMood(load("mood:"+breed.id,null)));
  const moodRef = useRef(mood);
  const [playthrough, setPlaythrough] = useState(0);
  const [relax,setRelax] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const appRef = useRef(null);
  const [background,setBackground] = useState(()=>load("background",""));
  const scene = BREEDS.find(item=>item.id===background)?.scene || breed.scene;
  const model = useMemo(()=>({...breed,scene}),[breed,scene]);

  useEffect(() => {
    try { localStorage.setItem("petting:breedId", breed.id); } catch {}
  }, [breed]);
  useEffect(() => {
    petAudio.setMuted(muted);
    petAudio.preload();
    petAudio.setVolume(volume);
    save("muted", muted);
    save("volume", volume);
  }, [muted, volume]);
  useEffect(() => { save("night", night); }, [night]);
  useEffect(() => { save("fat", fat); }, [fat]);
  useEffect(() => {
    const onChange = () => {
      setFullscreen(document.fullscreenElement === appRef.current);
      if (!document.fullscreenElement) setRelax(false);
    };
    const escape = e => { if (e.key === "Escape") setRelax(false); };
    document.addEventListener("keydown",escape);
    document.addEventListener("fullscreenchange", onChange);
    return () => {document.removeEventListener("fullscreenchange", onChange);document.removeEventListener("keydown",escape);};
  }, []);

  const publishMood = useCallback((next) => {
    moodRef.current = next;
    setMood(next);
  }, []);

  const lastInvite=useRef(Date.now());
  useEffect(()=>{
    const silence=()=>{if(document.hidden)petAudio.stop()};
    document.addEventListener("visibilitychange",silence);
    return ()=>{document.removeEventListener("visibilitychange",silence);petAudio.stop()};
  },[]);
  useEffect(()=>{
    if(hesitating)petAudio.play("refuse");
  },[hesitating]);
  const idleSince = useRef(Date.now());
  useEffect(() => { save("mood:"+breed.id,{ ...mood,time:Date.now() }); },[breed.id,mood]);
  const onContactEnd = useCallback(() => {
    const current=moodRef.current;
    if(current.part==="toy" && current.reaction){
      publishMood({...current,reaction:null,part:null});
    }
    if (idleSince.current === Infinity) idleSince.current = Date.now();
    if(petAudio.purrNodes && !current.sleeping && ["liked","comfort","fed"].includes(current.reaction)){
      petAudio.purrFor(current.happiness===100?2300:900);
    }else petAudio.stopPurr();
  }, [publishMood]);

  useEffect(() => {
    const timer = setInterval(() => {
      if(moodRef.current.needsComfort)return;
      const playing=moodRef.current.part==="toy" && idleSince.current===Infinity;
      const current=tickNeeds(moodRef.current,playing);
      if(playing && !current.energy){
        petAudio.play("tired");
        setTool("hand");
        setPlaythrough(value=>value+1);
        idleSince.current=Date.now();
      }
      if(current!==moodRef.current)publishMood(current);
      if (Date.now() - idleSince.current < 4000) return;
      if(current.reaction==="rest" || current.reaction==="full"){
        if(current.anger)publishMood({...coolDown(current),reaction:current.reaction});
        return;
      }
      const next = nap(coolDown(current));
      const time=Date.now();
      if(!document.hidden && !menu.current?.open && !meal && !carton && !relax &&
         !next.sleeping && next.phase==="calm" && next.energy>=40 && !next.anger &&
         time-idleSince.current>=18000 && time-lastInvite.current>=45000 &&
         petAudio.ctx?.state==="running" && !petAudio.muted){
        lastInvite.current=time;
        petAudio.play("invite");
        petAudio.purrFor(3600);
      }
      if (next !== current) publishMood(next);
    }, 1000);
    return () => clearInterval(timer);
  }, [publishMood,meal,carton,relax]);


  const [score,setScore]=useState({hits:0,misses:0});
  const reactToTouch = useCallback((part,initial=false) => {
    const current = moodRef.current;
    idleSince.current = Infinity;
    if(part==="mouseMiss"){
      setScore(s=>({...s,misses:s.misses+1}));
      return;
    }
    if(part==="toy" && tool==="mouse")setScore(s=>({...s,hits:s.hits+1}));
    if(part==="hunt" && current.energy<25 && current.part!=="toy"){
      petAudio.play("tired");
      publishMood({...current,reaction:"rest",part:null});
      setTool("hand");
      return "rest";
    }
    if(part==="hunt"){
      petAudio.stopPurr();
      if(current.part!=="toy")petAudio.play(tool);
      publishMood({...current,tool,part:"toy",reaction:"hunting",sleeping:false,strokes:0});
      return "hunting";
    }
    const next = part==="frustrated" ? frustrate(current) : touchMood(current, part, tool, bond, breed);
    if (next === current) return current.reaction;
    publishMood(next);

    if(part==="toy" && ["liked","comfort"].includes(next.reaction))record("catches");
    if(initial && part!=="toy" && next.reaction!=="awake")record("pets");
    if(next.phase==="furious")record("fury");
    setHistory(old => unlock(old,current,next,breed.id));
    if (vibrate) buzz(navigator,next.reaction);
    if(next.phase==="furious"){
      setRelax(false);
      setTool("hand");
      setPlaythrough(value=>value+1);
    }

    if (next.reaction === "liked" || next.reaction === "comfort") {
      setBonds(previous => ({...previous,[breed.id]: Math.min(100,(Number(previous[breed.id])||0)+1)}));
      if(part!=="toy")petAudio.startPurr();
    }else petAudio.stopPurr();
    if(initial || part==="toy" || current.part!==part || current.reaction!==next.reaction ||
       current.happiness!==100 && next.happiness===100 || current.anger<65 && next.anger>=65){
      petAudio.play(catCall(part,next,current));
    }
    return next.reaction;
  }, [publishMood, tool, breed, bond, vibrate, record]);


  function carryFood(event) {
    if(moodRef.current.needsComfort)return;
    const {clientX,clientY,detail}=event;
    publishMood({...moodRef.current,sleeping:false,strokes:0,reaction:null});
    setHesitating(false);
    const waitMs=meal.id==="rice" ? (1+Math.floor(Math.random()*3))*1000 : 0;
    setTool({food:meal,clientX,clientY,keyboard:detail===0,waitMs});
  }

  function giveFood() {
    if(!meal || moodRef.current.hunger<10 || moodRef.current.needsComfort)return;
    onContactEnd();
    idleSince.current = Date.now();
    const before=moodRef.current;
    const after=feed(before,meal.id);
    record("meals");
    setTool("hand");
    publishMood(after);
    setHistory(old=>unlock(old,before,after,breed.id));
    if(moodRef.current.happiness === 100) { petAudio.startPurr(); onContactEnd(); }
    petAudio.eat(meal.id);
  }

  function resetMood() {
    setScore({hits:0,misses:0});
    if(meal)setTool("hand");
    onContactEnd();
    publishMood(createMood());
    petAudio.stop();
    setPlaythrough((previous) => previous + 1);
  }

  function chooseBreed(item) {
    if (item.id === breed.id || moodRef.current.needsComfort) return;
    resetMood();
    idleSince.current = Date.now();
    const saved=resumeMood(load("mood:"+item.id,null));
    if(saved.needsComfort)setTool("hand");
    publishMood(saved);
    setCarton(null);
    setBreed(item);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await appRef.current?.requestFullscreen?.();
    } catch {}
  }

  const menu=useRef(null);
  const [section,setSection]=useState("Tùy chỉnh");
  const [page,setPage]=useState(0);
  const perPage=3;
  const pages=Math.ceil(awards.length/perPage);
  function openMenu(name){
    if(tool.food)setTool(tool.food.id);
    setPlaythrough(value=>value+1);
    setSection(name);
    setPage(0);
    menu.current.showModal();
  }

  return (
    <main onPointerDownCapture={()=>petAudio.unlock()} onKeyDownCapture={()=>petAudio.unlock()} data-relax={relax} className={night ? "pet-room is-night" : "pet-room"} ref={appRef}
      style={{ "--scene-accent": scene.accent, "--scene-paper": scene.paper, "--scene-ground": scene.ground }}>
      {relax && <button className="exit-relax" onClick={() => {
        setRelax(false);
        if (document.fullscreenElement) toggleFullscreen();
      }}>Thoát thư giãn</button>}
      <div className="pet-workspace">
        <header className="pet-heading" inert={mood.needsComfort}>
          <h1>Góc mèo<span aria-hidden="true">.</span></h1>
          <button className="cat-picker" onClick={()=>openMenu("Chọn mèo")} aria-haspopup="dialog">
            <strong>{nickname.trim() || breed.name}</strong> ▾
          </button>
          <span className="bond">♥ {bond}%</span>
          <button className="hamburger" aria-label="Mở menu" aria-haspopup="dialog" onClick={()=>openMenu("Tùy chỉnh")}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 5h18M3 12h18M3 19h18"/></svg>
          </button>
        </header>
        <MoodDashboard mood={mood} />
        <section className="pet-stage" aria-label="Khung vuốt mèo" data-phase={mood.phase} data-sleeping={mood.sleeping}>
          <div className="play-area">
            {tool==="mouse" && <output style={{position:"absolute",bottom:8,left:"50%",transform:"translateX(-50%)",zIndex:6,pointerEvents:"none",background:"#321e16db",color:"white",padding:"5px 12px",borderRadius:18,fontSize:13,whiteSpace:"nowrap"}}>🐁 Thả chuột · Trúng {score.hits} · Hụt {score.misses}</output>}
          <div className="pet-frame" data-sofa={scene.plate.endsWith("lavender-pillow.webp")}>
            <PhotoPet carton={carton} boxStage={boxStage} placeCarton={placeCarton} boxChanged={boxChanged} quality={quality} onHesitate={setHesitating} previewing={!!meal && !tool.food} onFeed={tool.food ? giveFood : null} tool={tool} key={breed.id+scene.plate} breed={model} fat={fat} mood={mood} resetVersion={playthrough}
              onTouchPart={reactToTouch} onContactEnd={onContactEnd} />
            {meal && !tool.food && <button className="meal-card" onClick={carryFood}>
              <Meal food={meal}/><span aria-live="polite">{meal.name}</span><strong>Cho ăn</strong>
            </button>}
          </div>
          {notification && <div className="unlock-toast" role="status">🏅 {notification}</div>}
          {mood.happiness === 100 && !mood.sleeping && <span className="pet-love" aria-label="Hạnh phúc tối đa">♥</span>}
          {!meal && tool!=="box" && <MoodReaction mood={mood} />}
          {tool==="box" && <div className="mood-announcer"><span className="mood-bubble">Chạm để đặt thùng cho mèo nằm</span></div>}
          {tool.food && <div className="mood-announcer"><span className="mood-bubble" role="status">{hesitating ? "😾 Cơm á? Mình muốn pate cơ…" : "Di chuyển món ăn để dẫn mèo tới nhé!"}</span></div>}

          </div>
          <div inert={mood.needsComfort} className="care-tools" aria-label="Chăm sóc">
            <button aria-pressed={tool==="hand"} onClick={()=>setTool("hand")}><span aria-hidden="true">✋</span> Vuốt</button>
            <button aria-pressed={tool==="brush"} onClick={()=>setTool("brush")}><span aria-hidden="true">🪮</span> Chải lông</button>
            <button aria-pressed={tool==="feather"} onClick={()=>setTool("feather")}><span aria-hidden="true">🪶</span> Cần câu</button>
            <button aria-pressed={tool==="laser"} onClick={()=>setTool("laser")}><span aria-hidden="true">🔴</span> Laser</button>
            <button disabled={mood.phase === "furious"} aria-pressed={!!meal} onClick={()=>{
              if(moodRef.current.hunger<10){
                setTool("hand");
                petAudio.play("refuse");
                publishMood({...moodRef.current,part:null,reaction:"full"});
              }else setTool(drawFood().id);
            }}><span aria-hidden="true">🥫</span> Pate</button>
            <button aria-pressed={!!toys[tool] && !["laser","feather"].includes(tool)} onClick={()=>openMenu("Đồ chơi")}><span aria-hidden="true">🧸</span> Đồ chơi</button>
          </div>
        </section>
      </div>
      <dialog ref={menu} className="game-menu" aria-label="Menu trò chơi"
        onClick={event=>{if(event.target===menu.current)menu.current.close()}}>
        <div className="menu-body">
          <nav aria-label="Mục trong menu">
            {["Tùy chỉnh","Thành tựu","Thống kê","Hướng dẫn"].map(name=>
              <button key={name} aria-pressed={section===name} onClick={()=>setSection(name)}>{name}</button>)}
            <button aria-label="Đóng menu" onClick={()=>menu.current.close()}>×</button>
          </nav>
          {section==="Thống kê" && <PlayStats stats={stats}/>}
          {section==="Đồ chơi" && <section>
            <strong>Chọn đồ chơi</strong>
            <div className="toy-list">{Object.entries(toys).map(([id,item])=>
              <button key={id} aria-pressed={tool===id} onClick={()=>{setTool(id);menu.current.close()}}>{item.icon} {item.name}</button>)}</div>
            <p>Thả bóng len để chơi 5 giây. Chạm để đặt thùng. Dùng đồ chơi khác hoặc cho ăn để gọi mèo ra.</p>
          </section>}
          {section==="Chọn mèo" &&
          <section className="pet-breeds" aria-labelledby="breed-title">
            <h2 id="breed-title">{breed.personality} · Thích {breed.preference.toLowerCase()}</h2>
            <div className="breed-list">
              {BREEDS.map((item) => (
                <button
                  type="button"
                  className="breed-option"
                  key={item.id}
                  aria-pressed={breed.id === item.id}
                  onClick={()=>{chooseBreed(item);menu.current.close()}}
                >
                  <span className="breed-swatch" style={{ backgroundColor: item.scene.ground }}><Image src={item.photo} alt="" width={168} height={89} /></span>
                  <span>{typeof names[item.id] === "string" && names[item.id].trim() || item.name}</span>
                </button>
              ))}
            </div>
          </section>
          }
          {section==="Tùy chỉnh" && <section className="pet-settings">
            {typeof navigator.vibrate === "function" && <label>Rung khi giận
              <input type="checkbox" checked={vibrate} onChange={e=>{setVibrate(e.target.checked);save("buzz",e.target.checked)}}/>
            </label>}
            <label>Đồ họa
              <select aria-label="Đồ họa" className="care-control" value={quality} onChange={e=>{
                setQuality(e.target.value);
                save("quality",e.target.value);
              }}>
                <option value="auto">Tự động</option>
                <option value="low">Thấp</option>
                <option value="medium">Trung bình</option>
                <option value="high">Cao</option>
              </select>
            </label>
            <label>Bối cảnh
              <select className="care-control" value={background} onChange={e=>{
                setBackground(e.target.value);
                save("background",e.target.value);
              }}>
                <option value="">Theo mèo</option>
                {BREEDS.map(item=><option key={item.id} value={item.id}>{item.scene.name}</option>)}
              </select>
            </label>
            <label>Tên mèo
              <input className="care-control" value={nickname} placeholder={breed.name} maxLength={22}
                onChange={e=>setNames({...names,[breed.id]:e.target.value})}/>
            </label>
            <label>
              <span>Âm lượng</span>
              <input type="range" min="0" max="1" step=".05" value={volume}
                onChange={(event) => setVolume(Number(event.target.value))} />
            </label>
            <label>
              <span>Dáng mèo</span>
              <input type="range" min="-1" max="1" step=".05" value={fat}
                onChange={(event) => setFat(Number(event.target.value))} />
            </label>
            <div className="pet-actions">
              <button onClick={()=>{
                menu.current.close();
                setTool("hand");
                setRelax(true);
                if (!document.fullscreenElement) toggleFullscreen();
              }}>Thư giãn</button>
              <button type="button" aria-label="Tắt tiếng" aria-pressed={muted} onClick={() => setMuted(!muted)}>
                {muted ? "Bật tiếng" : "Tắt tiếng"}
              </button>
              <button type="button" aria-label="Chế độ tối" aria-pressed={night} onClick={() => setNight(!night)}>
                {night ? "Chế độ sáng" : "Chế độ tối"}
              </button>
              {typeof document !== "undefined" && document.fullscreenEnabled && (
                <button type="button" onClick={()=>{menu.current.close();toggleFullscreen();}}>{fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}</button>
              )}
            </div>
          </section>}
          {section==="Thành tựu" && <section className="medals" aria-live="polite">
            <strong>Đã mở khóa {awards.filter(([key])=>history[key]).length}/{awards.length}</strong>
            {awards.slice(page*perPage,(page+1)*perPage).map(([key,title,hint])=><p key={key}>
              <span className="count">{progress(key,history)}</span>
              <strong>{history[key] ? "🏅" : "○"} {title}</strong><br/>{hint}
            </p>)}
            <div className="pages">
              <button disabled={!page} onClick={()=>setPage(page-1)}>Trước</button>
              <span>{page+1} / {pages}</span>
              <button disabled={page===pages-1} onClick={()=>setPage(page+1)}>Tiếp</button>
            </div>
          </section>}
          <section hidden={section!=="Hướng dẫn"}>
            <strong>{breed.personality} · Thích {breed.preference.toLowerCase()} · ♥ {bond}%</strong>
          <p className="toy-hint">Chọn Pate, nhấn “Cho ăn” rồi di chuột hoặc kéo món ăn bằng ngón tay. Giữ món gần miệng để bé ăn.</p>
          <p className="toy-hint">Nhấn giữ rồi kéo chấm đỏ hoặc lông vũ để mèo đuổi theo và vồ.</p>

          <ul className="pet-guide" id="pet-guide" aria-label="Vùng vuốt mèo trong game">
            <li><strong>Rất thích</strong> Má, đỉnh đầu</li>
            <li><strong>Thích nhẹ</strong> Lưng</li>
            <li><strong>Nhạy cảm</strong> Mũi, tai, chân, hông và bụng</li>
            <li><strong>Dễ giận nhất</strong> Đuôi</li>
          </ul>
          <p className="pet-shortcuts" id="pet-shortcuts">
            Khi chọn khung mèo, nhấn <kbd>Space</kbd> để vuốt lưng hoặc <kbd>T</kbd> để chạm đuôi.
          </p>
          </section>
        </div>
      </dialog>
    </main>
  );
}
