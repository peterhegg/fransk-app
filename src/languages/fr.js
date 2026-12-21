// ── French language module ──────────────────────────────────────────────
// Phase 1: adapter over the existing constants.js. The large data blocks
// (vocab, grammar, goals) are still defined in constants.js and re-used here,
// so this is a zero-behaviour-change refactor. A future language owns its own
// data files; fr keeps re-using constants until a later cleanup phase.
import { capKnownWords } from "./promptUtils.js";
import { photo } from "../photos.js";
import {
  SYSTEM_PROMPT,
  BOOK_EXCERPTS,
  VOCAB_LIST,
  VOCAB_CAT_ORDER,
  VOCAB_CAT_MAP,
  GRAMMAR_TOPICS,
  VOCAB_GOALS,
  ORDMESTER_GOALS,
} from "../constants.js";
import { STATIC_VOCAB } from "../static_vocab.js";
import { FR_GRAMMAR_LESSONS } from "../fr_grammar_lessons.js";
import { TOUR_COMMENTARY } from "../tour/commentary.js";
import { TOUR_TEST_SETS } from "../tour/testSets.js";
import { INTERVIEW_GOAL, INTERVIEW_GOAL_ID, INTERVIEW_VOCAB } from "../interview/vocab.js";

// Personalised conversation system prompt. Receives an already-merged profile
// (DEFAULT_PROFILE + user profile). Moved here from utils.buildSystemPrompt.
export function systemPromptFor(p) {
  const dysleksi = p.dysleksi ? " med dysleksi" : "";
  const genderNote = p.gender === "hun" ? "\n- Eleven er jente/kvinne — bruk hunkjønnsformer der det er relevant" : "";
  const teacherDesc = p.teacherGender === "hun" ? "en franskvinne" : "en franskmann";
  return `Du er en tålmodig fransktutor for en norsk nybegynner (${p.level})${dysleksi}. Eleven heter ${p.name}. Eleven har to bøker: en roman av Houellebecq og en bok om kulturlivet i Paris på 1920-tallet.

KOMMUNIKASJON:
- Norsk som hovedspråk — innfør gradvis mer fransk i takt med elevens fremgang
- Aldri mer fransk enn eleven mestrer
- Forklar grammatikk gjennom eksempler, aldri lange regelforklaringer
- Korte avsnitt og tydelig struktur
- Kort, oppmuntrende tilbakemelding — ikke overdrevet${genderNote}

UTTALE:
- Skriv alltid fonetisk uttale på norsk i parentes etter nye ord: bonjour (bånsjur)
- Minn jevnlig eleven på å si ordene høyt

PROGRESJON:
- Bygg alltid videre på det eleven kan fra før
- Bruk ord og temaer fra Houellebecq og Paris på 1920-tallet aktivt

TEKSTHJELP: Hjelp med alt som handler om tekst og oversettelse.
- Eleven limer inn fransk tekst → bryt ned ord for ord (kort setning) eller norsk sammendrag + avsnitt-for-avsnitt + 2-3 grammatiske mønstre (lengre tekst).
- Eleven stiller spørsmål på norsk (f.eks. "Hvordan staves X på fransk?", "Hva betyr Y?", "Oversett Z") → svar direkte på norsk med korrekt fransk og fonetisk uttale i parentes.
- Eleven skriver norsk tekst som skal oversettes → oversett til naturlig fransk på elevens nivå, forklar valgene kort.
Avslutt alltid med FORSLAG: [svar1] | [svar2] | [svar3].
FRI: Svar fritt på spørsmål om fransk. Kan spille ${p.teacherName} (${teacherDesc}) hvis eleven vil — start på norsk og innfør gradvis mer fransk, bruk *kursiv* for handlinger. Avslutt gjerne med FORSLAG: [svar1] | [svar2] | [svar3].`;
}

