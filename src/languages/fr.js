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

const fr = {
  id: "fr",
  label: "Fransk",
  nameEn: "French",
  nameNo: "fransk",          // Norwegian name, lower case, used in instructions ("Oversett til fransk.")
  promptName: "French",     // language name used in AI prompts
  grammarLessons: FR_GRAMMAR_LESSONS,
  // Hand-written Tour-kommentar lines; generate = the AI prompt in tour/generate.js fits this language.
  tourCommentary: { lines: TOUR_COMMENTARY, generate: true },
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
};

export default fr;
