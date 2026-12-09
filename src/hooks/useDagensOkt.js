import { useState, useEffect, useCallback } from "react";
import { todayStr, getDue, loadActivityLog } from "../utils.jsx";
import { DAGENS_GLOSE_KEY } from "../constants.js";
import { loadLog } from "../pronunciation/log.js";
import { loadPracticeProgress, nextQuestionToPractice } from "../interview/progress.js";
import { QUESTIONS } from "../interview/questions.js";
import {
  planSession, newSession, completeStep, stepCompleted, loadSession, saveSession, isFinished, STEP_DEFS,
} from "../habit/dagensOkt.js";

const answersToday = () => loadActivityLog().find(e => e.date === todayStr())?.answers || 0;
const dagensDoneToday = () => {
  try { const s = JSON.parse(localStorage.getItem(DAGENS_GLOSE_KEY) || "{}"); return s.date === todayStr() && !!s.phase2done; }
  catch { return false; }
};

// Counters relative to the moment the current step was launched.
function counters(baseT) {
  const pronAttempts = loadLog().attempts.filter(a => a.t >= baseT).length;
  const practiceAttempts = Object.values(loadPracticeProgress()).filter(e => e && e.t >= baseT).length;
  return { answers: answersToday(), pronAttempts, practiceAttempts, dagensDone: dagensDoneToday() };
}

// Drives "Dagens økt". `launch(mode)` opens the exercise screen for a step;
// `screen` is watched so the session advances when the user returns to Hjem.
export default function useDagensOkt({ enabled, words, screen, launch }) {
  const [session, setSession] = useState(() => (enabled ? loadSession(todayStr()) : null));

  const persist = useCallback((s) => { saveSession(s); setSession(s); }, []);

  const launchStep = useCallback((s, id) => {
    const withBase = { ...s, current: id, base: { t: Date.now(), answers: answersToday() } };
    persist(withBase);
    launch(STEP_DEFS.find(d => d.id === id).mode);
  }, [persist, launch]);

  const start = useCallback(() => {
    const plan = planSession({
      dueCount: getDue(words).length,
      dagensDone: dagensDoneToday(),
      hasWords: words.length > 0,
      hasQuestion: !!nextQuestionToPractice(QUESTIONS, loadPracticeProgress()),
    });
    const s = newSession(plan, todayStr());
    if (isFinished(s)) { persist(s); return; }
    launchStep(s, s.current);
  }, [words, persist, launchStep]);

  const resume = useCallback(() => { if (session && !isFinished(session) && session.current) launchStep(session, session.current); }, [session, launchStep]);

  const skip = useCallback(() => {
    if (session?.current) persist(completeStep(session, session.current, { skipped: true }));
  }, [session, persist]);

  // Back on Hjem: did the user do enough in the running step?
  useEffect(() => {
    if (!enabled || screen !== "home") return;
    const s = loadSession(todayStr());
    if (!s || isFinished(s) || !s.current || !s.base) { if (s) setSession(s); return; }
    const done = stepCompleted(s.current, counters(s.base.t), { answers: s.base.answers, pronAttempts: 0, practiceAttempts: 0 });
    persist(done ? completeStep(s, s.current) : s);
  }, [enabled, screen, persist]);

  return { session, start, resume, skip };
}