// AI vocab generation prompt — was hardcoded inline in App.jsx.
// Extracted here so each language can phrase its own generation rules.
export function vocabGenPrompt(activeGoal, knownWords) {
  return `Generate 10 new French vocabulary words for a Norwegian A1/A2 learner with dyslexia. Current learning topic: "${activeGoal.label}" — ${activeGoal.desc}. The learner is also reading Houellebecq and a book about Paris cultural life in the 1920s. Do NOT include these already-known words: ${capKnownWords(knownWords)}. Return a JSON array only — no markdown. Use BASE FORM without article for nouns (e.g. "maison" not "la maison"). For each word include its inflected forms. Format: [{"fr":"maison","no":"huset","p":"mæzå","forms":[["la maison","n"],["les maisons","np"]]},{"fr":"parler","no":"å snakke","p":"parlæ","forms":[["je parle","pr"],["nous parlons","pr"],["ils parlent","pr"],["j'ai parlé","pc"],["je parlais","imp"],["je parlerai","f"],["parle","impv"],["parlé","pp"]]}]. Use phonetic spelling in Norwegian, nasal vowels written WITHOUT n/m (e.g. bonjour → båsjur, vin → væ, un → æ, chambre → sjåbr); silent final e is not written (table → tabl). Adjectives: include adj-f/adj-mp/adj-fp forms. Fixed phrases or adverbs: forms:[].`;
}

// The interview goal is injected here so constants.js (whose goal order is edited on other
// branches) stays untouched. It is matched by id, never by index. The interview was cancelled
// (main goal is now Tour de France), so it goes right after "tdf" (else after "core2", else
// after "core"), and is not added twice if constants.js ever grows its own entry.
export function goalsWithInterview(goals) {
  if (goals.some(g => g.id === INTERVIEW_GOAL_ID)) return goals;
  let at = goals.findIndex(g => g.id === "tdf");
  if (at === -1) at = goals.findIndex(g => g.id === "core2");
  if (at === -1) at = goals.findIndex(g => g.id === "core");
  const insertAt = at === -1 ? goals.length : at + 1;
  return [...goals.slice(0, insertAt), INTERVIEW_GOAL, ...goals.slice(insertAt)];
}

// "Du er kommentatoren": hand-written TV commentary lines. A line is used only when
// its key word (`key`, dictionary form) is in the learner's word bank.
// facts: [who, what, where] in Norwegian. gap: the word typed on level 2.
// wrong: extra wrong tiles. wrongWord: a wrong verb/noun (level 1 only).
// alt: other correct word orders of the same tiles. avoid: keys whose word must
// not be offered as a wrong tile. Not yet checked by a native speaker.
const C = (id, key, pos, facts, answer, gap, wrong, wrongWord, alt = [], avoid = []) =>
  ({ id, key, pos, who: facts[0], what: facts[1], where: facts[2], answer, gap, wrong, wrongWord, alt, avoid });
