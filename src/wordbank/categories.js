import { VOCAB_CAT_ORDER, VOCAB_CAT_MAP } from "../content.js";

export const FALLBACK_CAT = "Andre ord";

// Categories that should fall through to VOCAB_CAT_MAP:
// - "Andre ord" (default/unset)
// - Old category names renamed in the new system
const LEGACY_CATS = new Set([
  "Andre ord",
  "Hilsener",          // → "Hilsener og høflighet"
  "Tid",               // → "Tid og frekvens"
  "Verden og natur",   // → "Natur og vær" / "Familie og relasjoner" etc.
  "Politikk og samfunn", // → "Samfunn og politikk"
]);

// catLocked marks a category the user picked, so it is never remapped.
export function getCatForWord(w) {
  if (w.cat && (w.catLocked || !LEGACY_CATS.has(w.cat))) return w.cat;
  return VOCAB_CAT_MAP[w.fr] || FALLBACK_CAT;
}

export function withCategory(word, cat) {
  return { ...word, cat, catLocked: true };
}

// A category read from an import. Lock it unless it is the word's built-in
// category, so "Andre ord" or a user category survives export, import and the
// old category migrations.
export function withImportedCategory(word, cat) {
  if (!cat) return word;
  if (cat === (VOCAB_CAT_MAP[word.fr] || FALLBACK_CAT)) return { ...word, cat };
  return withCategory(word, cat);
}

// Category names end up inside "[cat:...]" in the text export.
export const isValidCategoryName = (name) => !/[[\]]/.test(name);

export function moveCategory(words, from, to) {
  return words.map(w => getCatForWord(w) === from ? withCategory(w, to) : w);
}

// Built-in and custom categories, plus any category a word points at,
// so no word can end up outside the list.
export function listCategories(words, customCats) {
  return [...new Set([...VOCAB_CAT_ORDER, ...customCats, ...words.map(getCatForWord)])];
}
