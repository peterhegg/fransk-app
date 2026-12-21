import { useState } from "react";
import { todayStr } from "../../utils.jsx";
import { VOCAB_GOALS } from "../../content.js";
import { getActiveLang } from "../../languages/index.js";
import { loadTourLog } from "../../tour/progress.js";
import { loadTourTests, lastTest, testedIds, daysUntilTest, testSentence } from "../../tour/tourTest.js";
import { loadHeard, loadTourNumbers } from "../../tour/heard.js";
import { goalDate, saveGoalDate, daysUntil, countdownLabel, computeReadiness, testScore, trainingListeningScore, earScore, numbersScore, FRESH_DAYS, GOAL_DATE } from "../../habit/readiness.js";

const TDF_GOAL_ID = "tdf";
const DAY = 86400000;

// Reads existing stores only; nothing new is persisted. Formula: see habit/readiness.js.
export function loadReadiness(words, now = Date.now()) {
  const target = VOCAB_GOALS.find(g => g.id === TDF_GOAL_ID)?.target || 200;
  const tests = loadTourTests();
  return computeReadiness({
    test: testScore(lastTest(tests), now),
    listening: trainingListeningScore(loadTourLog().answers, { now, tested: testedIds(tests) }),
    ear: earScore(words, loadHeard(), { goalId: TDF_GOAL_ID, target }),
    numbers: numbersScore(loadTourNumbers(), now),
  });
}

const PARTS = [["test", "Prøve"], ["listening", "Lytting"], ["ear", "Ord på øret"], ["numbers", "Tall på øret"]];

// Countdown, the readiness number with a thin bar, the latest test result as a plain sentence,
// and a button to Tour-prøven when a new test is due. onStart(id) opens an exercise.
export default function TourCountdown({ words, onStart }) {
  const [date, setDate] = useState(goalDate);
  const [editing, setEditing] = useState(false);
  const days = daysUntil(date, todayStr());
  const change = (v) => { saveGoalDate(v); setDate(v || GOAL_DATE); };
  const now = Date.now();
  const { percent, parts } = loadReadiness(words, now);
  const hasTest = getActiveLang().tourCommentary.testSets.length > 0;
  const tests = loadTourTests();
  const last = lastTest(tests);
  const wait = daysUntilTest(tests, now);
  const stale = !!last && now - last.t > FRESH_DAYS * DAY;
  const line = !last ? "Ta Tour-prøven for å se hvor du står."
    : stale ? "Siste prøve er for gammel til å telle. Ta en ny."
    : testSentence(last);
  const small = { fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", lineHeight: 1.5 };
  return (
    <div style={{ padding: "0 var(--space-5) var(--space-3)" }}>
      <div className="home-card" style={{ padding: "var(--space-3) var(--space-4)", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: "var(--font-size-md)", fontWeight: 700, color: "var(--text)" }}>{countdownLabel(days) || "Tour de France"}</span>
          <span style={{ fontSize: "var(--font-size-base)", color: "var(--text-subtle)" }}>Beredskap {percent} %</span>
        </div>
        <div role="progressbar" aria-label="Beredskap for Tour de France" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="home-track">
          <i style={{ width: `${percent}%` }} />
        </div>
        {hasTest && (
          <>
            <div style={{ fontSize: "var(--font-size-md)", color: "var(--text)", lineHeight: 1.5 }}>{line}</div>
            {wait === 0 && onStart
              ? <button onClick={() => onStart("tour-prove")} className="home-btn press" style={{ width: "100%", borderRadius: "var(--radius-control)", border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: "var(--font-size-md)", fontWeight: 700 }}>Ta Tour-prøven</button>
              : wait > 0 && <div style={small}>Ny prøve om {wait} {wait === 1 ? "dag" : "dager"}.</div>}
          </>
        )}
        <div style={{ ...small, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span>Start: {date.split("-").reverse().join(".")}</span>
          <button onClick={() => setEditing(e => !e)} className="home-btn" style={{ background: "none", border: "none", color: "var(--text-subtle)", textDecoration: "underline", fontSize: "var(--font-size-sm)", padding: "0 8px" }}>{editing ? "Ferdig" : "Endre"}</button>
          {editing && <input type="date" value={date} onChange={e => change(e.target.value)} aria-label="Startdato for Tour de France" style={{ minHeight: "var(--touch-min)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-md)" }} />}
        </div>
        <div style={small}>
          {PARTS.map(([key, label], n) => (
            <span key={key}>{n > 0 && " · "}<span style={{ whiteSpace: "nowrap" }}>{label} {Math.round(parts[key])} %</span></span>
          ))}
          <div>Gjetting er trukket fra.</div>
        </div>
      </div>
    </div>
  );
}
