import { useState } from "react";
import { todayStr } from "../../utils.jsx";
import { MASTERY_POINTS } from "../../constants.js";
import { VOCAB_GOALS } from "../../content.js";
import { loadTourLog } from "../../tour/progress.js";
import { goalDate, saveGoalDate, daysUntil, countdownLabel, computeReadiness, listeningScore, GOAL_DATE } from "../../habit/readiness.js";

const TDF_GOAL_ID = "tdf";

// Reads existing stores only; nothing new is persisted. Formula: see habit/readiness.js.
export function loadReadiness(words) {
  const target = VOCAB_GOALS.find(g => g.id === TDF_GOAL_ID)?.target || 200;
  const mastered = (words || []).filter(w => w.goal === TDF_GOAL_ID && (w.points || 0) >= MASTERY_POINTS).length;
  return computeReadiness({
    listening: listeningScore(loadTourLog().answers),
    vocab: (mastered / target) * 100,
  });
}

// Compact: "204 dager til Tour de France · Beredskap 12 %" with a thin bar.
export default function TourCountdown({ words }) {
  const [date, setDate] = useState(goalDate);
  const [editing, setEditing] = useState(false);
  const days = daysUntil(date, todayStr());
  const change = (v) => { saveGoalDate(v); setDate(v || GOAL_DATE); };
  const { percent, parts } = loadReadiness(words);
  const title = `Lytting ${Math.round(parts.listening)} %, Tour de France-ord ${Math.round(parts.vocab)} %`;
  return (
    <div style={{ padding: "0 var(--space-5) var(--space-3)" }}>
      <div title={title} className="home-card" style={{ padding: "var(--space-3) var(--space-4)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: "var(--font-size-md)", fontWeight: 700, color: "var(--text)" }}>{countdownLabel(days) || "Tour de France"}</span>
          <span style={{ fontSize: "var(--font-size-base)", color: "var(--text-subtle)" }}>Beredskap {percent} %</span>
        </div>
        <div role="progressbar" aria-label="Beredskap for Tour de France" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="home-track" style={{ marginTop: 8 }}>
          <i style={{ width: `${percent}%` }} />
        </div>
        <div style={{ fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span>Start: {date.split("-").reverse().join(".")}</span>
          <button onClick={() => setEditing(e => !e)} className="home-btn" style={{ background: "none", border: "none", color: "var(--text-subtle)", textDecoration: "underline", fontSize: "var(--font-size-sm)", padding: "0 8px" }}>{editing ? "Ferdig" : "Endre"}</button>
          {editing && <input type="date" value={date} onChange={e => change(e.target.value)} aria-label="Startdato for Tour de France" style={{ minHeight: "var(--touch-min)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-md)" }} />}
        </div>
        <div style={{ fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", lineHeight: 1.5 }}>
          <span style={{ whiteSpace: "nowrap" }}>Lytting {Math.round(parts.listening)} %</span> · <span style={{ whiteSpace: "nowrap" }}>Tour de France-ord {Math.round(parts.vocab)} %</span>
        </div>
      </div>
    </div>
  );
}
