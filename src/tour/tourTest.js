// "Tour-prøven": every 14 days, ten clips the learner has never heard, at TV pace, each
// played once. The score is the honest part of the readiness number (habit/readiness.js).
// Pure logic and small localStorage helpers; the key is "fransk-" prefixed so backups
// include it and storage-namespace isolates it per language.
import { shuffle } from "../utils.jsx";
import { wordsInSentence } from "./progress.js";

export const TOUR_TEST_KEY = "fransk-tour-test";
export const TEST_SIZE = 10;
export const TEST_INTERVAL_DAYS = 14;
// TV pace. Fixed, so results compare: the learner's own slow/normal/fast choice does not apply here.
export const TEST_RATE = 1.15;
// At most this many of the ten are AI lines built from the learner's own word bank
// (cached by Tour-kommentar, never heard); the rest come from the reserved set.
export const TEST_AI_MAX = 3;
const TESTS_MAX = 60;
const DAY = 86400000;

export function loadTourTests() {
  try {
    const v = JSON.parse(localStorage.getItem(TOUR_TEST_KEY));
    if (v && Array.isArray(v.tests)) return v.tests.filter(t => t && Number.isFinite(t.t) && Number.isFinite(t.score) && t.total > 0);
  } catch { /* corrupt or blocked */ }
  return [];
}

// items: [{ id, ok, n }] (n = number of answer options). Returns all stored tests, newest last.
export function saveTourTest({ set, items }, now = Date.now()) {
  const clean = (items || []).map(i => ({ id: i.id, ok: !!i.ok, ...(Number.isInteger(i.n) && i.n >= 2 ? { n: i.n } : {}) }));
  const test = { t: now, set, score: clean.filter(i => i.ok).length, total: clean.length, items: clean };
  const tests = [...loadTourTests(), test].slice(-TESTS_MAX);
  try { localStorage.setItem(TOUR_TEST_KEY, JSON.stringify({ tests })); } catch { /* quota or private mode */ }
  return tests;
}

export const lastTest = (tests) => (tests && tests.length ? tests[tests.length - 1] : null);

// Whole days until the next test is due; 0 = due now (also when none is taken yet).
export function daysUntilTest(tests, now = Date.now()) {
  const last = lastTest(tests);
  if (!last) return 0;
  return Math.max(0, Math.ceil((last.t + TEST_INTERVAL_DAYS * DAY - now) / DAY));
}
export const testDue = (tests, now = Date.now()) => daysUntilTest(tests, now) === 0;

// The set for the next test: the first one never taken; when all are used, the one taken longest ago.
export function nextSetIndex(setCount, tests) {
  const lastTaken = new Map();
  for (const t of tests || []) if (Number.isInteger(t.set)) lastTaken.set(t.set, t.t);
  for (let i = 0; i < setCount; i++) if (!lastTaken.has(i)) return i;
  let oldest = 0;
  for (let i = 1; i < setCount; i++) if (lastTaken.get(i) < lastTaken.get(oldest)) oldest = i;
  return oldest;
}

// Ids of every clip that has been part of a test.
export const testedIds = (tests) => new Set((tests || []).flatMap(t => (t.items || []).map(i => i.id)));

// The ten clips of the next test.
//   generated: cached AI lines (tour/generate.js); heardIds: ids answered in Tour-kommentar.
// Up to TEST_AI_MAX never-heard level 3 AI lines (they use the learner's bank words) replace
// the last lines of the reserved set. Options are shuffled; `voice` is the position, so the
// screen can give neighbouring clips different voices.
export function buildTest(sets, tests, { generated = [], heardIds = new Set(), words = [] } = {}) {
  const set = nextSetIndex(sets.length, tests);
  const used = new Set([...heardIds, ...testedIds(tests)]);
  const ai = generated
    .filter(g => g && g.level === 3 && g.fr && !used.has(g.id) && Array.isArray(g.wrong) && g.wrong.length >= 2)
    .slice(-TEST_AI_MAX);
  const reserved = (sets[set] || []).slice(0, TEST_SIZE - ai.length);
  const items = shuffle([...reserved, ...ai]).map((i, n) => ({
    ...i,
    voice: n,
    bankWords: wordsInSentence(i.fr, words).map(w => w.id ?? w.fr),
    options: shuffle([i.correct, ...i.wrong]),
  }));
  return { set, items };
}

// "Du forsto 6 av 10 nye klipp i TV-tempo."
export const testSentence = (test) => (test ? `Du forsto ${test.score} av ${test.total} nye klipp i TV-tempo.` : "");
