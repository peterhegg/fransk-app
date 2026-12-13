import { motion } from "framer-motion";
import { speak, stop, isSpeakingText } from "../tts.js";
import { langCode } from "../content.js";

export function ReplayButton({ text, label, disabled }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={() => (isSpeakingText(text) ? stop() : speak(text, { rate: 0.75 }))}
      style={{
        minWidth: 44, minHeight: 44, marginTop: 4, padding: 0, fontSize: 20,
        background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)",
        cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.4 : 1,
      }}
    >
      🔊
    </button>
  );
}

export default function ConversationBubble({ message, canReplay }) {
  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 32 }}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: isUser ? "flex-end" : "flex-start",
      }}
    >
      <div style={{
        maxWidth: "82%",
        padding: "10px 14px",
        borderRadius: isUser ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
        background: isUser ? "rgba(230,211,168,0.1)" : "var(--surface)",
        border: "1px solid var(--border)",
        boxShadow: isUser ? "none" : "var(--shadow-sm)",
        fontSize: "1.0625rem",
        lineHeight: 1.6,
        color: "var(--text)",
        fontFamily: "var(--font-body)",
      }} lang={langCode}>
        {message.content}
      </div>
      <ReplayButton text={message.content} label={isUser ? "Hør det du sa" : "Hør svaret igjen"} disabled={!canReplay} />
    </motion.div>
  );
}
