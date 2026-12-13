// Same rule as "add word": exact match on fr. Only a changed fr is checked, so
// words that are already duplicated can still have their other fields edited.
export function isDuplicateEdit(words, word, newFr) {
  const fr = newFr.trim();
  return fr !== word.fr && words.some(w => w !== word && w.fr === fr);
}
