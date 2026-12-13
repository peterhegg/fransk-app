import { normalizeAnswer } from "../utils.jsx";

// Accent- and case-insensitive substring match on the foreign word or the Norwegian one.
export function searchWords(words, query) {
  const q = normalizeAnswer(query || "");
  if (!q) return words;
  return words.filter(w => [w.fr, w.no].some(text => normalizeAnswer(text || "").includes(q)));
}
