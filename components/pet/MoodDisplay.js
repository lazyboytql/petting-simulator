import { toys } from "./toys";
import { foods } from "@/systems/food";
import { BODY_PARTS, VIDEO_URL } from "@/systems/mood";

function MoodBar({ label, value, kind }) {
  return (
    <div className={`mood-meter ${kind}`}>
      <div className="mood-meter-label"><span>{label}</span><span aria-hidden="true">{value}%</span></div>
      <div className="mood-track" role="progressbar" aria-label={label}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
        <span style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function MoodDashboard({ mood, onReset }) {
  return (
    <section className="mood-dashboard" aria-label="Tâm trạng của mèo">
      <MoodBar label="Hạnh phúc" value={mood.happiness} kind="happiness" />
      <MoodBar label="Tức giận" value={mood.anger} kind="anger" />
      <MoodBar label="Đói" value={mood.hunger} kind="hunger" />
      <MoodBar label="Thể lực" value={mood.energy} kind="energy" />
      <button type="button" className="mood-reset" onClick={onReset}>Chơi lại</button>
      {mood.showVideo && (
        <a className="mood-video" href={VIDEO_URL} target="_blank" rel="noopener noreferrer">
          Mở video trên YouTube
        </a>
      )}
    </section>
  );
}

export function MoodReaction({ mood }) {
  const { phase, reaction, part } = mood;
  let emoji;
  let message;

  if (reaction === "rest") {
    emoji="😴";message="Mệt rồi… Đợi thể lực lên 25% nhé!";
  } else if (reaction === "full") {
    emoji="😽";message="No rồi, để lát nữa nhé!";
  } else if (reaction === "fed") {
    emoji = "😋";
    message = mood.food==="rice" ? "Thôi được, ăn cơm vậy…" : (foods.find(item=>item.id===mood.food)?.name || "Pate")+" ngon quá!";
  } else if (reaction === "sleep") {
    emoji = "💤";
    message = "Ngủ rồi… Chạm để đánh thức";
  } else if (reaction === "awake") {
    emoji = "😺";
    message = "Dậy rồi nè!";
  } else if (phase === "furious") {
    emoji = "🙀";
    message = "Mèo giận hết cỡ rồi!";
  } else if (!reaction) {
    return null;
  } else if (reaction === "hunting") {
    emoji = "🐾"; message = toys[mood.tool]?.hunt;
  } else if (part === "toy" && reaction) {
    emoji = "😸"; message = toys[mood.tool]?.caught;
  } else if (phase === "sulking" && reaction === "comfort") {
    emoji = "💗";
    message = `${BODY_PARTS[part]} · Đỡ giận rồi, vuốt thêm nhé!`;
  } else if (phase === "sulking") {
    emoji = "😾";
    message = `${BODY_PARTS[part]} nhạy cảm quá! Thử vuốt má nhé.`;
  } else if (reaction === "comfort" || reaction === "liked") {
    emoji = "😻";
    message = reaction === "comfort" ? "Hết giận rồi, rừ rừ!" :
      mood.tool === "brush" ? "Chải lông êm quá!" : part === "back" ? "Lưng · Vuốt nhẹ thế này thích lắm!" : `${BODY_PARTS[part]} · Thích quá!`;
  } else if (reaction === "grumpy") {
    emoji = "😾";
    message = `${BODY_PARTS[part]} · Hừm, chỗ này nhạy cảm!`;
  }

  return (
    <div className="mood-announcer" role="status" aria-atomic="true">
      {message && (
        <div className="mood-bubble" data-reaction={reaction}>
          <span aria-hidden="true">{emoji}</span>
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
