const EMOJIS = [
  "❤️",
  "😘",
  "🥰",
  "😍",
  "💕",
  "💖",
  "💗",
  "💓",
  "💞",
  "🌹",
  "😊",
  "😂",
  "🤗",
  "😇",
  "🙈",
  "🔥",
  "✨",
  "🌙",
  "💫",
  "🫶",
];

function EmojiPicker({ onPick }) {
  return (
    <div
      style={{
        margin: "0 14px 10px",
        backgroundColor: "#1a1a2e",
        border: "1px solid #2a2040",
        borderRadius: "14px",
        padding: "12px",
        display: "grid",
        gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
        gap: "8px",
      }}
    >
      {EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onPick(emoji)}
          style={{
            border: "none",
            borderRadius: "10px",
            backgroundColor: "#13131f",
            cursor: "pointer",
            fontSize: "22px",
            lineHeight: 1,
            padding: "8px 0",
          }}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export default EmojiPicker;
