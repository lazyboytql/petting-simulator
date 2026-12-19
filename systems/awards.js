
import { foods } from "./food.js";

export const awards = [
  ["first", "Sen tập sự", "Vuốt đúng chỗ lần đầu", (_,m) => m.part !== "toy" && ["liked","comfort"].includes(m.reaction)],
  ["gold","Bàn tay vàng","Vuốt đến 100% hạnh phúc", (b,m)=>m.reaction!=="fed" && m.part !== "toy" && m.happiness === 100 && b.happiness < 100],
  ["calm","Chuyên gia dỗ mèo","Vuốt để mèo hết dỗi", (b,m)=>b.phase==="sulking" && m.phase==="calm" && m.reaction==="comfort" && m.part!=="toy"],
  ["fury","Kẻ thù của loài mèo","Làm mèo giận đến 100%", (_,m)=>m.phase==="furious"],
  ["chef","Bếp trưởng của mèo","Cho mèo ăn đủ cả 3 món",(_,m,h)=>foods.every(f=>h.meals?.includes(f.id))],
  ["dinner","Bữa tối đông đủ","Cho cả 9 giống mèo ăn",(_,m,h)=>h.diners?.length>=9],
  ["hunter","Thợ săn lông vũ","Chụp trúng lông vũ 5 lần",(_,m,h)=>h.catches>=5],
  ["groomer","Tiệm lông mềm","Chải lông đúng chỗ cho 3 giống mèo",(_,m,h)=>h.groomed?.length>=3],
  ["playmate","Bạn chơi ăn ý","Chơi laser và bắt trúng lông vũ với cùng một bé",(_,m,h)=>h.laserCats?.some(id=>h.hunters?.includes(id))],
  ["all","Vuốt đủ 9 giống mèo","Vuốt đúng chỗ trên từng giống", (_,m,h)=>h.seen.length>=9],
];

export function progress(key,h){
  const counts={
    chef:[h.meals?.length,foods.length], dinner:[h.diners?.length,9],
    groomer:[h.groomed?.length,3], hunter:[h.catches,5], all:[h.seen.length,9],
    playmate:[Number(!!(h.laserCats?.length || h.hunters?.length)),2],
  };
  const [value,total]=counts[key]||[0,1];
  return (h[key] ? total : Math.min(total,value||0))+"/"+total;
}

export function unlock(history, before, after, id) {
  const seen = new Set(history.seen);
  if (after.part !== "toy" && ["liked","comfort"].includes(after.reaction)) seen.add(id);
  const next = {...history,seen:[...seen]};
  const record=(key,value)=>{next[key]=[...new Set([...(history[key]||[]),value])]};
  if(after.reaction==="fed"){
    record("meals",after.food);
    record("diners",id);
  }
  if(["liked","comfort"].includes(after.reaction)){
    if(after.tool==="brush")record("groomed",id);
    if(after.part==="toy" && after.tool==="laser")record("laserCats",id);
    if(after.part==="toy" && after.tool==="feather"){
      record("hunters",id);
      next.catches=(history.catches||0)+1;
    }
  }
  for(const [key,,,check] of awards) {
    if(check(before,after,next)) next[key] = true;
  }
  return next;
}
