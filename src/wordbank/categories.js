import { VOCAB_CAT_ORDER, VOCAB_CAT_MAP } from "../content.js";
import { getActiveLang } from "../languages/index.js";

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

// Map keys differ in case between languages (German nouns are capitalised),
// and the bank keeps articles ("der Hund") that the map may leave out.
const CAT_INDEX = new Map(Object.entries(VOCAB_CAT_MAP).map(([k, v]) => [k.toLowerCase(), v]));
const ARTICLE_RE = getActiveLang().articlePattern;

function builtInCat(fr = "") {
  const full = fr.trim().toLowerCase();
  return VOCAB_CAT_MAP[fr] || CAT_INDEX.get(full) || CAT_INDEX.get(full.replace(ARTICLE_RE, "").trim()) || FALLBACK_CAT;
}

// catLocked marks a category the user picked, so it is never remapped.
export function getCatForWord(w) {
  if (w.cat && (w.catLocked || !LEGACY_CATS.has(w.cat))) return w.cat;
  return builtInCat(w.fr);
}

export function withCategory(word, cat) {
  return { ...word, cat, catLocked: true };
}

// A category read from an import. Lock it unless it is the word's built-in
// category, so "Andre ord" or a user category survives export, import and the
// old category migrations.
export function withImportedCategory(word, cat) {
  if (!cat) return word;
  if (cat === builtInCat(word.fr)) return { ...word, cat };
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