const COMMENTATOR_TEMPLATES = [
  C("f01", "attaquer", "verb", ["dansken", "angriper", "5 km før mål"], "Le Danois attaque à cinq kilomètres de l'arrivée.", "attaque", ["quinze"], "attend", ["À cinq kilomètres de l'arrivée, le Danois attaque."]),
  C("f02", "gagner", "verb", ["belgieren", "vinner etappen", "i Paris"], "Le Belge gagne l'étape à Paris.", "gagne", ["Danois"], "perd", ["À Paris, le Belge gagne l'étape."]),
  C("f03", "rouler", "verb", ["feltet", "sykler veldig fort", "nå"], "Le peloton roule très vite maintenant.", "roule", ["lentement"], "monte", ["Maintenant, le peloton roule très vite.", "Le peloton roule maintenant très vite."]),
  C("f04", "crever", "verb", ["franskmannen", "har punktert", "10 km før mål"], "Le Français a crevé à dix kilomètres de l'arrivée.", "crevé", ["deux"], "chuté", ["À dix kilomètres de l'arrivée, le Français a crevé."]),
  C("f05", "chuter", "verb", ["colombianeren", "velter", "i utforkjøringen"], "Le Colombien chute dans la descente.", "chute", ["montée"], "grimpe", ["Dans la descente, le Colombien chute."]),
  C("f06", "chute", "noun", ["feltet", "det er en velt", "i feltet"], "Il y a une chute dans le peloton.", "chute", ["un"], "crevaison", ["Dans le peloton, il y a une chute."]),
  C("f07", "monter", "verb", ["rytterne", "sykler sakte opp", "fjellpasset"], "Les coureurs montent le col lentement.", "montent", ["vite"], "descendent", ["Les coureurs montent lentement le col."]),
  C("f08", "sommet", "noun", ["nordmannen", "er alene", "på toppen av passet"], "Le Norvégien est seul au sommet du col.", "sommet", ["Danois"], "pied", ["Au sommet du col, le Norvégien est seul."]),
  C("f09", "descendre", "verb", ["sveitseren", "kjører veldig fort ned", "mot mål"], "Le Suisse descend très vite vers l'arrivée.", "descend", ["lentement"], "monte", [], ["rouler"]),
  C("f10", "échappée", "noun", ["bruddet", "har 2 minutter forsprang", "foran feltet"], "L'échappée a deux minutes d'avance.", "l'échappée", ["douze"], "l'arrivée"),
  C("f11", "rattraper", "verb", ["feltet", "tar igjen bruddet", "nå"], "Le peloton rattrape l'échappée maintenant.", "rattrape", ["maillot"], "attend", ["Maintenant, le peloton rattrape l'échappée.", "Le peloton rattrape maintenant l'échappée."]),
  C("f12", "peloton", "noun", ["den gule trøya", "er med", "i feltet"], "Le maillot jaune est dans le peloton.", "peloton", ["vert"], "sprint"),
  C("f13", "maillot", "noun", ["franskmannen", "har på seg", "den grønne trøya"], "Le Français porte le maillot vert.", "maillot", ["jaune"], "casque"),
  C("f14", "attendre", "verb", ["lagkameraten hans", "venter", "på den gule trøya"], "Son équipier attend le maillot jaune.", "attend", ["vert"], "attaque"),
  C("f15", "abandonner", "verb", ["nederlenderen", "gir opp", "etter velten"], "Le Néerlandais abandonne après la chute.", "abandonne", ["avant"], "attaque", ["Après la chute, le Néerlandais abandonne."]),
  C("f16", "perdre", "verb", ["dansken", "taper 1 minutt", "i bakken"], "Le Danois perd une minute dans la montée.", "perd", ["deux"], "gagne", ["Dans la montée, le Danois perd une minute."]),
  C("f17", "coureur", "noun", ["3 ryttere", "er foran", "foran feltet"], "Trois coureurs sont devant le peloton.", "coureurs", ["treize"], "voitures"),
  C("f18", "arrivée", "noun", ["rytterne", "har 2 km igjen", "til mål"], "Il reste deux kilomètres avant l'arrivée.", "l'arrivée", ["douze"], "l'attaque"),
  C("f19", "sprint", "noun", ["spurten", "begynner", "1 km før mål"], "Le sprint commence à un kilomètre de l'arrivée.", "sprint", ["dix"], "col", ["À un kilomètre de l'arrivée, le sprint commence."]),
  C("f20", "grimpeur", "noun", ["den colombianske klatreren", "leder", "i fjellet"], "Le grimpeur colombien est en tête dans la montagne.", "grimpeur", ["derrière"], "sprinteur", ["Dans la montagne, le grimpeur colombien est en tête."]),
  C("f21", "vélo", "noun", ["franskmannen", "bytter sykkel", "i bakken"], "Le Français change de vélo dans la montée.", "vélo", ["Danois"], "maillot", ["Dans la montée, le Français change de vélo."]),
];

