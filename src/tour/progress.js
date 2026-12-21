// Answer log and round building for the "Tour-kommentar" listening exercise.
// Key is "fransk-" prefixed so backups include it and storage-namespace isolates it.
import { shuffle } from "../utils.jsx";
import { MASTERY_POINTS } from "../constants.js";

export const TOUR_LOG_KEY = "fransk-tour-listening";
const LOG_MAX = 500;

export const LEVELS = [1, 2, 3];
export const LEVEL_LABELS = { 1: "Rolig", 2: "Normal", 3: "Rask, som på TV" };
// Speech rate multiplier per level, on top of the user's own slow/normal/fast choice.
export const LEVEL_RATE = { 1: 0.85, 2: 1.0, 3: 1.15 };
export const ROUND_SIZE = 8;       // full round from Øv
export const OKT_ROUND_SIZE = 10;  // round inside Dagens økt (~5 min): listening is the main goal, so it gets the largest share

export const rateFor = (level, userRate = 1) => Math.max(0.5, Math.min(1.6, userRate * (LEVEL_RATE[level] || 1)));

export function loadTourLog() {
  try {
    const v = JSON.parse(localStorage.getItem(TOUR_LOG_KEY));
    if (v && Array.isArray(v.answers)) return v;
  } catch { /* corrupt or blocked */ }
  return { answers: [] };
}

// ok: answered correctly. peek: the French text was revealed before answering.
// n: number of answer options shown (the readiness number takes away what guessing gives).
export function logTourAnswer({ id, level, ok, peek = false, n }, now = Date.now()) {
  const log = loadTourLog();
  const entry = { id, level, ok: !!ok, peek: !!peek, t: now };
  if (Number.isInteger(n) && n >= 2) entry.n = n;
  const answers = [...log.answers, entry].slice(-LOG_MAX);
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

// ── Word bank matching ──────────────────────────────────────────────────────
// Lowercase, split elisions (l'étape -> l étape), keep letters incl. accents.
const norm = (t) => ` ${String(t || "").toLowerCase().replace(/[’']/g, " ").replace(/[^a-zà-ÿœæ\s-]/g, " ").replace(/\s+/g, " ").trim()} `;
const LEAD = /^(le|la|les|l|un|une|des|du|de|d|je|j|tu|il|elle|on|nous|vous|ils|elles|se|s)\s+/;

// Surface forms of a bank word to look for: the base form plus its listed forms without article/pronoun.
function variants(w) {
  const out = new Set([norm(w.fr).trim()]);
  for (const f of Array.isArray(w.forms) ? w.forms : []) {
    const v = norm(Array.isArray(f) ? f[0] : f).trim().replace(LEAD, "");
    if (v.length >= 3) out.add(v);
  }
  return [...out].filter(v => v.length >= 3); // skip tiny function words (le, et, à ...)
}

// Bank words that occur in a French sentence (whole-word match on any known form).
export function wordsInSentence(sentence, words) {
  const s = norm(sentence);
  return (words || []).filter(w => w && w.fr && variants(w).some(v => s.includes(` ${v} `)));
}

// "Under læring" = in the bank but not mastered yet.
export const isLearning = (w) => (w.points || 0) < MASTERY_POINTS;

// Items on the chosen level for one round, options shuffled.
// Order: items not heard in the last RECENT answers first; then items with more
// word-bank words still being learned, then any word-bank words; then least recently heard.
// AI-generated items (source "ai") fill at most half the round so hand-made lines keep a place.
const RECENT = 12;
export function buildRound(items, level, size, answers = [], words = []) {
  const lastSeen = new Map();
  for (const a of answers || []) lastSeen.set(a.id, a.t || 0);
  const recent = new Set((answers || []).slice(-RECENT).map(a => a.id));
  const scored = shuffle(items.filter(i => i.level === level)).map(i => {
    const hits = wordsInSentence(i.fr, words);
    return { i, hits, learning: hits.filter(isLearning).length, any: hits.length };
  });
  scored.sort((a, b) =>
    (recent.has(a.i.id) - recent.has(b.i.id)) ||
    (b.learning - a.learning) ||
    (b.any - a.any) ||
    ((lastSeen.get(a.i.id) || 0) - (lastSeen.get(b.i.id) || 0)));
  const maxAi = Math.ceil(size / 2);
  const picked = [];
  let ai = 0;
  for (const x of scored) {
    if (picked.length >= size) break;
    if (x.i.source === "ai") { if (ai >= maxAi) continue; ai++; }
    picked.push(x);
  }
  return picked.map(({ i, hits }) => ({ ...i, bankWords: hits.map(w => w.id ?? w.fr), options: shuffle([i.correct, ...i.wrong]) }));
}
