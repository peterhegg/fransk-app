// One-time migrations of stored words. Points, level, goal, id, due dates and
// history are never touched. A category changes only in version 4, and only when
// it equals a known wrong one.
// Version 2 rewrites `phonetic` to the current style (docs/fonetikk-stil.md) for
// words in STATIC_VOCAB, plus `no` when it still holds a known old typo.
// Version 3 replaces values only where they equal a known wrong one
// (word-fixes-data.js), so anything the user edited stays.
// Version 4 moves nine words out of a known wrong category (CATEGORY_FIXES).
import { STATIC_VOCAB } from "./static_vocab.js";
import { INTERVIEW_VOCAB } from "./interview/vocab.js";
import { WORD_FIXES, GRAMMAR_FIXES, DE_NO_FIXES, DE_FORM_FIXES, CATEGORY_FIXES } from "./word-fixes-data.js";

export const PHONETIC_MIGRATION_KEY = "fransk-phonetic-migration";
export const PHONETIC_MIGRATION_VERSION = 4;
export const GRAMMAR_FIX_KEY = "fransk-grammar-fix-migration";
export const GRAMMAR_FIX_VERSION = 1;
export const DE_FORM_FIX_KEY = "fransk-de-form-fix-migration";
export const DE_FORM_FIX_VERSION = 2;

// fr -> old (typo/wrong) gloss that was fixed in static_vocab.js. A stored gloss
// is only replaced if it still equals the old one, so edited glosses survive.
const LEGACY_GLOSS = {
  "chute": "veltet / fallet",
  "bordure": "kantvindbryteren / echelon",
  "porte": "døren",
  "faible": "svak",
  "sept": "sju",
  "nuit": "natten",
  "gentil": "snill / vennlig",
  "traverser": "å krysse",
  "horaire": "ruteplanen",
  "correspondance": "forbindelsen / byttet",
  "nuageux": "overskyet",
  "ensoleillé": "solrikt",
  "orageux": "tordenvær",
  "capitaine de route": "lagets vegfører",
  "dérailleur": "girkassetten",
  "bidon": "drikkeboksen / flasken",
  "maillot jaune": "den gule trøya (sammenlagsleder)",
  "étape de montagne": "fjelleetappen",
  "départ": "starten",
  "braquet": "giringen / gjengerforholdet",
  "baroudeur": "friforutgåer / eventyrer",
  "souffrir": "å lide / å kjempe hardt",
  "saumon": "laksenen",
  "anchois": "ansjoserene",
  "ananas": "ananassen",
  "louche": "øsen / suppeskjeen",
  "gratin dauphinois": "potetskinke (gratin)",
  "cidre": "eplesidervinen / cidren",
  "apéritif": "aperitifen",
  "marché aux puces": "loppemarknedet",
  "éclair": "eclairén",
  "tarte tatin": "tarte tatin (epleomvendt kake)",
  "foie gras": "foie gras (gaasselever)",
  "cumin": "spiskummen",
  "cil": "øyvippa",
  "nuque": "nakkeen",
  "nièce": "nieçen",
  "lien": "båndet / forbindelsen",
  "douane": "tollet",
  "décollage": "avgangen / lettingen",
  "complet": "fullt",
  "annulation": "avlysingen / kanselleringen",
  "classe économique": "økonomiclass",
  "rejoindre": "å møte / å komme tilbake til",
  "glacier": "breen / isbrean",
  "golfe": "gulfen / havarmen",
  "canicule": "ekstrem hete / varmbølgen",
  "dégel": "opptøingen",
};

function buildIndex() {
  const idx = new Map();
  for (const section of Object.values(STATIC_VOCAB)) {
    if (!Array.isArray(section)) continue;
    for (const e of section) if (e && e.fr && !idx.has(e.fr)) idx.set(e.fr, e);
  }
  return idx;
}

// Pure. Returns the same array instance when nothing changed.
export function migrateWordPhonetics(words) {
  if (!Array.isArray(words)) return words;
  const idx = buildIndex();
  let changed = false;
  const out = words.map((w) => {
    if (!w || typeof w !== "object" || typeof w.fr !== "string") return w;
    const ref = idx.get(w.fr);
    if (!ref) return w;
    let next = w;
    if (typeof ref.p === "string" && ref.p && w.phonetic !== ref.p) {
      next = { ...next, phonetic: ref.p };
    }
    if (LEGACY_GLOSS[w.fr] !== undefined && w.no === LEGACY_GLOSS[w.fr] && ref.no && ref.no !== w.no) {
      next = { ...next, no: ref.no };
    }
    if (next !== w) changed = true;
    return next;
  });
  return changed ? out : words;
}

const has = (map, key) => !!map && typeof key === "string" && Object.hasOwn(map, key);

function buildGlossIndex() {
  const idx = new Map();
  const all = [...Object.values(STATIC_VOCAB).flat(), ...INTERVIEW_VOCAB];
  for (const e of all) {
    for (const [form, type, gloss] of e.forms || []) idx.set(`${e.fr}|${type}|${form}`, gloss);
  }
  return idx;
}

function fixForms(forms, fx, fr, glosses) {
  if (!Array.isArray(forms)) return forms;
  let changed = false;
  const out = forms.map((f) => {
    if (!Array.isArray(f)) return f;
    const [form, type, gloss] = f;
    const nextForm = has(fx.forms, form) ? fx.forms[form] : form;
    const nextGloss = fx.glosses?.includes(`${type}|${gloss}`) ? glosses.get(`${fr}|${type}|${nextForm}`) ?? gloss : gloss;
    if (nextForm === form && nextGloss === gloss) return f;
    changed = true;
    const next = [...f];
    next[0] = nextForm;
    if (f.length > 2) next[2] = nextGloss;
    return next;
  });
  return changed ? out : forms;
}

