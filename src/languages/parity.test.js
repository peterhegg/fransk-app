// @vitest-environment node
// Language parity: French and Swiss German (and any future language) must offer
// the same structure, the same exercises and the same UI. A failure here names
// the language, the key and what to do. Template for a new language:
// docs/gjennomgang/NYTT-SPRAK.md.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGES, DEFAULT_LANG } from "./index.js";
import { VOCAB_EXERCISES, SENTENCE_GRAMMAR_EXERCISES, GAME_EXERCISES, CONVERSATION_CHOICES, SKILL_ROWS } from "../exercises.jsx";
import { DEFAULT_PROFILE } from "../utils.jsx";

const SRC = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(SRC, p), "utf8");
const langs = Object.entries(LANGUAGES);

// ── The contract every language file must fulfil ──────────────────────────
const isStr = v => typeof v === "string" && v.trim().length > 0;
const isFn = v => typeof v === "function";
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const isArr = v => Array.isArray(v) && v.length > 0;
const isBool = v => typeof v === "boolean";
const isRegExp = v => v instanceof RegExp;
export const REQUIRED = {
  id: isStr, label: isStr, nameEn: isStr, nameNo: isStr, flag: isStr, brand: isStr,
  locale: isStr, dateLocale: isStr, themeAttr: isStr,
  greeting: isFn, tutor: isObj, modeImages: isObj,
  systemPrompt: isStr, systemPromptFor: isFn, bookExcerpts: isArr, vocabGenPrompt: isFn,
  goals: isArr, ordmesterGoals: isArr, vocabList: isArr, vocabCatOrder: isArr, vocabCatMap: isObj,
  staticVocab: isObj, grammarTopics: isArr, numberRanges: isArr, tourNumbers: isArr, promptName: isStr, quizPrompt: isObj,
  capitalizeNouns: isBool, accentsOptional: isBool, builtinMemoryAids: isBool, tenseListening: isBool, negationListening: isBool, grammarLessons: Array.isArray, tourCommentary: isObj, theoryIntro: isStr, promptExamples: isObj, articlePattern: isRegExp, wordLetterPattern: isRegExp,
};
// Allowed to be missing: the screens have a fallback.
export const OPTIONAL = {
  formLabels: "FormExerciseScreen/BoyningsTabellScreen faller tilbake til egne etiketter",
  goalImages: "HomeScreen faller tilbake til GOAL_IMAGES",
  commentatorTemplates: "bare fransk har maler; «Du er kommentatoren» er skjult ellers (langs i exercises.jsx)",
  soundChunks: "bare fransk har lydbiter; «Lydbiter» er skjult ellers (langs i exercises.jsx)",
};
// Goals every language must have (the Tour de France main goal included).
const SHARED_GOALS = ["core", "everyday", "tdf"];
const MODE_IMAGE_KEYS = ["dagens-glose", "glose", "dagens-grammatikk", "grammatikk-ovelse", "teksthjelp", "fri"];
// Exercises that exist in only some languages, on purpose.
// tour-kommentar: follows the language files, shown where hand-written lines exist.
// kommentator: the fact cards and sentences are hand-written French only.
// lydbiter: only French has sound chunk data (the learner does not study German).
const LANGUAGE_ONLY = {
  // Follows the tenseListening switch in the language files.
  "for-naa-senere": ["fr"],
  // Follows the negationListening switch in the language files.
  "skjedde-det": ["fr"],
  intervju: ["fr"],
  "tour-kommentar": Object.keys(LANGUAGES).filter(id => LANGUAGES[id].tourCommentary.lines.length),
  // tour-prove: shown where reserved test clips exist.
  "tour-prove": Object.keys(LANGUAGES).filter(id => LANGUAGES[id].tourCommentary.testSets.length),
  kommentator: ["fr"],
  lydbiter: ["fr"],
};

