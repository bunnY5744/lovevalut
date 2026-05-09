import { useEffect, useMemo, useRef, useState } from "react";
import {
  onDisconnect,
  onValue,
  push,
  ref,
  serverTimestamp,
  set,
} from "firebase/database";
import EmojiPicker from "./EmojiPicker";
import VideoCall from "./VideoCall";
import { db } from "../firebase";
import { decrypt, encrypt } from "../utils/crypto";
import { decodeUserSegment, encodeUserSegment } from "../utils/firebasePath";

const roomId = (import.meta.env.VITE_ROOM_ID || "").trim();

function formatTime(timestamp) {
  if (!timestamp) {
    return "Sending...";
  }
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function Chat({ userName }) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [typingMap, setTypingMap] = useState({});
  const [presenceMap, setPresenceMap] = useState({});
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showVideoCall, setShowVideoCall] = useState(false);
  const [sendError, setSendError] = useState("");

  const inputRef = useRef(null);
  const messagesRef = useRef(null);

  const userSegment = useMemo(() => encodeUserSegment(userName), [userName]);

  const myMessagesRef = useMemo(() => ref(db, `rooms/${roomId}/messages`), [roomId]);
  const typingRef = useMemo(() => ref(db, `rooms/${roomId}/typing`), [roomId]);
  const myTypingRef = useMemo(
    () => ref(db, `rooms/${roomId}/typing/${userSegment}`),
    [roomId, userSegment]
  );
  const presenceRef = useMemo(() => ref(db, `rooms/${roomId}/presence`), [roomId]);
  const myPresenceRef = useMemo(
    () => ref(db, `rooms/${roomId}/presence/${userSegment}`),
    [roomId, userSegment]
  );

  const partnerPresenceKey = useMemo(() => {
    const keys = Object.keys({ ...presenceMap }).filter((k) => k !== userSegment);
    return keys[0] || "";
  }, [presenceMap, userSegment]);

  const partnerKeys = useMemo(() => {
    return [
      ...new Set([
        ...Object.keys({ ...typingMap }),
        ...Object.keys({ ...presenceMap }),
      ]),
    ].filter((k) => k !== userSegment);
  }, [typingMap, presenceMap, userSegment]);

  const partnerEncoded = partnerPresenceKey || partnerKeys[0] || "";
  const partnerName = partnerEncoded ? decodeUserSegment(partnerEncoded) : "Your Partner";
  const isPartnerOnline = Boolean(partnerEncoded && presenceMap[partnerEncoded]);
  const isPartnerTyping = Boolean(partnerEncoded && typingMap[partnerEncoded]);

  useEffect(() => {
    const unsubMessages = onValue(myMessagesRef, (snapshot) => {
      const incoming = [];
      snapshot.forEach((child) => {
        const value = child.val();
        incoming.push({
          id: child.key,
          text: decrypt(value.text),
          from: value.from,
          timestamp: value.timestamp,
        });
      });
      incoming.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      setMessages(incoming);
    });

    const unsubTyping = onValue(typingRef, (snapshot) => {
      setTypingMap(snapshot.val() || {});
    });

    const unsubPresence = onValue(presenceRef, (snapshot) => {
      setPresenceMap(snapshot.val() || {});
    });

    set(myPresenceRef, true);
    onDisconnect(myPresenceRef).set(false);

    return () => {
      unsubMessages();
      unsubTyping();
      unsubPresence();
      set(myPresenceRef, false);
      set(myTypingRef, false);
    };
  }, [myMessagesRef, myPresenceRef, myTypingRef, presenceRef, typingRef]);

  useEffect(() => {
    const el = messagesRef.current;
    if (!el) {
      return;
    }
    el.scrollTop = el.scrollHeight;
  }, [messages, isPartnerTyping]);

  const handleChange = async (event) => {
    const value = event.target.value;
    setMessage(value);
    try {
      await set(myTypingRef, value.trim().length > 0);
    } catch (error) {
      console.warn("typing update failed", error);
    }
  };

  const handleSend = async () => {
    setSendError("");
    const plainText = message.trim();
    if (!plainText) {
      return;
    }
    if (!roomId) {
      setSendError("Room id missing: set VITE_ROOM_ID in .env and restart npm run dev.");
      return;
    }
    try {
      await push(myMessagesRef, {
        text: encrypt(plainText),
        from: userName,
        timestamp: serverTimestamp(),
      });
    } catch (error) {
      const msg = String(error?.message || error);
      const hint = /PERMISSION_DENIED|permission/i.test(msg + (error?.code || ""))
        ? " Check Firebase Realtime Database rules: rooms path must allow read and write."
        : "";
      setSendError(`${msg}${hint}`);
      console.error(error);
      return;
    }
    setMessage("");
    setShowEmojiPicker(false);
    try {
      await set(myTypingRef, false);
    } catch (error) {
      console.warn("typing clear failed", error);
    }
    inputRef.current?.focus();
  };

  const handleEnter = async (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      await handleSend();
    }
  };

  return (
    <div style={styles.app}>
      <style>{animations}</style>
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.avatar}>💗</div>
          <div>
            <div style={styles.partnerName}>{partnerName}</div>
            <div style={styles.presence}>
              <span
                style={{
                  ...styles.presenceDot,
                  backgroundColor: isPartnerOnline ? "#22c55e" : "#8b7aa8",
                }}
              />
              {isPartnerOnline ? "Online" : "Last seen recently"}
            </div>
          </div>
        </div>
        <div style={styles.headerActions}>
          <button type="button" style={styles.iconBtn} onClick={() => setShowVideoCall(true)}>
            📹
          </button>
          <button type="button" style={styles.iconBtn}>
            📞
          </button>
        </div>
      </div>

      <div style={styles.banner}>Messages are AES-256 end-to-end encrypted</div>

      {!roomId ? (
        <div style={styles.errorBanner}>
          Missing <code>VITE_ROOM_ID</code> — add it to <code>.env</code> and restart <code>npm run dev</code>.
        </div>
      ) : null}

      {sendError ? (
        <div style={styles.errorBanner}>
          Could not send: {sendError}
        </div>
      ) : null}

      <div ref={messagesRef} style={styles.messagesWrap}>
        {messages.map((item) => {
          const mine = item.from === userName;
          return (
            <div
              key={item.id}
              style={{
                ...styles.messageRow,
                justifyContent: mine ? "flex-end" : "flex-start",
              }}
            >
              <div style={{ maxWidth: "82%" }}>
                {!mine ? <div style={styles.senderName}>{item.from}</div> : null}
                <div style={{ ...styles.bubble, ...(mine ? styles.myBubble : styles.partnerBubble) }}>
                  <div style={styles.messageText}>{item.text}</div>
                  <div style={styles.messageMeta}>
                    <span style={styles.lock}>🔒</span>
                    <span>{formatTime(item.timestamp)}</span>
                    {mine ? <span>✓✓</span> : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {isPartnerTyping ? (
          <div style={styles.typingWrap}>
            <span style={{ marginRight: "8px" }}>{partnerName} is typing...</span>
            <span style={{ ...styles.typingDot, animationDelay: "0s" }} />
            <span style={{ ...styles.typingDot, animationDelay: "0.2s" }} />
            <span style={{ ...styles.typingDot, animationDelay: "0.4s" }} />
          </div>
        ) : null}
      </div>

      {showEmojiPicker ? (
        <EmojiPicker
          onPick={(emoji) => {
            setMessage((prev) => `${prev}${emoji}`);
            inputRef.current?.focus();
          }}
        />
      ) : null}

      <div style={styles.inputBar}>
        <button type="button" style={styles.iconBtn} onClick={() => setShowEmojiPicker((prev) => !prev)}>
          😀
        </button>
        <button type="button" style={styles.iconBtn}>
          📎
        </button>
        <input
          ref={inputRef}
          value={message}
          onChange={handleChange}
          onKeyDown={handleEnter}
          placeholder="Type your encrypted message..."
          style={styles.input}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!roomId}
          style={{
            ...styles.sendBtn,
            opacity: roomId ? 1 : 0.45,
            cursor: roomId ? "pointer" : "not-allowed",
          }}
        >
          ➤
        </button>
      </div>

      <div style={styles.bottomBar}>
        <span style={styles.heart}>❤️</span>
        <span>Private room: {roomId}</span>
      </div>

      <VideoCall
        open={showVideoCall}
        userName={userName}
        roomId={roomId}
        onClose={() => setShowVideoCall(false)}
      />
    </div>
  );
}

const styles = {
  app: {
    maxWidth: "480px",
    margin: "0 auto",
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    backgroundColor: "#13131f",
    color: "#f0e6ff",
    borderLeft: "1px solid #2a2040",
    borderRight: "1px solid #2a2040",
  },
  header: {
    position: "sticky",
    top: 0,
    zIndex: 4,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px",
    backgroundColor: "#13131f",
    borderBottom: "1px solid #2a2040",
  },
  headerLeft: { display: "flex", alignItems: "center", gap: "10px" },
  avatar: {
    width: "42px",
    height: "42px",
    borderRadius: "50%",
    background: "linear-gradient(135deg, #e84393, #7c3aed)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    animation: "glow 2.2s infinite",
  },
  partnerName: { fontSize: "15px", fontWeight: 600 },
  presence: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#8b7aa8" },
  presenceDot: { width: "8px", height: "8px", borderRadius: "50%" },
  headerActions: { display: "flex", gap: "8px" },
  iconBtn: {
    width: "34px",
    height: "34px",
    borderRadius: "10px",
    border: "1px solid #2a2040",
    backgroundColor: "#1a1a2e",
    color: "#f0e6ff",
    cursor: "pointer",
    display: "grid",
    placeItems: "center",
  },
  banner: {
    fontSize: "12px",
    color: "#22c55e",
    borderBottom: "1px solid #2a2040",
    padding: "8px 14px",
    backgroundColor: "rgba(34,197,94,0.08)",
  },
  errorBanner: {
    fontSize: "12px",
    color: "#fecaca",
    borderBottom: "1px solid rgba(239,68,68,0.5)",
    padding: "8px 14px",
    backgroundColor: "rgba(239,68,68,0.12)",
    lineHeight: 1.4,
  },
  messagesWrap: {
    flex: 1,
    overflowY: "auto",
    padding: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  messageRow: { display: "flex", width: "100%" },
  senderName: { color: "#8b7aa8", fontSize: "11px", margin: "2px 8px" },
  bubble: {
    animation: "slideUp 0.25s ease",
    padding: "10px 12px 8px",
  },
  myBubble: {
    background: "linear-gradient(135deg, #e84393, #7c3aed)",
    borderRadius: "20px 20px 4px 20px",
    boxShadow: "0 4px 15px rgba(232,67,147,0.25)",
  },
  partnerBubble: {
    backgroundColor: "#1a1a2e",
    border: "1px solid #2a2040",
    borderRadius: "20px 20px 20px 4px",
  },
  messageText: {
    marginBottom: "6px",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    fontSize: "14px",
    lineHeight: 1.4,
  },
  messageMeta: {
    display: "flex",
    gap: "6px",
    justifyContent: "flex-end",
    alignItems: "center",
    color: "rgba(240,230,255,0.8)",
    fontSize: "11px",
  },
  lock: { color: "#22c55e" },
  typingWrap: {
    marginTop: "6px",
    alignSelf: "flex-start",
    color: "#8b7aa8",
    fontSize: "12px",
    display: "flex",
    alignItems: "center",
    gap: "4px",
  },
  typingDot: {
    width: "6px",
    height: "6px",
    borderRadius: "999px",
    backgroundColor: "#a78bfa",
    display: "inline-block",
    animation: "typingDot 1s infinite ease-in-out",
  },
  inputBar: {
    position: "sticky",
    bottom: 0,
    backgroundColor: "#13131f",
    borderTop: "1px solid #2a2040",
    padding: "10px 14px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  input: {
    flex: 1,
    border: "1px solid #2a2040",
    backgroundColor: "#0d0d14",
    color: "#f0e6ff",
    borderRadius: "999px",
    padding: "10px 14px",
    fontSize: "14px",
    outline: "none",
  },
  sendBtn: {
    width: "36px",
    height: "36px",
    borderRadius: "50%",
    border: "none",
    background: "linear-gradient(135deg, #e84393, #7c3aed)",
    color: "#fff",
    cursor: "pointer",
  },
  bottomBar: {
    borderTop: "1px solid #2a2040",
    backgroundColor: "#0f0f1a",
    color: "#8b7aa8",
    fontSize: "12px",
    padding: "7px 14px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  heart: { display: "inline-block", animation: "heartbeat 1.2s infinite ease-in-out" },
};

const animations = `
@keyframes slideUp {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes typingDot {
  0%, 80%, 100% { transform: scale(0.6); }
  40% { transform: scale(1.0); }
}
@keyframes glow {
  0%, 100% { box-shadow: 0 0 20px rgba(232,67,147,0.2); }
  50% { box-shadow: 0 0 40px rgba(232,67,147,0.5); }
}
@keyframes heartbeat {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.2); }
}
`;

export default Chat;
