// Interview-mode progress stored in localStorage. Every key starts with "fransk-"
// so it travels with backups; storage-namespace.js isolates it per language.
// Logic is pure (map in → map out) so it is testable without a browser.
import { scheduleNext } from "../utils.jsx";
import { MASTERY_POINTS, SR_INTERVALS } from "../constants.js";

const readJson = (key, fallback) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return parsed ?? fallback;
  } catch { return fallback; }
};
const writeJson = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota or private mode */ } };
const isMap = (o) => !!o && typeof o === "object" && !Array.isArray(o);

// ── Repair phrases: spaced repetition ────────────────────────────────────────
// Same rules as the word bank (+1 per correct, −2 per wrong, interval by level
// from scheduleNext), kept in its own store so sentences never leak into the
// word bank or the daily-word pickers.
export const PHRASES_KEY = "fransk-interview-phrases";
export const PHRASE_KNOWN_LEVEL = 3;   // 3 correct in a row across days (1, 2, 4 day gaps)
export const PHRASE_SESSION_SIZE = 8;

export function loadPhraseProgress() {
  const m = readJson(PHRASES_KEY, {});
  return isMap(m) ? m : {};
}
export const savePhraseProgress = (m) => writeJson(PHRASES_KEY, m);

// Pure: returns a new map with one answer applied.
export function recordPhraseAnswer(map, id, correct, now = Date.now()) {
  const prev = isMap(map[id]) ? map[id] : { points: 0, level: 0, nextReview: 0, seen: 0 };
  const points = correct
    ? Math.min(MASTERY_POINTS, (prev.points || 0) + 1)
    : Math.max(0, (prev.points || 0) - 2);
  const { level } = scheduleNext(prev.level || 0, correct);
  return { ...map, [id]: { points, level, nextReview: now + SR_INTERVALS[level] * 86400000, seen: (prev.seen || 0) + 1, last: now } };
}

export const isPhraseKnown = (entry) => !!entry && (entry.level || 0) >= PHRASE_KNOWN_LEVEL;

// Due first (oldest first), then phrases never seen, in list order.
export function pickPhraseSession(phrases, map, { max = PHRASE_SESSION_SIZE, now = Date.now() } = {}) {
  const due = phrases
    .filter(p => isMap(map[p.id]) && (map[p.id].nextReview || 0) <= now)
    .sort((a, b) => map[a.id].nextReview - map[b.id].nextReview);
  const fresh = phrases.filter(p => !isMap(map[p.id]));
  return [...due, ...fresh].slice(0, max);
}

export function phraseStats(phrases, map, now = Date.now()) {
  let known = 0, seen = 0, due = 0;
  for (const p of phrases) {
    const e = map[p.id];
    if (!isMap(e)) continue;
    seen++;
    if (isPhraseKnown(e)) known++;
    if ((e.nextReview || 0) <= now) due++;
  }
  return { total: phrases.length, seen, known, due, fresh: phrases.length - seen };
}

// Correct phrase plus (n−1) distractors, shuffled. `rng` is injectable for tests.
export function phraseOptions(target, phrases, n = 3, rng = Math.random) {
  const others = phrases.filter(p => p.id !== target.id);
  const picked = [];
  const pool = [...others];
  while (picked.length < Math.min(n - 1, others.length)) {
    picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  const all = [target, ...picked];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

// ── Interview simulator sessions ─────────────────────────────────────────────
export const SESSIONS_KEY = "fransk-interview-sessions";
const MAX_SESSIONS = 60;

export function loadInterviewSessions() {
  const a = readJson(SESSIONS_KEY, []);
  return Array.isArray(a) ? a.filter(isMap) : [];
}

// Pure: appends one completed session (kept newest-last, capped).
export function appendSession(list, s) {
  return [...list, s].slice(-MAX_SESSIONS);
}

export function logInterviewSession({ level, turns, voiceTurns = 0, corrections = 0, durationSec = 0, hadFeedback = false }, now = Date.now()) {
  const entry = { t: now, level, turns, voiceTurns, corrections, durationSec: Math.round(durationSec), hadFeedback };
  const next = appendSession(loadInterviewSessions(), entry);
  writeJson(SESSIONS_KEY, next);
  return next;
}

export function sessionStats(list) {
  return {
    count: list.length,
    turns: list.reduce((n, s) => n + (s.turns || 0), 0),
    last: list.length ? list[list.length - 1].t : null,
  };
}

// ── Question practice: "ready" status ────────────────────────────────────────
// A question becomes ready after two scored attempts in a row at or above
// READY_SCORE (a lucky single score is not enough). Ready is sticky: it is only
// lost if a later attempt falls below REGRESS_SCORE, i.e. a real regression
// rather than a normal off day. Only real pronunciation scores count; the
// browser-recognition fallback never produces one.
export const PRACTICE_KEY = "fransk-interview-practice";
export const READY_SCORE = 75;
export const READY_STREAK = 2;
export const REGRESS_SCORE = 60;
const RECENT = 5;

export function loadPracticeProgress() {
  const m = readJson(PRACTICE_KEY, {});
  return isMap(m) ? m : {};
}
export const savePracticeProgress = (m) => writeJson(PRACTICE_KEY, m);

export const isQuestionReady = (entry) => !!entry && entry.ready === true;

// Pure. Non-numeric scores (no score from the coach) leave the map untouched.
export function recordPracticeAttempt(map, id, score, now = Date.now()) {
  if (typeof score !== "number" || !Number.isFinite(score)) return map;
  const s = Math.round(score);
  const prev = isMap(map[id]) ? map[id] : { attempts: 0, best: 0, recent: [], ready: false };
  const recent = [...(Array.isArray(prev.recent) ? prev.recent : []), s].slice(-RECENT);
  const lastN = recent.slice(-READY_STREAK);
  const earned = lastN.length === READY_STREAK && lastN.every(x => x >= READY_SCORE);
  const ready = prev.ready ? s >= REGRESS_SCORE : earned;
  return {
    ...map,
    [id]: {
      attempts: (prev.attempts || 0) + 1, best: Math.max(prev.best || 0, s), last: s, recent, ready,
      readyAt: ready ? (prev.ready && prev.readyAt ? prev.readyAt : now) : null, t: now,
    },
  };
}

// Good attempts still needed in a row before the question is ready (0 when ready).
export function attemptsToReady(entry) {
  if (isQuestionReady(entry)) return 0;
  const recent = Array.isArray(entry?.recent) ? entry.recent : [];
  let streak = 0;
  for (let i = recent.length - 1; i >= 0 && recent[i] >= READY_SCORE; i--) streak++;
  return Math.max(0, READY_STREAK - streak);
}

export function practiceStats(questions, map) {
  let ready = 0, practised = 0;
  for (const q of questions) {
    const e = map[q.id];
    if (!isMap(e)) continue;
    practised++;
    if (isQuestionReady(e)) ready++;
  }
  const total = questions.length;
  return { total, ready, practised, percent: total ? Math.round((ready / total) * 100) : 0 };
}

// The next question that is not ready yet, after `afterId` (wrapping); null when all are ready.
export function nextQuestionToPractice(questions, map, afterId = null) {
  const start = afterId ? questions.findIndex(q => q.id === afterId) + 1 : 0;
  for (let i = 0; i < questions.length; i++) {
    const q = questions[(start + i) % questions.length];
    if (q.id !== afterId && !isQuestionReady(map[q.id])) return q;
  }
  return null;
}