describe.each(langs)("språkfil %s", (id, L) => {
  it("har alle påkrevde felt med riktig type", () => {
    for (const [key, check] of Object.entries(REQUIRED)) {
      expect(check(L[key]), `${id}: feltet «${key}» mangler eller har feil type i src/languages/. Se NYTT-SPRAK.md.`).toBe(true);
    }
  });
  it("har ingen ukjente felt", () => {
    const extra = Object.keys(L).filter(k => !(k in REQUIRED) && !(k in OPTIONAL));
    expect(extra, `${id}: ukjente felt ${extra.join(", ")}. Legg dem i alle språk og i REQUIRED/OPTIONAL i parity.test.js.`).toEqual([]);
  });
  it("har id, locale og tema som henger sammen", () => {
    expect(L.id, `${id}: id må være lik nøkkelen i LANGUAGES`).toBe(id);
    expect(L.locale, `${id}: locale må se ut som «fr-FR»/«de-CH»`).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    expect(L.nameNo, `${id}: nameNo skal være norsk språknavn med liten forbokstav`).toMatch(/^[a-zæøå]+$/);
    if (id !== DEFAULT_LANG) {
      const css = read("design-system.css");
      expect(css.includes(`[data-lang="${L.themeAttr}"] {`), `${id}: lys fargeprofil [data-lang="${L.themeAttr}"] mangler i design-system.css`).toBe(true);
      expect(css.includes(`[data-lang="${L.themeAttr}"][data-theme="dark"] {`), `${id}: mørk fargeprofil mangler i design-system.css`).toBe(true);
    }
  });
  it("har to lærere (én mann, én kvinne) og en gyldig standardlærer", () => {
    const p = L.tutor.personas || [];
    expect(p.map(x => x.gender).sort(), `${id}: tutor.personas skal ha én «m» og én «f»`).toEqual(["f", "m"]);
    expect(p.some(x => x.id === L.tutor.defaultPersona), `${id}: tutor.defaultPersona finnes ikke i personas`).toBe(true);
  });
  it("har felles mål og ordlister med riktig form", () => {
    const ids = L.goals.map(g => g.id);
    expect(new Set(ids).size, `${id}: dupliserte mål-id-er`).toBe(ids.length);
    for (const g of SHARED_GOALS) expect(ids, `${id}: mangler felles mål «${g}»`).toContain(g);
    for (const g of L.goals) expect(isStr(g.label) && isStr(g.desc) && g.target > 0, `${id}: mål ${g.id} trenger label, desc og target`).toBe(true);
    for (const k of Object.keys(L.staticVocab)) expect(ids, `${id}: staticVocab["${k}"] har ikke et mål med samme id`).toContain(k);
    for (const w of [...L.vocabList, ...Object.values(L.staticVocab).flat()]) {
      expect(isStr(w.fr) && isStr(w.no), `${id}: ord uten fr/no: ${JSON.stringify(w).slice(0, 80)}`).toBe(true);
    }
  });
  it("har grammatikktemaer med eksempelpar", () => {
    for (const t of L.grammarTopics) {
      expect(isStr(t.id) && isStr(t.title) && isStr(t.description) && isArr(t.pairs), `${id}: grammatikktema ${t.id} mangler id/title/description/pairs`).toBe(true);
      for (const p of t.pairs) expect(isStr(p.fr) && isStr(p.no), `${id}: tema ${t.id} har et par uten fr/no`).toBe(true);
    }
  });
  it("har tallsetninger til Tour de France-spillene med riktig form", () => {
    const ids = L.tourNumbers.map(t => t.id);
    expect(new Set(ids).size, `${id}: dupliserte id-er i tourNumbers`).toBe(ids.length);
    for (const t of L.tourNumbers) {
      expect(isStr(t.id) && Number.isInteger(t.min) && Number.isInteger(t.max) && t.min >= 1 && t.max > t.min && isFn(t.say), `${id}: tourNumbers «${t.id}» trenger id, min, max og say(n)`).toBe(true);
      for (const n of [t.min, t.max]) {
        const text = t.say(n);
        expect(isStr(text) && text.includes(String(n)), `${id}: tourNumbers «${t.id}».say(${n}) skal gi tekst med tallet som sifre`).toBe(true);
        expect(text.includes("ß"), `${id}: tourNumbers «${t.id}» skal bruke «ss», aldri «ß»`).toBe(false);
      }
    }
    const first = LANGUAGES[DEFAULT_LANG].tourNumbers.map(t => [t.id, t.min, t.max]);
    expect(L.tourNumbers.map(t => [t.id, t.min, t.max]), `${id}: tourNumbers skal ha samme id-er og tallområder som ${DEFAULT_LANG}`).toEqual(first);
  });
  it("har bilder for de faste hjem-kortene", () => {
    for (const k of MODE_IMAGE_KEYS) expect(isStr(L.modeImages[k]), `${id}: modeImages["${k}"] mangler`).toBe(true);
  });
  it("lager tekst fra funksjonene", () => {
    for (let h = 0; h < 24; h++) expect(isStr(L.greeting(h)), `${id}: greeting(${h}) gir ikke tekst`).toBe(true);
    expect(isStr(L.systemPromptFor({ ...DEFAULT_PROFILE, name: "Test" })), `${id}: systemPromptFor gir ikke tekst`).toBe(true);
    expect(isStr(L.vocabGenPrompt(L.goals[0], [])), `${id}: vocabGenPrompt gir ikke tekst`).toBe(true);
  });
});

describe("fransk og tysk har samme oppsett", () => {
  it("har de samme feltene", () => {
    const keysets = langs.map(([id, L]) => [id, new Set(Object.keys(L).filter(k => !(k in OPTIONAL)))]);
    for (const [idA, a] of keysets) for (const [idB, b] of keysets) {
      const missing = [...a].filter(k => !b.has(k));
      expect(missing, `${idB} mangler ${missing.join(", ")} som ${idA} har`).toEqual([]);
    }
  });
  it("har samme kategorirekkefølge", () => {
    const [[, first], ...rest] = langs;
    for (const [id, L] of rest) expect(L.vocabCatOrder, `${id}: vocabCatOrder avviker fra ${first.id}`).toEqual(first.vocabCatOrder);
  });
});

