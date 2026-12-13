import { useState } from "react";

// Fixed message above the bottom nav. It stays until the user closes it or the
// parent clears `message`; there is no timeout here.
export default function NoticeBar({ message, onClose }) {
  // Mounted per message, so the closed flag resets when the message is cleared.
  return message ? <Bar key={message} message={message} onClose={onClose} /> : null;
}

function Bar({ message, onClose }) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <div role="status" style={{ position: "fixed", left: 16, right: 16, bottom: "calc(88px + env(safe-area-inset-bottom, 0px))", display: "flex", alignItems: "center", gap: 8, background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: 12, padding: "6px 6px 6px 16px", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", lineHeight: 1.45, color: "var(--text)", zIndex: 50 }}>
      <span style={{ flex: 1 }}>{message}</span>
      <button type="button" aria-label="Lukk melding" onClick={() => { setClosed(true); onClose?.(); }}
        style={{ flexShrink: 0, width: 48, height: 48, background: "none", border: "none", color: "var(--text)", fontSize: 26, cursor: "pointer" }}>×</button>
    </div>
  );
}
