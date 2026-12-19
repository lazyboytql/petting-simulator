import { useCallback, useEffect, useRef, useState } from "react";
import { load, save } from "@/systems/persistence/store";

export function usePlayStats(){
  const [stats,setStats]=useState(()=>({seconds:0,pets:0,meals:0,catches:0,fury:0,...load("stats",{})}));
  const latest=useRef(stats);
  useEffect(()=>{
    const previous=latest.current;
    latest.current=stats;
    if(stats.seconds===previous.seconds || stats.seconds%10===0)save("stats",stats);
  },[stats]);
  useEffect(()=>{
    const persist=()=>save("stats",latest.current);
    const timer=setInterval(()=>{
      if(!document.hidden && !document.querySelector(".game-menu[open]"))
        setStats(old=>({...old,seconds:old.seconds+1}));
    },1000);
    window.addEventListener("pagehide",persist);
    document.addEventListener("visibilitychange",persist);
    return ()=>{
      clearInterval(timer);
      window.removeEventListener("pagehide",persist);
      document.removeEventListener("visibilitychange",persist);
      persist();
    };
  },[]);
  const record=useCallback(key=>{
    setStats(old=>({...old,[key]:old[key]+1}));
  },[]);
  return [stats,record];
}

export function PlayStats({stats}){
  return <section className="play-stats">
    <strong>Thống kê từ khi bật tính năng</strong>
    <dl>
      <dt>Thời gian chơi</dt><dd>{Math.floor(stats.seconds/60)} phút {stats.seconds%60} giây</dd>
      <dt>Lượt vuốt và chải</dt><dd>{stats.pets}</dd>
      <dt>Bữa đã ăn</dt><dd>{stats.meals}</dd>
      <dt>Lần vồ trúng</dt><dd>{stats.catches}</dd>
      <dt>Lần giận hết cỡ</dt><dd>{stats.fury}</dd>
    </dl>
  </section>;
}
