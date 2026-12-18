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

export const VIDEO_URL = "https://www.youtube.com/watch?v=Aq5WXmQQooo&autoplay=1";
export const FURY_DURATION_MS = 1050;
const SULK_AT = 65;
const CALM_AT = 30;
const PARTS = Object.keys(BODY_PARTS);

export function createMood() {
  return {
    sleeping: false,
    strokes: 0,
    happiness: 50,
    anger: 0,
    phase: "calm",
    reaction: null,
    part: null,
    showVideo: false,
  };
}

const limit = (value) => Math.max(0, Math.min(100, value));

export function touchMood(mood, part, tool = "hand", bond = 0) {
  if (mood.phase === "furious" || (!PARTS.includes(part) && part !== "toy")) return mood;

  if (mood.sleeping) return { ...mood, sleeping: false, strokes: 0, reaction: "awake" };
  const favorite = part === "cheeks" || part === "head";
  const sulking = mood.phase === "sulking";
  const liked = favorite || part === "back" || part === "toy";
  if (liked) {
    const relief = favorite ? (sulking ? 15 : 11) : 6;
    const anger = limit(mood.anger - relief - Math.floor(bond / 20));
    return {
      ...mood,
      strokes: part === "toy" ? 0 : (mood.strokes || 0) + 1,
      tool,
      happiness: limit(mood.happiness + (favorite ? 14 : tool === "brush" ? 12 : 7)),
      anger,
      phase: sulking && anger > CALM_AT ? "sulking" : "calm",
      reaction: sulking ? "comfort" : "liked",
      part,
    };
  }

  // A particularly sensitive spot can take the cat from tense to furious in one touch.
  const anger = limit(mood.anger + (part === "tail" ? 52 : 19) - Math.floor(bond / 20));
  // Staying at 100 after the video must not open another tab.
  const reachedMax = anger === 100 && mood.anger < 100;
  const phase = reachedMax ? "furious" : sulking || anger >= SULK_AT ? "sulking" : "calm";
  return {
    ...mood,
    strokes: 0,
    happiness: limit(mood.happiness - (reachedMax ? 25 : 10)),
    anger,
    phase,
    reaction: phase === "furious" ? "furious" : "grumpy",
    part,
    showVideo: phase === "furious" ? false : mood.showVideo,
  };
}

export function finishFury(mood) {
  return { ...mood, phase: "sulking", reaction: "grumpy", showVideo: true };
}

export function coolDown(mood) {
  if (!mood.anger || mood.phase === "furious") return mood;
  const anger = limit(mood.anger - 5);
  return { ...mood, anger, phase: anger <= CALM_AT ? "calm" : mood.phase, reaction: null };
}

export function nap(mood) {
  if (mood.strokes < 8 || mood.anger || mood.sleeping || mood.happiness < 90) return mood;
  return { ...mood, sleeping: true, reaction: "sleep" };
}

export function feed(mood) {
  if (mood.phase === "furious") return mood;
  const anger = limit(mood.anger - 30);
  return { ...mood, sleeping:false, strokes:0, reaction:"fed", anger,
    phase: anger <= CALM_AT ? "calm" : mood.phase, happiness:limit(mood.happiness+20) };
}

export function resumeMood(saved, now = Date.now()) {
  if (!saved || !Number.isFinite(saved.time) || !Number.isFinite(saved.anger) ||
      !Number.isFinite(saved.happiness)) return createMood();
  const seconds = Math.max(0, Math.floor((now-saved.time)/1000)-3);
  const anger = limit(saved.anger - 5*seconds);
  const sleeping = !anger && saved.sleeping === true;
  return { ...createMood(), anger, happiness:limit(saved.happiness), sleeping,
    phase: anger > CALM_AT && saved.phase !== "calm" ? "sulking" : "calm",
    reaction: sleeping ? "sleep" : null };
}

export function buzz(device, reaction) {
  if (reaction !== "grumpy" && reaction !== "furious") return false;
  try { return device.vibrate?.(reaction === "furious" ? 45 : 18) || false; }
  catch { return false; }
}
