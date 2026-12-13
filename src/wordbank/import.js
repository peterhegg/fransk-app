// Keeps only well-typed fields from an imported word, so a hand-edited JSON
// file can't store values that crash the word list or wipe the bank on reload.
const str = (v) => (typeof v === "string" ? v : undefined);
const num = (v) => (Number.isFinite(v) ? v : undefined);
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
    level: num(w.level),
    nextReview: num(w.nextReview),
    added: num(w.added),
    points: num(w.points),
    goal: str(w.goal),
    cat: str(w.cat),
  };
}
