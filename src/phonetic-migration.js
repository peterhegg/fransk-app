// One-time migration of stored learned words to the current phonetic style
// (docs/fonetikk-stil.md). Only `phonetic` is rewritten, plus `no` when it still
// holds a known old typo. Points, level, due dates and history are never touched.
// Words not in STATIC_VOCAB (user/AI-generated) are left alone.
import { STATIC_VOCAB } from "./static_vocab.js";

export const PHONETIC_MIGRATION_KEY = "fransk-phonetic-migration";
export const PHONETIC_MIGRATION_VERSION = 2;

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

// Runs once per version. Never throws; storage problems just skip the migration.
// French only: STATIC_VOCAB holds French entries.
export function runPhoneticMigration(words, { storage = globalThis.localStorage, save, langId = "fr" } = {}) {
  if (langId !== "fr" || !Array.isArray(words)) return words;
  try {
    const done = parseInt(storage.getItem(PHONETIC_MIGRATION_KEY) || "0", 10);
    if (done >= PHONETIC_MIGRATION_VERSION) return words;
    const migrated = migrateWordPhonetics(words);
    if (migrated !== words && save) save(migrated);
    storage.setItem(PHONETIC_MIGRATION_KEY, String(PHONETIC_MIGRATION_VERSION));
    return migrated;
  } catch {
    return words;
  }
}
