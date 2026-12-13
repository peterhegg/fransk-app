// One-time repair: an old load step cut a trailing "(…)" off the Norwegian
// translation on every load ("å kjenne (noen/noe)" → "å kjenne"). This puts the
// built-in text back, but only where the stored text is exactly the built-in
// text with one or more trailing parentheses cut off. Nothing else is touched.
import { STATIC_VOCAB } from "../static_vocab.js";
import { DE_STATIC_VOCAB } from "../de_static_vocab.js";

export const PAREN_REPAIR_KEY = "fransk-paren-repair";
export const PAREN_REPAIR_VERSION = 1;
export const PAREN_REPAIR_BACKUP_SUFFIX = "-paren-repair-backup";

const VOCAB_BY_LANG = { fr: STATIC_VOCAB, "de-CH": DE_STATIC_VOCAB };
// Same pattern the old load step used.
const TRAILING_PAREN = /^(.*?)\s*\(([^)]+)\)\s*$/;

// Every text the old step could have left behind for this translation.
function cutVersions(no) {
  const out = [];
  let m = no.match(TRAILING_PAREN);
  while (m) {
    const cut = m[1].trim();
    out.push(cut);
    m = cut.match(TRAILING_PAREN);
  }
  return out;
}

// fr -> Map(cut text -> set of built-in translations it could come from)
function buildIndex(vocab) {
  const idx = new Map();
  for (const section of Object.values(vocab || {})) {
    if (!Array.isArray(section)) continue;
    for (const e of section) {
      if (!e || typeof e.fr !== "string" || typeof e.no !== "string") continue;
      for (const cut of cutVersions(e.no)) {
        if (!cut) continue;
        if (!idx.has(e.fr)) idx.set(e.fr, new Map());
        const byCut = idx.get(e.fr);
        if (!byCut.has(cut)) byCut.set(cut, new Set());
        byCut.get(cut).add(e.no);
      }
    }
  }
  return idx;
}

// Pure. Returns the same array instance when nothing changed.
export function repairCutParens(words, langId) {
  if (!Array.isArray(words) || !Object.hasOwn(VOCAB_BY_LANG, langId)) return words;
  const idx = buildIndex(VOCAB_BY_LANG[langId]);
  let changed = false;
  const out = words.map((w) => {
    if (!w || typeof w !== "object" || typeof w.fr !== "string" || typeof w.no !== "string") return w;
    const sources = idx.get(w.fr)?.get(w.no);
    if (!sources || sources.size !== 1) return w;
    changed = true;
    return { ...w, no: [...sources][0] };
  });
  return changed ? out : words;
}

// Runs once per language (the storage proxy keeps de-CH keys apart). Keeps the
// stored text under a backup key before the first change. Never throws.
export function runParenRepair(words, { storage = globalThis.localStorage, langId = "fr", wordsKey, raw } = {}) {
  if (!Array.isArray(words)) return words;
  try {
    const done = parseInt(storage.getItem(PAREN_REPAIR_KEY) || "0", 10) || 0;
    if (done >= PAREN_REPAIR_VERSION) return words;
    const repaired = repairCutParens(words, langId);
    if (repaired !== words && wordsKey && raw) {
      const backupKey = wordsKey + PAREN_REPAIR_BACKUP_SUFFIX;
      if (!storage.getItem(backupKey)) storage.setItem(backupKey, raw);
    }
    storage.setItem(PAREN_REPAIR_KEY, String(PAREN_REPAIR_VERSION));
    return repaired;
  } catch {
    return words;
  }
}
