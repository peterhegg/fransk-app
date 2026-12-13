import { useEffect, useRef } from "react";
import { EXIT_TEXT } from "./instructions.js";
import { useExitDialogMounted } from "./chrome.js";

// Language-neutral "leave?" dialog. Focus starts on the safe choice; Escape stays.
export default function ExitConfirm({ title = EXIT_TEXT.title, body = EXIT_TEXT.body, stayLabel = EXIT_TEXT.stay, leaveLabel = EXIT_TEXT.leave, icon = null, onStay, onLeave }) {
  useExitDialogMounted();
  const stayRef = useRef(null);
  useEffect(() => {
    stayRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") onStay(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onStay]);
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="ex-exit-title" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-feature)", padding: "28px 24px", maxWidth: 340, width: "100%", textAlign: "center", boxShadow: "var(--shadow-md)", fontFamily: "var(--font-body)" }}>
        {icon && <div style={{ fontSize: 28, marginBottom: 10 }} aria-hidden="true">{icon}</div>}
        <div id="ex-exit-title" style={{ fontSize: "var(--ex-instruction-size)", fontWeight: 600, color: "var(--text)", lineHeight: 1.4 }}>{title}</div>
        {body && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 8, lineHeight: 1.5 }}>{body}</div>}
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 22 }}>
          <button ref={stayRef} onClick={onStay} className="ex-btn press"
            style={{ flex: 1, minHeight: "var(--ex-touch)", background: "var(--cream)", color: "var(--on-accent)", border: "none", borderRadius: "var(--radius-control)", fontFamily: "var(--font-body)", fontWeight: 700, fontSize: "var(--ex-body-size)", cursor: "pointer" }}>
            {stayLabel}
          </button>
          <button onClick={onLeave} className="ex-btn press"
            style={{ flex: 1, minHeight: "var(--ex-touch)", background: "none", color: "var(--text)", border: "1.5px solid var(--border)", borderRadius: "var(--radius-control)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", cursor: "pointer" }}>
            {leaveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
