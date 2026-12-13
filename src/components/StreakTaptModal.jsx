import { useEffect, useRef } from "react";
import { todayStr } from "../utils.jsx";

const SHOWN_KEY = "fransk-streak-tapt-shown";

export function wasStreakTaptShownToday() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SHOWN_KEY) || "null");
    return s?.date === todayStr();
  } catch { return false; }
}

export function markStreakTaptShown() {
  try {
    sessionStorage.setItem(SHOWN_KEY, JSON.stringify({ date: todayStr() }));
  } catch {}
}

export default function StreakTaptModal({ lostStreak, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    markStreakTaptShown();
    const t = setTimeout(() => ref.current?.classList.add("streak-tapt-in"), 50);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <style>{`
        .streak-tapt-wrap {
          position: fixed; inset: 0; z-index: 9000;
          background: rgba(10,4,2,0.97);
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          padding: 40px 28px;
          opacity: 0; transform: scale(1.04);
          transition: opacity 0.35s ease, transform 0.35s ease;
        }
        .streak-tapt-in { opacity: 1 !important; transform: scale(1) !important; }
      `}</style>
      <div ref={ref} className="streak-tapt-wrap">
        <div aria-hidden="true" style={{ fontSize: 80, marginBottom: 16, filter: "grayscale(0.3)" }}>💔</div>
        <div style={{ fontSize: 22, color: "#fff", fontFamily: "var(--font-body)", textAlign: "center", lineHeight: 1.5, maxWidth: 300 }}>
          Rekken på {lostStreak} {lostStreak === 1 ? "dag" : "dager"} er brutt. Start igjen i dag.
        </div>

        <button
          onClick={onClose}
          style={{
            marginTop: 48,
            padding: "18px 48px",
            background: "#b91c1c",
            color: "white",
            border: "none",
            borderRadius: 18,
            fontSize: 17,
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "var(--font-body)",
            boxShadow: "0 0 40px rgba(239,68,68,0.4)",
          }}
        >
          Start dag 1 igjen 🔥
        </button>
      </div>
    </>
  );
}