describe("øvelsesregisteret", () => {
  const all = [...VOCAB_EXERCISES, ...SENTENCE_GRAMMAR_EXERCISES, ...GAME_EXERCISES, ...CONVERSATION_CHOICES];
  it("tilbyr de samme øvelsene på alle språk, unntatt de som er merket", () => {
    for (const e of all) {
      const declared = e.langs || null;
      expect(declared, `Øvelsen «${e.id}» er begrenset til ${declared} uten å stå i LANGUAGE_ONLY i parity.test.js`).toEqual(LANGUAGE_ONLY[e.id] || null);
      for (const l of declared || []) expect(Object.keys(LANGUAGES), `«${e.id}»: ukjent språk ${l}`).toContain(l);
    }
  });
  it("viser ikke «Lydbiter» på tysk", () => {
    const listed = SKILL_ROWS.flatMap(r => r.items).filter(i => !i.langs || i.langs.includes("de-CH")).map(i => i.id);
    expect(listed).not.toContain("lydbiter");
    expect(listed).toContain("ordstokken");
  });
  it("viser alle øvelser i Øv-fanen på alle språk", () => {
    const shown = new Set(SKILL_ROWS.flatMap(r => r.items.map(i => i.id)));
    for (const e of [...VOCAB_EXERCISES, ...SENTENCE_GRAMMAR_EXERCISES, ...GAME_EXERCISES]) {
      expect(shown.has(e.id), `«${e.id}» finnes i registeret, men ikke i SKILL_ROWS`).toBe(true);
    }
  });
});

// ── Code must not branch on language outside these known places ─────────
// Each entry: file → why. Remove the entry when the branch is gone.
export const KNOWN_LANGUAGE_BRANCHES = {
  "phonetic-migration.js": "migrering av franske lydskrifter (gjelder bare gamle franske data)",
  "utils.jsx": "franske artikkel-hjelpere og fransk ordbank-migrering; aksentregel",
  "App.jsx": "MANGEL: Dagens økt er bare på for fransk (useDagensOkt enabled, okt-prop)",
  "screens/OvelserScreen.jsx": "MANGEL: anbefalinger for uttale/intervju bare på fransk",
};
const BRANCH = /(langId|langCode|loadActiveLangId\(\)|lang\.id|getActiveLang\(\)\.id)\s*[!=]==\s*["'](fr|de-CH)["']|["'](fr|de-CH)["']\s*[!=]==\s*(langId|langCode)/;

function sourceFiles(dir = SRC) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(jsx?)$/.test(name) && !/\.test\.jsx?$/.test(name) ? [relative(SRC, p)] : [];
  });
}

describe("én felles kode for alle språk", () => {
  const files = sourceFiles().filter(f => !f.startsWith("languages/"));
  it("har ingen nye språkgrener (if fransk … else tysk)", () => {
    const found = files.filter(f => read(f).split("\n").some(l => BRANCH.test(l)));
    const unknown = found.filter(f => !(f in KNOWN_LANGUAGE_BRANCHES));
    expect(unknown, `Språkgren funnet i ${unknown.join(", ")}. Flytt det som skiller språkene til språkfilen (src/languages/*.js).`).toEqual([]);
    const gone = Object.keys(KNOWN_LANGUAGE_BRANCHES).filter(f => !found.includes(f));
    expect(gone, `Fjern ${gone.join(", ")} fra KNOWN_LANGUAGE_BRANCHES: grenen er borte.`).toEqual([]);
  });

  // Hardcoded "fransk" in screens/components: may only go down. When you fix
  // a file, lower its number here (0 = remove the line).
  const FRENCH_TEXT_CEILING = {
    "App.jsx": 10, "exercises.jsx": 5,
    "components/DagensExerciseScreen.jsx": 2, "components/PronunciationCoach.jsx": 1,
    "components/StreakTaptModal.jsx": 1, "components/WordDetailModal.jsx": 1,
    "screens/ChatScreen.jsx": 5, "screens/DagensRettelseScreen.jsx": 7,
    "screens/FormExerciseScreen.jsx": 1,  "screens/InterviewScreen.jsx": 2,
    "screens/KryssordScreen.jsx": 1, 
    
    "screens/WordsScreen.jsx": 2,
  };
  const countFrench = (f) => read(f).split("\n")
    .filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l))
    .flatMap(l => l.match(/[Ff]ransk[a-zæøå]*(?!-)/g) || []).length;
  it("får ikke mer hardkodet «fransk» i skjermer (bruk langNameNo fra content.js)", () => {
    const ui = files.filter(f => /^(App\.jsx|exercises\.jsx|screens\/|components\/)/.test(f));
    for (const f of ui) {
      const n = countFrench(f);
      const max = FRENCH_TEXT_CEILING[f] ?? 0;
      expect(n, `${f}: ${n} × «fransk» i koden, taket er ${max}. Hent språknavnet fra langNameNo / instruction("…").`).toBeLessThanOrEqual(max);
    }
  });
});
