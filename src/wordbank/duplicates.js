// True when another word in the bank already uses this spelling. Many places
// find words by their spelling, so two words with one spelling get mixed up.
export function isSpellingTaken(words, word, fr) {
  const spelling = (fr || "").trim();
  return !!spelling && spelling !== word.fr && words.some(w => w !== word && w.fr === spelling);
}
