// Per-word and per-sound pronunciation history in localStorage. The key starts
// with "fransk-" so it travels with backups, and storage-namespace.js isolates
// it per language automatically.
import { collectSoundSamples, soundsFor } from "./sounds.js";
import { activeLocale } from "./locale.js";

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
    const isMap = (o) => o && typeof o === "object" && !Array.isArray(o);
    if (parsed?.v === 1 && isMap(parsed.words) && isMap(parsed.sounds)) {
      return { v: 1, attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [], words: parsed.words, sounds: parsed.sounds };
    }
  } catch {}
  return empty();
}

function saveLog(log) {
  try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch {}
}

const pushRecent = (arr, score) => [...(Array.isArray(arr) ? arr : []), Math.round(score)].slice(-RECENT);
// Own-property lookup: a word like "constructor" must not hit Object.prototype.
const entry = (map, key) => (Object.hasOwn(map, key) && map[key] && typeof map[key] === "object" ? map[key] : { n: 0, recent: [] });

// Pure: returns the updated log (also exported for tests).
export function applyAttempt(log, { referenceText, kind, result }, now = Date.now()) {
  const next = { ...log, attempts: [...log.attempts], words: { ...log.words }, sounds: { ...log.sounds } };
  next.attempts.push({ t: now, ref: referenceText.slice(0, 80), kind, pron: result.scores?.pron ?? null });
  if (next.attempts.length > MAX_ATTEMPTS) next.attempts = next.attempts.slice(-MAX_ATTEMPTS);

  for (const w of result.words) {
    if (typeof w.accuracy !== "number") continue;
    const key = w.word.toLowerCase();
    const prev = entry(next.words, key);
    next.words[key] = { n: (prev.n || 0) + 1, recent: pushRecent(prev.recent, w.accuracy), t: now };
  }
  const keys = Object.keys(next.words);
  if (keys.length > MAX_WORDS) {
    keys.sort((a, b) => next.words[a].t - next.words[b].t).slice(0, keys.length - MAX_WORDS).forEach(k => delete next.words[k]);
  }

  for (const { sound, score } of collectSoundSamples(result.words)) {
    const prev = entry(next.sounds, sound);
    next.sounds[sound] = { n: (prev.n || 0) + 1, recent: pushRecent(prev.recent, score), t: now };
  }
  return next;
}

// Logging must never break the practice flow.
export function logAttempt(attempt) {
  try { saveLog(applyAttempt(loadLog(), attempt)); } catch {}
}

const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// Top-N weakest sounds, worst first: deficit scaled by how much evidence there is.
export function weakSounds(log, limit = 5, locale = activeLocale()) {
  // Only the language's own categories: another language's ids never show.
  const set = soundsFor(locale);
  return Object.entries(log.sounds)
    .filter(([id, s]) => Object.hasOwn(set, id) && s && s.n >= MIN_SAMPLES && Array.isArray(s.recent) && s.recent.length)
    .map(([id, s]) => ({ id, n: s.n, avg: Math.round(avg(s.recent)) }))
    .filter(s => s.avg < WEAK_BELOW)
    .sort((a, b) => (100 - b.avg) * Math.min(b.n, 6) - (100 - a.avg) * Math.min(a.n, 6))
    .slice(0, limit);
}

export function weakWords(log, limit = 5) {
  return Object.entries(log.words)
    .filter(([, w]) => w && w.n >= 2 && Array.isArray(w.recent) && w.recent.length)
    .map(([word, w]) => ({ word, n: w.n, avg: Math.round(avg(w.recent)) }))
    .filter(w => w.avg < WEAK_BELOW)
    .sort((a, b) => a.avg - b.avg)
    .slice(0, limit);
}

export function resetLog() {
  try { localStorage.removeItem(LOG_KEY); } catch {}
}