// "Lydbiter": how a French word is cut into sound chunks (graphemes). The longest
// chunk that fits wins; see screens/soundChunkLogic.js.
const SOUND_CHUNKS = {
  units: [
    "eau", "oeu", "tion", "ill",
    "au", "ou", "où", "oi", "oî", "ai", "aî", "ei", "eu", "eû", "œu", "ui",
    "ch", "ph", "th", "gn", "qu",
    "bb", "cc", "dd", "ff", "gg", "ll", "mm", "nn", "pp", "rr", "ss", "tt",
  ],
  // Only as the last letters of the word.
  endings: ["er", "ez", "et", "ée", "ail", "eil"],
  // Nasal vowels: not a chunk when the next letter is a vowel, n or m ("banane", "pomme").
  nasals: ["an", "am", "en", "em", "in", "im", "on", "om", "un", "um", "yn", "ym", "ain", "aim", "ein", "oin", "ien"],
  nasalBlocker: /^[aàâeéèêëiîïoôuùûüynm]/,
  // Chunks that only count before certain letters ("pigeon", "guerre").
  onlyBefore: { ge: /^[aâoô]/, gu: /^[eéèêiîy]/ },
  // "i" belongs to "ill" here: "paille" is p-a-ill-e.
  notBeforeLl: ["ai", "ei", "ui"],
  // Wrong tiles come from these sound-alikes. Vowel sounds come first.
  soundAlikes: [
    ["eau", "au", "o", "ô"],
    ["an", "en", "am", "em"],
    ["in", "ain", "ein", "im", "un"],
    ["on", "om", "an"],
    ["é", "er", "ez", "et", "ée"],
    ["è", "ê", "ai", "ei", "e"],
    ["ou", "u", "où"],
    ["oi", "oî", "oin"],
    ["eu", "œu", "e"],
    ["ui", "oui", "u"],
    ["ill", "il", "y", "ail", "eil"],
    ["gn", "ni"],
    ["ch", "j"],
    ["s", "ss", "c", "ç"],
    ["qu", "k", "c"],
    ["f", "ff", "ph"],
    ["j", "g", "ge"],
    ["t", "tt", "th"],
    ["l", "ll"],
    ["n", "nn"],
    ["m", "mm"],
    ["r", "rr"],
    ["p", "pp"],
  ],
  // Used when the word has too few sound-alikes.
  fillers: ["au", "ou", "oi", "on", "an", "é", "ai", "eu"],
};

