
export const awards = [
  ["first", "Sen tập sự", "Vuốt đúng chỗ lần đầu", (_,m) => m.part !== "toy" && ["liked","comfort"].includes(m.reaction)],
  ["gold","Bàn tay vàng","Vuốt đến 100% hạnh phúc", (b,m)=>m.part !== "toy" && m.happiness === 100 && b.happiness < 100],
  ["calm","Chuyên gia dỗ mèo","Vuốt để mèo hết dỗi", (b,m)=>b.phase==="sulking" && m.phase==="calm" && m.reaction==="comfort" && m.part!=="toy"],
  ["fury","Kẻ thù của loài mèo","Làm mèo giận đến 100%", (_,m)=>m.phase==="furious"],
  ["all","Vuốt đủ 9 giống mèo","Vuốt đúng chỗ trên từng giống", (_,m,h)=>h.seen.length>=9],
];

export function unlock(history, before, after, id) {
  const seen = new Set(history.seen);
  if (after.part !== "toy" && ["liked","comfort"].includes(after.reaction)) seen.add(id);
  const next = {...history,seen:[...seen]};
  for(const [key,,,check] of awards) {
    if(check(before,after,next)) next[key] = true;
  }
  return next;
}
