// Per-word and per-sound pronunciation history in localStorage. The key starts
// with "fransk-" so it travels with backups, and storage-namespace.js isolates
// it per language automatically.
import { collectSoundSamples, SOUNDS } from "./sounds.js";

export const LOG_KEY = "fransk-pronunciation-log";
const MAX_ATTEMPTS = 100;
const MAX_WORDS = 300;
const RECENT = 12;       // scores kept per sound/word
const MIN_SAMPLES = 3;   // a sound needs this many samples before it is called weak
const WEAK_BELOW = 85;

const empty = () => ({ v: 1, attempts: [], words: {}, sounds: {} });

export function loadLog() {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed?.v === 1 && parsed.words && parsed.sounds) return { ...empty(), ...parsed };
  } catch {}
  return empty();
}

function saveLog(log) {
  try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch {}
}

const pushRecent = (arr, score) => [...(arr || []), Math.round(score)].slice(-RECENT);

// Pure: returns the updated log (also exported for tests).
export function applyAttempt(log, { referenceText, kind, result }, now = Date.now()) {
  const next = { ...log, attempts: [...log.attempts], words: { ...log.words }, sounds: { ...log.sounds } };
  next.attempts.push({ t: now, ref: referenceText.slice(0, 80), kind, pron: result.scores?.pron ?? null });
  if (next.attempts.length > MAX_ATTEMPTS) next.attempts = next.attempts.slice(-MAX_ATTEMPTS);

  for (const w of result.words) {
    if (typeof w.accuracy !== "number") continue;
    const key = w.word.toLowerCase();
    const prev = next.words[key] || { n: 0, recent: [] };
    next.words[key] = { n: prev.n + 1, recent: pushRecent(prev.recent, w.accuracy), t: now };
  }
  const keys = Object.keys(next.words);
  if (keys.length > MAX_WORDS) {
    keys.sort((a, b) => next.words[a].t - next.words[b].t).slice(0, keys.length - MAX_WORDS).forEach(k => delete next.words[k]);
  }

  for (const { sound, score } of collectSoundSamples(result.words)) {
    const prev = next.sounds[sound] || { n: 0, recent: [] };
    next.sounds[sound] = { n: prev.n + 1, recent: pushRecent(prev.recent, score), t: now };
  }
  return next;
}

export function logAttempt(entry) {
  saveLog(applyAttempt(loadLog(), entry));
}

const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// Top-N weakest sounds, worst first: deficit scaled by how much evidence there is.
export function weakSounds(log, limit = 5) {
  return Object.entries(log.sounds)
    .filter(([id, s]) => SOUNDS[id] && s.n >= MIN_SAMPLES && s.recent.length)
    .map(([id, s]) => ({ id, n: s.n, avg: Math.round(avg(s.recent)) }))
    .filter(s => s.avg < WEAK_BELOW)
    .sort((a, b) => (100 - b.avg) * Math.min(b.n, 6) - (100 - a.avg) * Math.min(a.n, 6))
    .slice(0, limit);
}

export function weakWords(log, limit = 5) {
  return Object.entries(log.words)
    .filter(([, w]) => w.n >= 2)
    .map(([word, w]) => ({ word, n: w.n, avg: Math.round(avg(w.recent)) }))
    .filter(w => w.avg < WEAK_BELOW)
    .sort((a, b) => a.avg - b.avg)
    .slice(0, limit);
}

export function resetLog() {
  try { localStorage.removeItem(LOG_KEY); } catch {}
}
