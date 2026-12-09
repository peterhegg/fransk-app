import { todayStr } from "../../utils.jsx";
import { QUESTIONS } from "../../interview/questions.js";
import { REPAIR_PHRASES } from "../../interview/phrases.js";
import { INTERVIEW_VOCAB } from "../../interview/vocab.js";
import { loadPracticeProgress, practiceStats, loadPhraseProgress, phraseStats } from "../../interview/progress.js";
import { loadLog } from "../../pronunciation/log.js";
import { MASTERY_POINTS } from "../../constants.js";
import { interviewDate, daysUntil, countdownLabel, computeReadiness, pronunciationAverage } from "../../habit/readiness.js";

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
  const days = daysUntil(interviewDate(), todayStr());
  const { percent, parts } = loadReadiness(words);
  const title = `Spørsmål ${Math.round(parts.questions)} %, ord ${Math.round(parts.vocab)} %, uttale ${Math.round(parts.pronunciation)} %, fraser ${Math.round(parts.phrases)} %`;
  return (
    <div style={{ padding: "0 22px 14px" }}>
      <div title={title} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "12px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: "var(--text)" }}>{countdownLabel(days) || "Intervjuet"}</span>
          <span style={{ fontSize: 14, color: "var(--text-subtle)" }}>Beredskap {percent} %</span>
        </div>
        <div role="progressbar" aria-label="Intervjuberedskap" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} style={{ height: 6, borderRadius: 3, background: "var(--border)", marginTop: 8, overflow: "hidden" }}>
          <div style={{ width: `${percent}%`, height: "100%", background: "var(--sage)", transition: "width 0.3s ease" }} />
        </div>
      </div>
    </div>
  );
}
