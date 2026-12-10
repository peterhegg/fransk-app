// Answer log and round building for the "Tour-kommentar" listening exercise.
// Key is "fransk-" prefixed so backups include it and storage-namespace isolates it.
import { shuffle } from "../utils.jsx";

export const TOUR_LOG_KEY = "fransk-tour-listening";
const LOG_MAX = 500;

export const LEVELS = [1, 2, 3];
export const LEVEL_LABELS = { 1: "Rolig", 2: "Normal", 3: "Rask, som på TV" };
// Speech rate multiplier per level, on top of the user's own slow/normal/fast choice.
export const LEVEL_RATE = { 1: 0.85, 2: 1.0, 3: 1.15 };
export const ROUND_SIZE = 8;       // full round from Øv
export const OKT_ROUND_SIZE = 4;   // short round inside Dagens økt (~1-2 min)

export const rateFor = (level, userRate = 1) => Math.max(0.5, Math.min(1.6, userRate * (LEVEL_RATE[level] || 1)));

export function loadTourLog() {
  try {
    const v = JSON.parse(localStorage.getItem(TOUR_LOG_KEY));
    if (v && Array.isArray(v.answers)) return v;
  } catch { /* corrupt or blocked */ }
  return { answers: [] };
}

// ok: answered correctly. peek: the French text was revealed before answering.
export function logTourAnswer({ id, level, ok, peek = false }, now = Date.now()) {
  const log = loadTourLog();
  const answers = [...log.answers, { id, level, ok: !!ok, peek: !!peek, t: now }].slice(-LOG_MAX);
  try { localStorage.setItem(TOUR_LOG_KEY, JSON.stringify({ answers })); } catch { /* quota or private mode */ }
  return answers;
}

// Next level unlocks when 6 of the last 8 honest answers on the current level were right.
export function suggestedLevel(answers) {
  const real = (answers || []).filter(a => a && !a.peek);
  let level = 1;
  while (level < 3) {
    const last = real.filter(a => a.level === level).slice(-8);
    if (last.length < 8 || last.filter(a => a.ok).length < 6) break;
    level += 1;
  }
  return level;
}

// Items on the chosen level, least recently heard first (ties shuffled), options shuffled.
export function buildRound(items, level, size, answers = []) {
  const lastSeen = new Map();
  for (const a of answers || []) lastSeen.set(a.id, a.t || 0);
  const pool = shuffle(items.filter(i => i.level === level))
    .sort((a, b) => (lastSeen.get(a.id) || 0) - (lastSeen.get(b.id) || 0));
  return pool.slice(0, size).map(i => ({ ...i, options: shuffle([i.correct, ...i.wrong]) }));
}