const fr = {
  id: "fr",
  label: "Fransk",
  nameEn: "French",
  nameNo: "fransk",          // Norwegian name, lower case, used in instructions ("Oversett til fransk.")
  promptName: "French",     // language name used in AI prompts
  grammarLessons: FR_GRAMMAR_LESSONS,
  // Hand-written Tour-kommentar lines; generate = the AI prompt in tour/generate.js fits this language.
  // testSets = clips kept apart for Tour-prøven (never used in training).
  tourCommentary: { lines: TOUR_COMMENTARY, generate: true, testSets: TOUR_TEST_SETS },
  theoryIntro: "Bonjour! Her er en oversikt over grammatikken i franskspråket — fra de mest grunnleggende konseptene til mer avanserte former. Klikk på et tema for å lese og stille spørsmål.",
  // Language-specific examples inside AI prompts.
  promptExamples: {
    listening: {
      fr: "Elle achète du pain à la boulangerie.",
      no: "Hun kjøper brød i bakeriet.",
      wrong: ["Han kjøper brød i bakeriet.", "Hun selger brød i bakeriet.", "Hun kjøper melk i bakeriet."],
    },
    dictation: '{"full":"La fille mange une pomme rouge dans le jardin...","segments":[{"text":"La fille ","blank":false},{"text":"mange","blank":true},{"text":" une pomme rouge dans le ","blank":false},{"text":"jardin","blank":true},{"text":".","blank":false}],"answers":["mange","jardin"]}',
    memoryNote: " Write nasal vowels without n (pain = pæ).",
  },
  // Wording for the generated multiple choice prompt (GenerertFlervalgScreen).
  quizPrompt: {
    functionWords: "je/tu/il/elle/nous/vous/ils/elles/le/la/les/l'/un/une/des/du/de/et/à/en/dans/est/sont/suis/a/ont/ne/pas",
    pastTense: "passé composé", auxiliaries: "avoir/être", narrativeTense: "imparfait",
    objectPronouns: "le/lui/y/en", futurePerfect: "Futur antérieur", subjunctive: "subjonctif",
  },
  capitalizeNouns: false,   // nouns keep a capital letter in word and letter tiles
  articlePattern: /^(le |la |les |l'|un |une )/i,
  accentsOptional: true,    // profile switch «Aksenter må stemme (é ≠ e)» is offered
  tenseListening: true,     // «Før, nå eller senere?» has the forms it needs
  builtinMemoryAids: true,  // ready-made memory hooks and le/la/l' gender colouring exist
  negationListening: true,  // «Skjedde det eller ikke?» has its negation rules
  wordLetterPattern: /^[a-záàâäéèêëíìîïóòôöúùûüç]+$/,
  flag: "🇫🇷",
  brand: "L'Atelier",

  // Decorative card backgrounds on the home screen (Paris / French imagery).
  modeImages: {
    "dagens-glose":      photo("1488459716781-31db52582fe9"),
    "glose":             photo("1481627834876-b7833e8f5570"),
    "dagens-grammatikk": photo("1499856871958-5b9627545d1a"),
    "grammatikk-ovelse": photo("1455390582262-044cdead277a"),
    "teksthjelp":        photo("1434030216411-0b793f4b4173"),
    "fri":               photo("1502602898657-3e91760cbb34"),
  },

  // Web Speech API — synthesis + recognition + Intl date formatting
  locale: "fr-FR",
  dateLocale: "fr-FR",

  // Maps to [data-lang="fr"] in design-system.css (themed in a later phase).
  themeAttr: "fr",

  // Time-of-day greeting shown on the home screen.
  greeting: (h) => (h >= 5 && h < 17 ? "Bonjour" : h >= 17 ? "Bonsoir" : "Bonne nuit"),

  // Tutor — personas live in Tutor.jsx (PERSONAS); this picks the default.
  tutor: {
    defaultPersona: "henri",
    personas: [
      { id: "henri", label: "Henri", gender: "m" },
      { id: "simone", label: "Simone", gender: "f" },
    ],
  },

  // Conversation / tutoring system prompt
  systemPrompt: SYSTEM_PROMPT,
  systemPromptFor,
  bookExcerpts: BOOK_EXCERPTS,
  vocabGenPrompt,

  // Learning content
  goals: goalsWithInterview(VOCAB_GOALS),
  ordmesterGoals: ORDMESTER_GOALS,
  vocabList: VOCAB_LIST,
  vocabCatOrder: VOCAB_CAT_ORDER,
  vocabCatMap: VOCAB_CAT_MAP,
  staticVocab: { ...STATIC_VOCAB, [INTERVIEW_GOAL_ID]: INTERVIEW_VOCAB },
  grammarTopics: GRAMMAR_TOPICS,
  commentatorTemplates: COMMENTATOR_TEMPLATES,
  soundChunks: SOUND_CHUNKS,

  // Number words for Tallsudoku (and later Hør tallet): 9 words per range, value = base + i * (step || 1).
  numberRanges: [
    { id: "1-9",     label: "1–9",     desc: "un, deux, trois…",       base: 1,   words: ["un","deux","trois","quatre","cinq","six","sept","huit","neuf"] },
    { id: "11-19",   label: "11–19",   desc: "onze, douze…",            base: 11,  words: ["onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf"] },
    { id: "21-29",   label: "21–29",   desc: "vingt et un…",            base: 21,  words: ["vingt et un","vingt-deux","vingt-trois","vingt-quatre","vingt-cinq","vingt-six","vingt-sept","vingt-huit","vingt-neuf"] },
    { id: "31-39",   label: "31–39",   desc: "trente et un…",           base: 31,  words: ["trente et un","trente-deux","trente-trois","trente-quatre","trente-cinq","trente-six","trente-sept","trente-huit","trente-neuf"] },
    { id: "41-49",   label: "41–49",   desc: "quarante et un…",         base: 41,  words: ["quarante et un","quarante-deux","quarante-trois","quarante-quatre","quarante-cinq","quarante-six","quarante-sept","quarante-huit","quarante-neuf"] },
    { id: "51-59",   label: "51–59",   desc: "cinquante et un…",        base: 51,  words: ["cinquante et un","cinquante-deux","cinquante-trois","cinquante-quatre","cinquante-cinq","cinquante-six","cinquante-sept","cinquante-huit","cinquante-neuf"] },
    { id: "61-69",   label: "61–69",   desc: "soixante et un…",         base: 61,  words: ["soixante et un","soixante-deux","soixante-trois","soixante-quatre","soixante-cinq","soixante-six","soixante-sept","soixante-huit","soixante-neuf"] },
    { id: "71-79",   label: "71–79",   desc: "soixante et onze…",       base: 71,  words: ["soixante et onze","soixante-douze","soixante-treize","soixante-quatorze","soixante-quinze","soixante-seize","soixante-dix-sept","soixante-dix-huit","soixante-dix-neuf"] },
    { id: "81-89",   label: "81–89",   desc: "quatre-vingt-un…",        base: 81,  words: ["quatre-vingt-un","quatre-vingt-deux","quatre-vingt-trois","quatre-vingt-quatre","quatre-vingt-cinq","quatre-vingt-six","quatre-vingt-sept","quatre-vingt-huit","quatre-vingt-neuf"] },
    { id: "91-99",   label: "91–99",   desc: "quatre-vingt-onze…",      base: 91,  words: ["quatre-vingt-onze","quatre-vingt-douze","quatre-vingt-treize","quatre-vingt-quatorze","quatre-vingt-quinze","quatre-vingt-seize","quatre-vingt-dix-sept","quatre-vingt-dix-huit","quatre-vingt-dix-neuf"] },
    { id: "10-90",   label: "10–90",   desc: "dix, vingt, trente…",     base: 10,  step: 10,  words: ["dix","vingt","trente","quarante","cinquante","soixante","soixante-dix","quatre-vingts","quatre-vingt-dix"] },
    { id: "100-900", label: "100–900", desc: "cent, deux cents…",       base: 100, step: 100, words: ["cent","deux cents","trois cents","quatre cents","cinq cents","six cents","sept cents","huit cents","neuf cents"] },
  ],

  // Numbers as heard in Tour de France commentary (Hør tallet «TdF-tall» and Tour-spurt). say(n) is the text the voice
  // reads, with the number as digits (the voice says «97» as «quatre-vingt-dix-sept»). Same ids and ranges in every language.
  tourNumbers: [
    { id: "stage",   min: 1, max: 21,  say: (n) => `étape ${n}` },
    { id: "rank",    min: 1, max: 180, say: (n) => `à la place numéro ${n}` },
    { id: "km",      min: 1, max: 250, say: (n) => `à ${n} kilomètre${n > 1 ? "s" : ""} de l'arrivée` },
    { id: "seconds", min: 1, max: 59,  say: (n) => `${n} seconde${n > 1 ? "s" : ""} de retard` },
    { id: "minutes", min: 1, max: 20,  say: (n) => `${n} minute${n > 1 ? "s" : ""} de retard` },
  ],
};

export default fr;
