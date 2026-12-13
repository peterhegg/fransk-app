// German writes nouns with a capital letter. A word counts as a noun when its
// vocabulary entry has a noun form (n/np) or is stored with der/die/das.
const ARTICLE = /^(der|die|das) /i;

const isNounEntry = (entry) =>
  ARTICLE.test(entry.fr || "") || (entry.forms || []).some(([, code]) => code === "n" || code === "np");

export const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1);

export function isGermanNoun(entry, nouns) {
  return isNounEntry(entry) || nouns.has((entry.fr || "").toLowerCase());
}

export function germanNouns(entries) {
  const nouns = new Set();
  for (const entry of entries) {
    if (!isNounEntry(entry)) continue;
    const spellings = [entry.fr, ...(entry.forms || []).filter(([, code]) => code === "n" || code === "np").map(([form]) => form)];
    for (const spelling of spellings) {
      const word = (spelling || "").replace(ARTICLE, "").trim().toLowerCase();
      if (word && !word.includes(" ")) nouns.add(word);
    }
  }
  return nouns;
}

// Tile text for a word in a German sentence. Only the first word needs a lookup:
// its capital may come from starting the sentence, later capitals are real.
export function germanTileWord(word, index, nouns) {
  return index === 0 && !nouns.has(word.toLowerCase()) ? word.toLowerCase() : word;
}