// Pure. Returns the same array instance when nothing changed.
export function applyWordFixes(words) {
  if (!Array.isArray(words)) return words;
  const glosses = buildGlossIndex();
  const taken = new Set(words.map((w) => w?.fr));
  let changed = false;
  const out = words.map((w) => {
    if (!w || typeof w !== "object" || !has(WORD_FIXES, w.fr)) return w;
    const fx = WORD_FIXES[w.fr];
    let next = w;
    if (has(fx.no, w.no)) next = { ...next, no: fx.no[w.no] };
    if (has(fx.p, w.phonetic)) next = { ...next, phonetic: fx.p[w.phonetic] };
    // A corrected spelling of the French word, unless the user already has that word.
    let fr = w.fr;
    if (fx.fr && (!fx.fr.whenNo || fx.fr.whenNo.includes(w.no)) && !taken.has(fx.fr.to)) {
      fr = fx.fr.to;
      taken.add(fr);
      next = { ...next, fr };
    }
    const forms = fixForms(w.forms, fx, fr, glosses);
    if (forms !== w.forms) next = { ...next, forms };
    if (next !== w) changed = true;
    return next;
  });
  return changed ? out : words;
}

// Pure. Returns the same array instance when nothing changed.
export function applyCategoryFixes(words) {
  if (!Array.isArray(words)) return words;
  let changed = false;
  const out = words.map((w) => {
    if (!w || typeof w !== "object" || !has(CATEGORY_FIXES, w.fr)) return w;
    const fx = CATEGORY_FIXES[w.fr];
    if (w.cat !== fx.from || (fx.whenGoal && w.goal !== fx.whenGoal)) return w;
    changed = true;
    return { ...w, cat: fx.to };
  });
  return changed ? out : words;
}

export function applyGrammarFixes(words) {
  if (!Array.isArray(words)) return words;
  let changed = false;
  const out = words.map((w) => {
    if (!w || typeof w !== "object" || !has(GRAMMAR_FIXES, w.fr) || !has(GRAMMAR_FIXES[w.fr].p, w.phonetic)) return w;
    changed = true;
    return { ...w, phonetic: GRAMMAR_FIXES[w.fr].p[w.phonetic] };
  });
  return changed ? out : words;
}

// Swiss German words: only Norwegian text (translation and form glosses).
export function applyGermanFixes(words) {
  if (!Array.isArray(words)) return words;
  let changed = false;
  const out = words.map((w) => {
    if (!w || typeof w !== "object") return w;
    let next = w;
    if (has(DE_NO_FIXES, w.fr) && has(DE_NO_FIXES[w.fr], w.no)) next = { ...next, no: DE_NO_FIXES[w.fr][w.no] };
    if (has(DE_FORM_FIXES, w.fr) && Array.isArray(w.forms)) {
      let touched = false;
      const forms = w.forms.map((f) => {
        const key = Array.isArray(f) ? `${f[1]}|${f[2]}` : null;
        if (!has(DE_FORM_FIXES[w.fr], key)) return f;
        touched = true;
        return [f[0], f[1], DE_FORM_FIXES[w.fr][key], ...f.slice(3)];
      });
      if (touched) next = { ...next, forms };
    }
    if (next !== w) changed = true;
    return next;
  });
  return changed ? out : words;
}

function runGermanFormFixMigration(words, { storage, save }) {
  try {
    const done = parseInt(storage.getItem(DE_FORM_FIX_KEY) || "0", 10) || 0;
    if (done >= DE_FORM_FIX_VERSION) return words;
    const migrated = applyGermanFixes(words);
    if (migrated !== words && save) save(migrated);
    storage.setItem(DE_FORM_FIX_KEY, String(DE_FORM_FIX_VERSION));
    return migrated;
  } catch {
    return words;
  }
}

// Runs once per version. Never throws; storage problems just skip the migration.
// The phonetic versions apply to French only; German has its own text fix.
export function runPhoneticMigration(words, { storage = globalThis.localStorage, save, langId = "fr" } = {}) {
  if (!Array.isArray(words)) return words;
  if (langId === "de-CH") return runGermanFormFixMigration(words, { storage, save });
  if (langId !== "fr") return words;
  try {
    const done = parseInt(storage.getItem(PHONETIC_MIGRATION_KEY) || "0", 10) || 0;
    if (done >= PHONETIC_MIGRATION_VERSION) return words;
    const synced = done < 2 ? migrateWordPhonetics(words) : words;
    const fixed = applyWordFixes(synced);
    const migrated = done < 4 ? applyCategoryFixes(fixed) : fixed;
    if (migrated !== words && save) save(migrated);
    storage.setItem(PHONETIC_MIGRATION_KEY, String(PHONETIC_MIGRATION_VERSION));
    return migrated;
  } catch {
    return words;
  }
}

export function runGrammarFixMigration(words, { storage = globalThis.localStorage, save, langId = "fr" } = {}) {
  if (langId !== "fr" || !Array.isArray(words)) return words;
  try {
    const done = parseInt(storage.getItem(GRAMMAR_FIX_KEY) || "0", 10) || 0;
    if (done >= GRAMMAR_FIX_VERSION) return words;
    const migrated = applyGrammarFixes(words);
    if (migrated !== words && save) save(migrated);
    storage.setItem(GRAMMAR_FIX_KEY, String(GRAMMAR_FIX_VERSION));
    return migrated;
  } catch {
    return words;
  }
}
