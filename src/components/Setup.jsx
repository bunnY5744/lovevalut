import { useState } from "react";

const colors = {
  bg: "#0d0d14",
  card: "#1a1a2e",
  text: "#f0e6ff",
  textMuted: "#8b7aa8",
  accent: "#e84393",
  border: "#2a2040",
};

function Setup({ onSubmit }) {
  const [name, setName] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }
    onSubmit(trimmed);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: colors.bg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        color: colors.text,
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: "100%",
          maxWidth: "420px",
          background: "linear-gradient(160deg, #1a1a2e 0%, #141429 100%)",
          border: `1px solid ${colors.border}`,
          borderRadius: "24px",
          padding: "28px",
          textAlign: "center",
          boxShadow: "0 14px 40px rgba(0,0,0,0.35)",
        }}
      >
        <div style={{ fontSize: "42px", marginBottom: "10px" }}>🔐</div>
        <h1
          style={{
            margin: 0,
            fontFamily: "'Playfair Display', serif",
            fontSize: "34px",
            fontWeight: 700,
            letterSpacing: "0.5px",
          }}
        >
          LoveVault
        </h1>
        <p
          style={{
            margin: "6px 0 22px",
            color: colors.textMuted,
            fontSize: "14px",
            fontWeight: 500,
          }}
        >
          Private & Encrypted
        </p>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Enter your name"
          autoFocus
          style={{
            width: "100%",
            borderRadius: "14px",
            border: `1px solid ${colors.border}`,
            backgroundColor: "#13131f",
            color: colors.text,
            padding: "14px 16px",
            fontSize: "15px",
            outline: "none",
            marginBottom: "12px",
            boxSizing: "border-box",
          }}
        />
        <button
          type="submit"
          style={{
            width: "100%",
            border: "none",
            borderRadius: "14px",
            background: "linear-gradient(135deg, #e84393, #7c3aed)",
            color: "#fff",
            padding: "12px 16px",
            fontSize: "15px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Enter LoveVault
        </button>
      </form>
    </div>
  );
}

export default Setup;
