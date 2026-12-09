import { useEffect, useRef } from "react";
import { EXIT_PHRASES } from "../constants.js";
import { tutorName } from "../hooks/useTutorPrefs.js";

export default function ExitDialog({ phraseIdx, onStay, onExit }) {
  const stayRef = useRef(null);
  useEffect(() => {
    stayRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") onStay(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onStay]);
  return (
    <div role="alertdialog" aria-modal="true" aria-label="Avslutte øvelsen?" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: 20, padding: "32px 28px", maxWidth: 320, width: "100%", textAlign: "center", boxShadow: "var(--shadow-md)" }}>
        <div style={{ fontSize: 28, marginBottom: 12 }}>🗼</div>
        <div style={{ fontSize: 17, color: "var(--text)", lineHeight: 1.5, marginBottom: 24, fontStyle: phraseIdx % 2 === 1 ? "italic" : "normal" }}>
          {EXIT_PHRASES[phraseIdx].replace("Pierre", tutorName())}
        </div>
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          <button ref={stayRef} onClick={onStay} className="btn-shine"
            style={{ background: "var(--cream)", border: "none", borderRadius: 14, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: 15, padding: "12px 24px", cursor: "pointer" }}>
            Bli værende
          </button>
          <button onClick={onExit}
            style={{ background: "none", border: "1px solid var(--color-error)", borderRadius: 14, color: "var(--color-error)", fontFamily: "var(--font-body)", fontSize: 15, padding: "12px 24px", cursor: "pointer" }}>
            Avslutt
          </button>
        </div>
      </div>
    </div>
  );
}
