"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { awards, unlock } from "@/systems/awards";
import Image from "next/image";
import PhotoPet from "./PhotoPet";
import { BREEDS } from "./breeds";
import { MoodDashboard, MoodReaction } from "./MoodDisplay";
import { petAudio } from "@/systems/audio/PetAudio";
import { load, save } from "@/systems/persistence/store";
import { buzz, resumeMood, feed, coolDown, nap, createMood, finishFury, FURY_DURATION_MS, touchMood, VIDEO_URL } from "@/systems/mood";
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
  const [history,setHistory] = useState(() => {
    const saved = load("awards",null);
    return Array.isArray(saved?.seen) ? saved : {seen:[]};
  });
  useEffect(()=>save("awards",history),[history]);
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
  const [tool, setTool] = useState("hand");
  const [vibrate,setVibrate] = useState(() => load("buzz",true) === true);
  const [night, setNight] = useState(() => load("night", false) === true);
  const [fat, setFat] = useState(() => Math.max(-1, Math.min(1, Number(load("fat", 0)) || 0)));
  const [mood, setMood] = useState(() => resumeMood(load("mood:"+breed.id,null)));
  const moodRef = useRef(mood);
  const pendingVideo = useRef(false);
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

  const purrTimer = useRef(null);
  useEffect(() => () => {clearTimeout(purrTimer.current); petAudio.stopPurr();}, []);
  const idleSince = useRef(Date.now());
  useEffect(() => { save("mood:"+breed.id,{ ...mood,time:Date.now() }); },[breed.id,mood]);
  const onContactEnd = useCallback(() => {
    if (idleSince.current === Infinity) idleSince.current = Date.now();
    clearTimeout(purrTimer.current);
    if (moodRef.current.happiness === 100 && !moodRef.current.sleeping) {
      purrTimer.current = setTimeout(() => petAudio.stopPurr(), 1800);
    } else petAudio.stopPurr();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const current = moodRef.current;
      if (Date.now() - idleSince.current < 4000) return;
      const next = nap(coolDown(current));
      if (next !== current) publishMood(next);
    }, 1000);
    return () => clearInterval(timer);
  }, [publishMood]);

  function openPendingVideo() {
    if (!pendingVideo.current) return;
    pendingVideo.current = false;
    window.open(VIDEO_URL, "_blank", "noopener,noreferrer");
  }

  const reactToTouch = useCallback((part) => {
    const current = moodRef.current;
    clearTimeout(purrTimer.current);
    idleSince.current = Infinity;
    const next = touchMood(current, part, tool, bond);
    if (next === current) return current.reaction;
    publishMood(next);

    setHistory(old => unlock(old,current,next,breed.id));
    if (vibrate) buzz(navigator,next.reaction);
    if (next.phase === "furious") {
      pendingVideo.current = true;
      // Touch screens may only grant user activation on pointerup.
      if (navigator.userActivation?.isActive !== false) openPendingVideo();
    }

    if (next.reaction === "liked" || next.reaction === "comfort") {
      setBonds(previous => ({...previous,[breed.id]: Math.min(100,(Number(previous[breed.id])||0)+1)}));
      petAudio.startPurr();
      if (current.part !== part || current.reaction !== next.reaction) {
        petAudio.play("cat", part, next.reaction === "comfort" ? "purr" : "trill");
      }
    } else {
      petAudio.stopPurr();
      if (next.reaction === "furious") petAudio.growl();
      else if (next.reaction === "grumpy") petAudio.play("cat", part, "protest");
    }
    return next.reaction;
  }, [publishMood, tool, breed.id, bond, vibrate]);

  useEffect(() => {
    if (mood.phase !== "furious") return;
    const timer = window.setTimeout(() => {
      if (moodRef.current.phase !== "furious") return;
      publishMood(finishFury(moodRef.current));
    }, FURY_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [mood.phase, publishMood]);

  function giveFood() {
    onContactEnd();
    idleSince.current = Date.now();
    publishMood(feed(moodRef.current));
    if(moodRef.current.happiness === 100) { petAudio.startPurr(); onContactEnd(); }
    petAudio.play("cat", "nose", "chirp");
  }

  function resetMood() {
    pendingVideo.current = false;
    onContactEnd();
    publishMood(createMood());
    clearTimeout(purrTimer.current);
    petAudio.stopPurr();
    setPlaythrough((previous) => previous + 1);
  }

  function chooseBreed(item) {
    if (item.id === breed.id) return;
    resetMood();
    idleSince.current = Date.now();
    publishMood(resumeMood(load("mood:"+item.id,null)));
    setBreed(item);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await appRef.current?.requestFullscreen?.();
    } catch {}
  }

  return (
    <main data-relax={relax} className={night ? "pet-room is-night" : "pet-room"} ref={appRef}
      style={{ "--scene-accent": scene.accent, "--scene-paper": scene.paper, "--scene-ground": scene.ground }}>
      {relax && <button className="exit-relax" onClick={() => {
        setRelax(false);
        if (document.fullscreenElement) toggleFullscreen();
      }}>Thoát thư giãn</button>}
      <div className="pet-workspace">
        <header className="pet-heading">
          <h1>Góc mèo<span aria-hidden="true">.</span></h1>
          <p>Thử vuốt nhẹ má hoặc đỉnh đầu mèo nhé.</p>
        </header>
        <MoodDashboard mood={mood} onReset={resetMood} />
        <section className="pet-stage" aria-label="Khung vuốt mèo" data-phase={mood.phase} data-sleeping={mood.sleeping}
          onPointerUp={openPendingVideo} onPointerCancel={() => { pendingVideo.current = false; }}>
          <div className="pet-frame" data-sofa={scene.plate.endsWith("lavender-pillow.webp")}>
            <PhotoPet tool={tool} key={breed.id+scene.plate} breed={model} fat={fat} mood={mood} resetVersion={playthrough}
              onTouchPart={reactToTouch} onContactEnd={onContactEnd} />
          </div>
          {mood.happiness === 100 && !mood.sleeping && <span className="pet-love" aria-label="Hạnh phúc tối đa">♥</span>}
          <MoodReaction mood={mood} />

          <div className="care-tools" aria-label="Chăm sóc">
            <button aria-pressed={tool==="hand"} onClick={()=>setTool("hand")}>✋ Vuốt</button>
            <button aria-pressed={tool==="brush"} onClick={()=>setTool("brush")}>🪮 Chải lông</button>
            <button aria-pressed={tool==="feather"} onClick={()=>setTool("feather")}>🪶 Cần câu</button>
            <button aria-pressed={tool==="laser"} onClick={()=>setTool("laser")}>🔴 Laser</button>
            <button disabled={mood.phase === "furious"} onClick={giveFood}>🥫 Pate</button>
          </div>
          <div className="stage-footer">
            <div className="pet-caption">
              <div className="scene-name">
                <h2>{nickname.trim() || breed.name}</h2>
                <p>{scene.name}</p>
                <p>♥ Thân thiết {bond}%</p>
              </div>

            </div>

            <div className="pet-actions">
              <button onClick={()=>{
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
                <button type="button" onClick={toggleFullscreen}>{fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}</button>
              )}
            </div>
          </div>
          {tool === "laser" && <p className="toy-hint">Kéo chấm đỏ trên nền để mèo đuổi theo.</p>}
          {tool === "feather" && <p className="toy-hint">Nhấn giữ rồi kéo lông vũ quanh mèo để dụ mèo vờn.</p>}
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
        <aside className="pet-panel">
          <section className="pet-breeds" aria-labelledby="breed-title">
            <h2 id="breed-title">Chọn mèo</h2>
            <div className="breed-list">
              {BREEDS.map((item) => (
                <button
                  type="button"
                  className="breed-option"
                  key={item.id}
                  aria-pressed={breed.id === item.id}
                  onClick={() => chooseBreed(item)}
                >
                  <span className="breed-swatch" style={{ backgroundColor: item.scene.ground }}><Image src={item.photo} alt="" width={168} height={89} /></span>
                  <span>{typeof names[item.id] === "string" && names[item.id].trim() || item.name}</span>
                </button>
              ))}
            </div>
          </section>

          <details className="pet-settings medals">
            <summary>Thành tựu · {awards.filter(([key])=>history[key]).length}/{awards.length}</summary>
            {awards.map(([key,title,hint])=><p key={key}>
              <strong>{history[key] ? "🏅" : "○"} {title}</strong><br/>{hint}
            </p>)}
          </details>
          <details className="pet-settings">
            <summary>Tùy chỉnh</summary>
            {typeof navigator.vibrate === "function" && <label>Rung khi giận
              <input type="checkbox" checked={vibrate} onChange={e=>{setVibrate(e.target.checked);save("buzz",e.target.checked)}}/>
            </label>}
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
          </details>
        </aside>
      </div>
    </main>
  );
}
