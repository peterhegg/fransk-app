import { useState } from "react";
import { todayStr } from "../../utils.jsx";
import { QUESTIONS } from "../../interview/questions.js";
import { REPAIR_PHRASES } from "../../interview/phrases.js";
import { INTERVIEW_VOCAB } from "../../interview/vocab.js";
import { loadPracticeProgress, practiceStats, loadPhraseProgress, phraseStats } from "../../interview/progress.js";
import { loadLog } from "../../pronunciation/log.js";
import { MASTERY_POINTS } from "../../constants.js";
import { interviewDate, daysUntil, countdownLabel, computeReadiness, pronunciationAverage, saveInterviewDate, INTERVIEW_DATE, INTERVIEW_DATE_KEY } from "../../habit/readiness.js";

// Reads existing stores only; nothing new is persisted.
export function loadReadiness(words) {
  const q = practiceStats(QUESTIONS, loadPracticeProgress());
  const p = phraseStats(REPAIR_PHRASES, loadPhraseProgress());
  const mastered = (words || []).filter(w => w.goal === "interview" && (w.points || 0) >= MASTERY_POINTS).length;
  return computeReadiness({
    questions: q.percent,
    vocab: INTERVIEW_VOCAB.length ? (mastered / INTERVIEW_VOCAB.length) * 100 : 0,
    pronunciation: pronunciationAverage(loadLog().attempts),
    phrases: p.total ? (p.known / p.total) * 100 : 0,
  });
}

// Compact: "173 dager til intervjuet · Beredskap 12 %" with a thin bar.
export default function InterviewCountdown({ words }) {
  const [date, setDate] = useState(interviewDate);
  const [editing, setEditing] = useState(false);
  // Confirmed once the user has saved a date of their own.
  let confirmed = false;
  try { confirmed = !!localStorage.getItem(INTERVIEW_DATE_KEY); } catch { /* storage blocked */ }
  const days = daysUntil(date, todayStr());
  const change = (v) => { saveInterviewDate(v); setDate(v || INTERVIEW_DATE); };
  const { percent, parts } = loadReadiness(words);
  const title = `Spørsmål ${Math.round(parts.questions)} %, ord ${Math.round(parts.vocab)} %, uttale ${Math.round(parts.pronunciation)} %, fraser ${Math.round(parts.phrases)} %`;
  return (
    <div style={{ padding: "0 var(--space-5) var(--space-3)" }}>
      <div title={title} className="home-card" style={{ padding: "var(--space-3) var(--space-4)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: "var(--font-size-md)", fontWeight: 700, color: "var(--text)" }}>{countdownLabel(days) || "Intervjuet"}</span>
          <span style={{ fontSize: "var(--font-size-base)", color: "var(--text-subtle)" }}>Beredskap {percent} %</span>
        </div>
        <div role="progressbar" aria-label="Intervjuberedskap" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="home-track" style={{ marginTop: 8 }}>
          <i style={{ width: `${percent}%` }} />
        </div>
        <div style={{ fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span>Dato: {date.split("-").reverse().join(".")}{confirmed ? "" : " (ikke bekreftet)"}</span>
          <button onClick={() => setEditing(e => !e)} className="home-btn" style={{ background: "none", border: "none", color: "var(--text-subtle)", textDecoration: "underline", fontSize: "var(--font-size-sm)", padding: "0 8px" }}>{editing ? "Ferdig" : "Endre"}</button>
          {editing && <input type="date" value={date} onChange={e => change(e.target.value)} aria-label="Intervjudato" style={{ minHeight: "var(--touch-min)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-md)" }} />}
        </div>
      </div>
    </div>
  );
}
