export const BODY_PARTS = {
  nose: "Mũi",
  head: "Đỉnh đầu",
  cheeks: "Má",
  ears: "Tai",
  frontPaws: "Chân trước",
  back: "Lưng",
  belly: "Hông và bụng",
  hindPaws: "Chân sau",
  tail: "Đuôi",
};

const SULK_AT = 65;
const CALM_AT = 30;
const PARTS = Object.keys(BODY_PARTS);

export function createMood() {
  return {
    sleeping: false,
    strokes: 0,
    happiness: 50,
    hunger: 75,
    energy: 100,
    anger: 0,
    phase: "calm",
    reaction: null,
    part: null,
  };
}

const limit = (value) => Math.max(0, Math.min(100, value));

export function frustrate(mood){
  const anger=limit(mood.anger+18);
  const phase=anger===100?"furious":anger>=SULK_AT?"sulking":mood.phase;
  return {...mood,anger,phase,needsComfort:anger===100,happiness:limit(mood.happiness-3),reaction:anger===100?"furious":"grumpy"};
}

export function touchMood(mood, part, tool = "hand", bond = 0, cat = {}) {
  const rub=part==="bellyRub" && tool==="hand";
  if(rub)part="belly";
  const needsComfort=mood.needsComfort || mood.phase==="furious";
  if(needsComfort && (tool!=="hand" || !["head","cheeks","back"].includes(part)))return mood;
  if (!PARTS.includes(part) && part !== "toy") return mood;

  if (mood.sleeping) return { ...mood, sleeping: false, strokes: 0, reaction: "awake" };
  const favorite = part === "cheeks" || part === "head";
  const sulking = needsComfort || mood.phase === "sulking";
  const liked = rub || favorite || part === "back" || part === "toy";
  if (liked) {
    const bonus=cat.favorite===part || cat.favorite===tool ? 3 : 0;
    const relief = favorite ? (sulking ? 15 : 11) : 6;
    const anger = limit(mood.anger - relief - Math.floor(bond / 20));
    return {
      ...mood,
      strokes: part === "toy" ? 0 : (mood.strokes || 0) + 1,
      tool,
      happiness: limit(mood.happiness + bonus + (favorite ? 14 : tool === "brush" ? 12 : 7)),
      anger,
      needsComfort: Boolean(needsComfort && anger>CALM_AT),
      phase: sulking && anger > CALM_AT ? "sulking" : "calm",
      reaction: sulking ? "comfort" : "liked",
      part,
    };
  }

  // A particularly sensitive spot can take the cat from tense to furious in one touch.
  const anger = limit(mood.anger + (part === "tail" ? 52 : 19) + (cat.sensitivity||0) - Math.floor(bond / 20));
  const reachedMax = anger === 100 && mood.anger < 100;
  const phase = reachedMax ? "furious" : sulking || anger >= SULK_AT ? "sulking" : "calm";
  return {
    ...mood,
    strokes: 0,
    happiness: limit(mood.happiness - (reachedMax ? 25 : 10)),
    anger,
    phase,
    needsComfort: reachedMax,
    reaction: phase === "furious" ? "furious" : "grumpy",
    part,
  };
}


export function coolDown(mood) {
  if (!mood.anger || mood.needsComfort || mood.phase === "furious") return mood;
  const anger = limit(mood.anger - 5);
  return { ...mood, anger, phase: anger <= CALM_AT ? "calm" : mood.phase, reaction: null };
}

export function nap(mood) {
  if (mood.strokes < 8 || mood.anger || mood.sleeping || mood.happiness < 90) return mood;
  return { ...mood, sleeping: true, reaction: "sleep" };
}

export function feed(mood, food="pate") {
  if (mood.needsComfort || mood.phase === "furious") return mood;
  const anger = limit(mood.anger - 30);
  return { ...mood, hunger:limit((mood.hunger??75)-30),lastMeal:Date.now(), sleeping:false, strokes:0, reaction:"fed", tool:"food", part:null, food, anger,
    phase: anger <= CALM_AT ? "calm" : mood.phase, happiness:limit(mood.happiness+20) };
}

export function tickNeeds(mood,playing,now=Date.now()){
  const next=digest(mood,now);
  const energy=limit((next.energy??100)+(playing ? -4 : next.sleeping ? 6 : 3));
  const exhausted=playing && energy===0;
  const recovered=next.reaction==="rest" && energy>=25;
  const hungry=next.reaction==="full" && next.hunger>=10;
  if(energy===next.energy && !exhausted && !recovered && !hungry)return next;
  if(exhausted)return {...next,energy,part:null,reaction:"rest",strokes:0};
  return {...next,energy,reaction:recovered || hungry ? null : next.reaction};
}

export function digest(mood,now=Date.now()){
  if(!mood.lastMeal || mood.hunger>=100)return mood;
  const change=Math.floor((now-mood.lastMeal)/4000);
  return change>0 ? {...mood,hunger:limit(mood.hunger+change),lastMeal:mood.lastMeal+change*4000} : mood;
}

export function resumeMood(saved, now = Date.now()) {
  if (!saved || !Number.isFinite(saved.time) || !Number.isFinite(saved.anger) ||
      !Number.isFinite(saved.happiness)) return createMood();
  const needsComfort=saved.anger>=100 || (saved.needsComfort===true && saved.anger>CALM_AT);
  const seconds = Math.max(0, Math.floor((now-saved.time)/1000)-3);
  const anger = limit(saved.anger - (needsComfort?0:5*seconds));
  const sleeping = !anger && saved.sleeping === true;
  const energy=limit((saved.energy??100)+Math.max(0,Math.floor((now-saved.time)/1000))*3);
  const {hunger,lastMeal}=digest({hunger:limit(saved.hunger??75),lastMeal:saved.lastMeal},now);
  return { ...createMood(), energy,hunger,lastMeal, anger, needsComfort, happiness:limit(saved.happiness), sleeping,
    phase: anger===100?"furious":anger > CALM_AT && saved.phase !== "calm" ? "sulking" : "calm",
    reaction: anger===100?"furious":sleeping ? "sleep" : null };
}

export function buzz(device, reaction) {
  if (reaction !== "grumpy" && reaction !== "furious") return false;
  try { return device.vibrate?.(reaction === "furious" ? 45 : 18) || false; }
  catch { return false; }
}
