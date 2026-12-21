import { SR_INTERVALS, MASTERY_POINTS } from "../constants.js";

// Keeps only well-typed fields from an imported word, so a hand-edited JSON
// file can't store values that crash the word list or wipe the bank on reload.
const str = (v) => (typeof v === "string" ? v : undefined);
const num = (v) => (Number.isFinite(v) ? v : undefined);
const bounded = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
export const clampPoints = (v) => bounded(v, 0, MASTERY_POINTS);
const clampLevel = (v) => { const n = bounded(v, 0, SR_INTERVALS.length - 1); return n === undefined ? undefined : Math.floor(n); };
const isForm = (f) => Array.isArray(f) && f.length >= 2 && f.every((x) => typeof x === "string");

export function sanitizeImportedWord(w) {
  if (!w || typeof w !== "object" || Array.isArray(w)) return null;
  const fr = str(w.fr)?.trim();
  if (!fr) return null;
  return {
    fr,
    no: str(w.no),
    phonetic: str(w.phonetic),
    forms: Array.isArray(w.forms) ? w.forms.filter(isForm) : undefined,
    level: clampLevel(w.level),
    nextReview: num(w.nextReview),
    added: num(w.added),
    points: clampPoints(w.points),
    goal: str(w.goal),
    cat: str(w.cat),
  };
}
