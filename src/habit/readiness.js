// Countdown to the main goal (Tour de France 2027) and a "readiness" percentage.
// Everything here is pure or tiny localStorage helpers; callers pass values read from existing stores.
import { knownByEar } from "../tour/heard.js";

// The 2027 Tour starts Friday 2 July 2027. Adjustable in the UI (Hjem countdown, «Endre»);
// the chosen date is stored under GOAL_DATE_KEY. The key keeps its old name so existing
// backups and the stored value carry over.
export const GOAL_DATE = "2027-07-02";
export const GOAL_DATE_KEY = "fransk-interview-date";
// Default of the cancelled author interview. A stored value equal to it is migrated once.
export const OLD_INTERVIEW_DATE = "2027-05-30";
const MIGRATED_KEY = "fransk-goal-date-tdf";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// One-time migration: the old interview default becomes the Tour de France start.
// Runs once (flag), so a user who later picks 30 May on purpose keeps it.
export function migrateGoalDate() {
  try {
    if (localStorage.getItem(MIGRATED_KEY)) return;
    if (localStorage.getItem(GOAL_DATE_KEY) === OLD_INTERVIEW_DATE) localStorage.setItem(GOAL_DATE_KEY, GOAL_DATE);
    localStorage.setItem(MIGRATED_KEY, "1");
  } catch { /* storage blocked */ }
}

export function goalDate() {
  migrateGoalDate();
  try {
    const v = localStorage.getItem(GOAL_DATE_KEY);
    if (v && DATE_RE.test(v)) return v;
  } catch { /* storage blocked */ }
  return GOAL_DATE;
}

export function saveGoalDate(v) {
  try {
    if (DATE_RE.test(v)) localStorage.setItem(GOAL_DATE_KEY, v);
    else localStorage.removeItem(GOAL_DATE_KEY);
  } catch { /* storage blocked */ }
}

export function daysUntil(target, today) {
  const t = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(target) - t(today)) / 86400000);
}

export function countdownLabel(days) {
  if (days > 1) return `${days} dager til Tour de France`;
  if (days === 1) return "1 dag til Tour de France";
  if (days === 0) return "Tour de France starter i dag";
  return "";
}

export const clampPct = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0);

// Readiness for the goal "understand French Tour de France TV commentary". Four parts, 0-100 each:
//
//   test      50 %  the latest Tour-prøve (tour/tourTest.js): ten clips never heard before, TV pace, once each
//   listening 25 %  Tour-kommentar: the last LISTEN_RECENT answers on lines heard for the first time,
//                   not peeked. Level 3 counts 1, level 2 counts 0.7, level 1 counts 0.4.
//                   The sum is divided by at least LISTEN_MIN, so a handful of answers cannot give a top score.
//   ear       15 %  Tour de France words recognised by ear at least twice (tour/heard.js) / goal target
//   numbers   10 %  share right among the last NUMBERS_RECENT Tour de France numbers, divided by at least NUMBERS_MIN
//
// Two rules make the number honest:
//   - Guessing is taken away in multiple choice: right = 1, wrong = -1/(options - 1), so pure guessing gives 0.
//   - Only the last FRESH_DAYS days count for test, listening and numbers, so the number falls after a long break.
//     (The per-word ear counter has no dates and does not expire.)
//   readiness = weighted sum, rounded to a whole percent.
export const WEIGHTS = { test: 0.5, listening: 0.25, ear: 0.15, numbers: 0.1 };
export const FRESH_DAYS = 30;
export const LISTEN_RECENT = 40;
export const LISTEN_MIN = 20;
export const LEVEL_WEIGHT = { 1: 0.4, 2: 0.7, 3: 1 };
export const NUMBERS_RECENT = 30;
export const NUMBERS_MIN = 10;
const DEFAULT_OPTIONS = 4; // answers logged before the option count was stored
const DAY = 86400000;

const isFresh = (t, now) => Number.isFinite(t) && now - t <= FRESH_DAYS * DAY;
const guessValue = (ok, n) => (ok ? 1 : -1 / ((Number.isInteger(n) && n >= 2 ? n : DEFAULT_OPTIONS) - 1));

// test: { t, score, total, items?: [{ ok, n? }] }, the latest Tour-prøve (or null).
export function testScore(test, now = Date.now()) {
  if (!test || !isFresh(test.t, now) || !(test.total > 0)) return 0;
  const items = Array.isArray(test.items) && test.items.length === test.total
    ? test.items
    : Array.from({ length: test.total }, (_, i) => ({ ok: i < test.score }));
  return clampPct((items.reduce((sum, i) => sum + guessValue(i.ok, i.n), 0) / items.length) * 100);
}

// answers: the Tour-kommentar log, oldest first: [{ id, level, ok, peek, n?, t }].
// tested: ids already used in a Tour-prøve (they are not new in training any more).
// "First time" is judged within the log, which keeps the latest 500 answers.
export function trainingListeningScore(answers, { now = Date.now(), tested = [] } = {}) {
  const seen = new Set(tested);
  const first = [];
  for (const a of Array.isArray(answers) ? answers : []) {
    if (!a || a.id === undefined || a.id === null) continue;
    const isNew = !seen.has(a.id);
    seen.add(a.id);
    if (isNew && !a.peek && isFresh(a.t, now)) first.push(a);
  }
  const recent = first.slice(-LISTEN_RECENT);
  if (!recent.length) return 0;
  const sum = recent.reduce((s, a) => s + (LEVEL_WEIGHT[a.level] || LEVEL_WEIGHT[1]) * guessValue(a.ok, a.n), 0);
  return clampPct((sum / Math.max(LISTEN_MIN, recent.length)) * 100);
}

// words: the word bank; heard: { [word id]: times recognised by ear }.
export function earScore(words, heard, { goalId = "tdf", target = 200 } = {}) {
  const known = (words || []).filter(w => w && w.goal === goalId && knownByEar(w, heard)).length;
  return clampPct((known / (target > 0 ? target : 200)) * 100);
}

// answers: [{ ok, t }], oldest first (typed answers, so nothing to take away for guessing).
export function numbersScore(answers, now = Date.now()) {
  const recent = (Array.isArray(answers) ? answers : []).filter(a => a && isFresh(a.t, now)).slice(-NUMBERS_RECENT);
  if (!recent.length) return 0;
  return clampPct((recent.filter(a => a.ok).length / Math.max(NUMBERS_MIN, recent.length)) * 100);
}

// All inputs are 0-100. Returns { percent, parts }.
export function computeReadiness({ test = 0, listening = 0, ear = 0, numbers = 0 } = {}) {
  const parts = { test: clampPct(test), listening: clampPct(listening), ear: clampPct(ear), numbers: clampPct(numbers) };
  const percent = Math.round(Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + parts[k] * w, 0));
  return { percent, parts };
}
