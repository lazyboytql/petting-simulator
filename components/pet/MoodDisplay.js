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

  if (reaction === "fed") {
    emoji = "🥫";
    message = "Măm măm… ngon quá!";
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
  } else if (part === "toy" && reaction) {
    emoji = "😸"; message = "Bắt được rồi!";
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
