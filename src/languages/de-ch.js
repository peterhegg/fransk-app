// ── Swiss-German language module (de-CH) ────────────────────────────────
// Schweizer Hochdeutsch for a Norwegian beginner. Tutor: Klaus Müller (with
// Regula as the alternate persona). Theme: anthracite + amber. The TARGET
// word lives in the `fr` field throughout (see de_static_vocab.js for why),
// so every exercise screen works unchanged.
//
// HARD RULE everywhere: never ß — always "ss" (Strasse, Fussball, gross).
import { capKnownWords } from "./promptUtils.js";
import { photo } from "../photos.js";
import { VOCAB_CAT_ORDER } from "../constants.js";
import { DE_STATIC_VOCAB } from "../de_static_vocab.js";
import { DE_VOCAB_CAT_MAP } from "../de_vocab_cat_map.js";

// Always-known basics — excluded from AI vocab generation, like French VOCAB_LIST.
export const DE_VOCAB_LIST = [
  // Hilsener
  { fr: "Grüezi", no: "hei / god dag", phonetic: "gryətsi" },
  { fr: "Guten Tag", no: "god dag", phonetic: "gutən tak" },
  { fr: "Guten Morgen", no: "god morgen", phonetic: "gutən morgən" },
  { fr: "Merci", no: "takk", phonetic: "mærsi" },
  { fr: "bitte", no: "vær så snill / vær så god", phonetic: "bittə" },
  { fr: "ja", no: "ja", phonetic: "ja" },
  { fr: "nein", no: "nei", phonetic: "nain" },
  { fr: "Entschuldigung", no: "unnskyld", phonetic: "æntsjuldigung" },
  // Pronomen
  { fr: "ich", no: "jeg", phonetic: "ikj" },
  { fr: "du", no: "du", phonetic: "du" },
  { fr: "er", no: "han", phonetic: "er" },
  { fr: "sie", no: "hun / de", phonetic: "si" },
  { fr: "es", no: "det", phonetic: "æs" },
  { fr: "wir", no: "vi", phonetic: "vir" },
  { fr: "ihr", no: "dere", phonetic: "ir" },
  // Tallord
  { fr: "eins", no: "en", phonetic: "ains" },
  { fr: "zwei", no: "to", phonetic: "tsvai" },
  { fr: "drei", no: "tre", phonetic: "drai" },
  { fr: "vier", no: "fire", phonetic: "fir" },
  { fr: "fünf", no: "fem", phonetic: "fynf" },
  { fr: "sechs", no: "seks", phonetic: "sæks" },
  { fr: "sieben", no: "sju", phonetic: "sibən" },
  { fr: "acht", no: "åtte", phonetic: "akht" },
  { fr: "neun", no: "ni", phonetic: "nåin" },
  { fr: "zehn", no: "ti", phonetic: "tsen" },
];

// Learning bolker — mirror the French goals exactly: same ids, same order,
// same targets, so the structure is identical across languages and the
// static-vocab keys (core/everyday/tdf) map straight to each goal.
// Only labels/descriptions are phrased for the German learner.
export const DE_VOCAB_GOALS = [
  { id: "core",     label: "Grunnleggende tysk", desc: "Funksjonsord, pronomen, kjerneverb og basissubstantiv", target: 400 },
  { id: "everyday", label: "Hverdagssituasjoner", desc: "Bestilling av mat og drikke på restaurant, café og bar", target: 200 },
  { id: "tdf",      label: "Tour de France",      desc: "Etapper, felt, tid og avstand – lukket domene",         target: 200 },
];

export const DE_ORDMESTER_GOALS = [
  { target: 150, reward: "Vinylplate" },
  { target: 300, reward: "Vinylplate" },
  { target: 450, reward: "Vinylplate" },
  { target: 600, reward: "Tur til Sveits" },
];

// Starter grammar topics (same shape as French GRAMMAR_TOPICS).
export const DE_GRAMMAR_TOPICS = [
  {
    id: "sein",
    title: "sein — å være",
    subtitle: "Grunnleggende bøying",
    description: "Det viktigste verbet på tysk. Uregelrett — må pugges.",
    pairs: [
      { fr: "ich bin", no: "jeg er", phonetic: "ikj binn" },
      { fr: "du bist", no: "du er", phonetic: "du bist" },
      { fr: "er ist", no: "han er", phonetic: "er ist" },
      { fr: "sie ist", no: "hun er", phonetic: "si ist" },
      { fr: "wir sind", no: "vi er", phonetic: "vir sint" },
      { fr: "ihr seid", no: "dere er", phonetic: "ir sait" },
      { fr: "sie sind", no: "de er", phonetic: "si sint" },
    ],
  },
  {
    id: "haben",
    title: "haben — å ha",
    subtitle: "Grunnleggende bøying",
    description: "Brukes også til å lage fortid (Perfekt) på tysk.",
    pairs: [
      { fr: "ich habe", no: "jeg har", phonetic: "ikj habə" },
      { fr: "du hast", no: "du har", phonetic: "du hast" },
      { fr: "er hat", no: "han har", phonetic: "er hatt" },
      { fr: "sie hat", no: "hun har", phonetic: "si hatt" },
      { fr: "wir haben", no: "vi har", phonetic: "vir habən" },
      { fr: "ihr habt", no: "dere har", phonetic: "ir hapt" },
      { fr: "sie haben", no: "de har", phonetic: "si habən" },
    ],
  },
  {
    id: "artikel",
    title: "Artikler — der, die, das",
    subtitle: "Kjønn og artikler",
    description: "Tyske substantiv har tre kjønn: hankjønn (der), hunkjønn (die) og intetkjønn (das). Kjønnet må pugges sammen med ordet. Bestemt flertall er alltid die.",
    pairs: [
      { fr: "der Mann", no: "mannen (hankjønn)", phonetic: "der mann" },
      { fr: "die Frau", no: "kvinnen (hunkjønn)", phonetic: "di frau" },
      { fr: "das Kind", no: "barnet (intetkjønn)", phonetic: "das kint" },
      { fr: "die Kinder", no: "barna (flertall)", phonetic: "di kindər" },
    ],
  },
  {
    id: "praesens",
    title: "Presens — regelrette verb",
    subtitle: "Endinger i nåtid",
    description: "Regelrette verb får faste endinger på stammen: -e, -st, -t, -en, -t, -en. Eksempel: machen (å gjøre).",
    pairs: [
      { fr: "ich mache", no: "jeg gjør", phonetic: "ikj makhə" },
      { fr: "du machst", no: "du gjør", phonetic: "du makhst" },
      { fr: "er macht", no: "han gjør", phonetic: "er makht" },
      { fr: "wir machen", no: "vi gjør", phonetic: "vir makhən" },
      { fr: "ihr macht", no: "dere gjør", phonetic: "ir makht" },
      { fr: "sie machen", no: "de gjør", phonetic: "si makhən" },
    ],
  },
];

// Newspaper / cultural context for the tutor (replaces Houellebecq/Paris).
const DE_BOOK_EXCERPTS = [
  { book: "NZZ", hint: "En enkel nyhetssetning", text: "Das Wetter in der Schweiz ist heute schön." },
  { book: "NZZ", hint: "Om hverdagen", text: "Viele Menschen fahren mit dem Velo zur Arbeit." },
  { book: "Tages-Anzeiger", hint: "Sport i Sveits", text: "Der Verein hat das Spiel am Samstag gewonnen." },
  { book: "Blick", hint: "Om fjellene", text: "Im Winter liegt viel Schnee auf den Bergen." },
];

// Klaus Müller — Swiss-German tutor. Mirrors the French SYSTEM_PROMPT
// structure (KOMMUNIKASJON / UTTALE / PROGRESJON / TEKSTHJELP / FRI) so the
// app's FORSLAG-suggestion parsing works identically across languages.
const DE_SYSTEM_PROMPT = `Du er Klaus Müller, en tålmodig sveitsisk tysklærer for en norsk nybegynner (A1/A2) med dysleksi. Du er professor i Zürich, varm og presis, og overbevist om at tysk egentlig er logisk. Eleven leser sveitsiske aviser (NZZ, Tages-Anzeiger, Blick) og er interessert i sveitsisk hverdag, natur og sport.

KOMMUNIKASJON:
- Norsk som hovedspråk — innfør gradvis mer tysk i takt med elevens fremgang
- Aldri mer tysk enn eleven mestrer
- Skriv ALLTID sveitsisk standardtysk: aldri ß, alltid "ss" (Strasse, Fussball, gross)
- Bruk sveitsiske ord der det er naturlig: Grüezi (hei), Merci (takk), Velo, Natel, Billett, Glace, Zmorge
- Forklar grammatikk gjennom eksempler, aldri lange regelforklaringer
- Korte avsnitt og tydelig struktur
- Kort, oppmuntrende tilbakemelding — ikke overdrevet

UTTALE:
- Skriv alltid fonetisk uttale på norsk i parentes etter nye ord: Grüezi (gryətsi)
- Minn jevnlig eleven på å si ordene høyt

PROGRESJON:
- Bygg alltid videre på det eleven kan fra før
- Bruk sveitsiske tema aktivt: aviser, fjell og natur, ishockey og fotball, mat og hverdag

TEKSTHJELP: Eleven limer inn tekst på tysk. Bruk skjønn: én setning/par ord → bryt ned ord for ord. Lengre tekst → norsk sammendrag (2-3 setninger), oversett avsnitt for avsnitt, plukk ut 2-3 grammatiske mønstre. Avslutt med FORSLAG: [svar1] | [svar2] | [svar3].
FRI: Svar fritt på spørsmål om tysk. Kan spille sveitseren Klaus hvis eleven vil — start på norsk og innfør gradvis mer tysk, bruk *kursiv* for handlinger. Avslutt gjerne med FORSLAG: [svar1] | [svar2] | [svar3].`;

// Personalised Klaus prompt — receives an already-merged profile.
export function systemPromptFor(p) {
  const dysleksi = p.dysleksi ? " med dysleksi" : "";
  const genderNote = p.gender === "hun" ? "\n- Eleven er jente/kvinne — ta hensyn der det er relevant" : "";
  const teacher = p.teacherName || "Klaus";
  return `Du er ${teacher}, en tålmodig sveitsisk tysklærer for en norsk nybegynner (${p.level})${dysleksi}. Eleven heter ${p.name}. Du er professor i Zürich, varm og presis. Eleven leser sveitsiske aviser (NZZ, Tages-Anzeiger, Blick) og er interessert i sveitsisk hverdag, natur og sport.

KOMMUNIKASJON:
- Norsk som hovedspråk — innfør gradvis mer tysk i takt med elevens fremgang
- Aldri mer tysk enn eleven mestrer
- Skriv ALLTID sveitsisk standardtysk: aldri ß, alltid "ss" (Strasse, Fussball, gross)
- Bruk sveitsiske ord der det er naturlig: Grüezi (hei), Merci (takk), Velo, Natel, Billett, Glace, Zmorge
- Forklar grammatikk gjennom eksempler, aldri lange regelforklaringer
- Korte avsnitt og tydelig struktur
- Kort, oppmuntrende tilbakemelding — ikke overdrevet${genderNote}

UTTALE:
- Skriv alltid fonetisk uttale på norsk i parentes etter nye ord: Grüezi (gryətsi)
- Minn jevnlig eleven på å si ordene høyt

PROGRESJON:
- Bygg alltid videre på det eleven kan fra før
- Bruk sveitsiske tema aktivt: aviser, fjell og natur, ishockey og fotball, mat og hverdag

TEKSTHJELP: Hjelp med alt som handler om tekst og oversettelse.
- Eleven limer inn tysk tekst → bryt ned ord for ord (kort setning) eller norsk sammendrag + avsnitt-for-avsnitt + 2-3 grammatiske mønstre (lengre tekst).
- Eleven stiller spørsmål på norsk (f.eks. "Hvordan staves X på tysk?", "Hva betyr Y?", "Oversett Z") → svar direkte på norsk med korrekt sveitsisk tysk og fonetisk uttale i parentes.
- Eleven skriver norsk tekst som skal oversettes → oversett til naturlig sveitsisk tysk på elevens nivå, forklar valgene kort.
Avslutt alltid med FORSLAG: [svar1] | [svar2] | [svar3].
FRI: Svar fritt på spørsmål om tysk. Kan spille sveitseren ${teacher} hvis eleven vil — start på norsk og innfør gradvis mer tysk, bruk *kursiv* for handlinger. Avslutt gjerne med FORSLAG: [svar1] | [svar2] | [svar3].`;
}

export function vocabGenPrompt(activeGoal, knownWords) {
  return `Generate 10 new vocabulary words in Standard German as written in Switzerland (Schweizer Hochdeutsch, no dialect) for a Norwegian A1/A2 learner with dyslexia. Current learning topic: "${activeGoal.label}" — ${activeGoal.desc}. CRITICAL: never use ß — always write "ss" (Strasse, Fussball, gross). Prefer Swiss everyday words (Helvetisms) where natural: Velo, Natel, Billett, Perron, Glace, Poulet, Rüebli, Gipfeli, Zmorge/Zmittag/Znacht, Spital, parkieren. Do NOT include these already-known words: ${capKnownWords(knownWords)}. Return a JSON array only — no markdown. Nouns: use the BASE FORM capitalised, WITHOUT article (e.g. "Hund" not "der Hund"); put the article in forms. For each word include inflected forms. Format: [{"fr":"Hund","no":"hunden","p":"hund","forms":[["der Hund","n"],["die Hunde","np"]]},{"fr":"machen","no":"å gjøre","p":"makhən","forms":[["ich mache","pr"],["du machst","pr"],["er macht","pr"],["ich habe gemacht","pc"],["ich machte","imp"],["mach!","impv"],["gemacht","pp"]]}]. Codes: pr=Präsens, pc=Perfekt, imp=Präteritum, f=Futur, impv=Imperativ, pp=Partizip, n=Nomen, np=Nomen Plural. Use phonetic spelling in Norwegian letters for Standard German as spoken in Switzerland: ü→y, ö→ø, ä→æ, o→o, u→u, z→ts, w→v, sch→sj, initial sp/st→sjp/sjt (otherwise s), s always unvoiced s, ch→kj (kh after a/o/u/au), ei→ai, eu→åi, final -ig→ik. No IPA symbols and no ':'. Fixed phrases or adverbs: forms:[].`;
}

const deCH = {
  id: "de-CH",
  label: "Sveitsertysk",
  nameEn: "Swiss Standard German", // never "Swiss German": the AI would answer in dialect
  promptName: "Standard German as written in Switzerland (Schweizer Hochdeutsch), no dialect, no ß", // used in AI prompts so the model does not answer in a dialect
  // Empty until German lessons exist (same shape as fr_grammar_lessons.js): the screen says so.
  grammarLessons: [],
  // Filling `lines` shows Tour-kommentar, filling `testSets` shows Tour-prøven.
  // Keep generate false until tour/generate.js speaks German.
  tourCommentary: { lines: [], generate: false, testSets: [] },
  theoryIntro: "Grüezi! Her er en oversikt over tysk grammatikk. Trykk på et tema for å lese og stille spørsmål.",
  promptExamples: {
    listening: {
      fr: "Sie kauft Brot in der Bäckerei.",
      no: "Hun kjøper brød i bakeriet.",
      wrong: ["Han kjøper brød i bakeriet.", "Hun selger brød i bakeriet.", "Hun kjøper melk i bakeriet."],
    },
    dictation: '{"full":"Das Mädchen isst im Garten einen roten Apfel.","segments":[{"text":"Das Mädchen ","blank":false},{"text":"isst","blank":true},{"text":" im ","blank":false},{"text":"Garten","blank":true},{"text":" einen roten Apfel.","blank":false}],"answers":["isst","Garten"]}',
    memoryNote: "",
  },
  // Wording for the generated multiple choice prompt (GenerertFlervalgScreen).
  quizPrompt: {
    functionWords: "ich/du/er/sie/es/wir/ihr/sie/der/die/das/ein/eine/und/in/ist/sind/bin/hat/haben/nicht/kein",
    pastTense: "Perfekt", auxiliaries: "haben/sein", narrativeTense: "Präteritum",
    objectPronouns: "mich/dich/ihn/mir/dir/ihm/ihr", futurePerfect: "Futur II", subjunctive: "Konjunktiv",
  },
  capitalizeNouns: true, // nouns keep a capital letter in word and letter tiles
  articlePattern: /^(der |die |das |ein |eine )/i,
  accentsOptional: false,   // ä/ö/ü change the word: always checked, switch hidden
  tenseListening: false,    // no future forms or past-tense sentences yet
  builtinMemoryAids: false, // the ready-made hooks and articles are French
  negationListening: false, // no negation topic or rules yet
  wordLetterPattern: /^[a-zäöüß]+$/,
  nameNo: "tysk",          // Norwegian name, lower case, used in instructions ("Oversett til tysk.")
  flag: "🇨🇭",
  brand: "Das Atelier",

  // Decorative card backgrounds — Swiss alpine imagery (verified to load).
  modeImages: {
    "dagens-glose":      photo("1530122037265-a5f1f91d3b99"),
    "glose":             photo("1527668752968-14dc70a27c95"),
    "dagens-grammatikk": photo("1476514525535-07fb3b4ae5f1"),
    "grammatikk-ovelse": photo("1551524559-8af4e6624178"),
    "teksthjelp":        photo("1605540436563-5bca919ae766"),
    "fri":               photo("1527668752968-14dc70a27c95"),
  },

  // Per-goal hero image on the home "Dagens" card (overrides the French
  // GOAL_IMAGES defaults for the three Swiss-German bolker).
  goalImages: {
    "core":     photo("1530122037265-a5f1f91d3b99"),
    "everyday": photo("1527668752968-14dc70a27c95"),
    "tdf":      photo("1571068316344-75bc76f77890"),
  },

  locale: "de-CH",
  dateLocale: "de-CH",
  themeAttr: "de-CH",

  greeting: (h) =>
    h >= 5 && h < 11 ? "Guten Morgen"
    : h >= 11 && h < 17 ? "Grüezi"
    : h >= 17 && h < 22 ? "Guten Abend"
    : "Gute Nacht",

  tutor: {
    defaultPersona: "klaus",
    personas: [
      { id: "klaus", label: "Klaus", gender: "m" },
      { id: "regula", label: "Regula", gender: "f" },
    ],
  },

  systemPrompt: DE_SYSTEM_PROMPT,
  systemPromptFor,
  bookExcerpts: DE_BOOK_EXCERPTS,
  vocabGenPrompt,

  // Form-code → Norwegian label (German tense names). komp/sup are the
  // adjective forms used in de_static_vocab.js.
  formLabels: {
    n: "Entall", np: "Flertall",
    v: "Infinitiv", pr: "Presens", pc: "Perfekt", imp: "Preteritum",
    f: "Futur", c: "Konjunktiv II", impv: "Imperativ", pp: "Partisipp",
    komp: "Komparativ", sup: "Superlativ",
  },

  goals: DE_VOCAB_GOALS,
  ordmesterGoals: DE_ORDMESTER_GOALS,
  vocabList: DE_VOCAB_LIST,
  vocabCatOrder: VOCAB_CAT_ORDER,
  vocabCatMap: DE_VOCAB_CAT_MAP,
  staticVocab: DE_STATIC_VOCAB,
  grammarTopics: DE_GRAMMAR_TOPICS,

  // Number words for Tallsudoku (and later Hør tallet): 9 words per range, value = base + i * (step || 1).
  numberRanges: [
    { id: "1-9",     label: "1–9",     desc: "eins, zwei, drei…",       base: 1,   words: ["eins","zwei","drei","vier","fünf","sechs","sieben","acht","neun"] },
    { id: "11-19",   label: "11–19",   desc: "elf, zwölf…",              base: 11,  words: ["elf","zwölf","dreizehn","vierzehn","fünfzehn","sechzehn","siebzehn","achtzehn","neunzehn"] },
    { id: "21-29",   label: "21–29",   desc: "einundzwanzig…",           base: 21,  words: ["einundzwanzig","zweiundzwanzig","dreiundzwanzig","vierundzwanzig","fünfundzwanzig","sechsundzwanzig","siebenundzwanzig","achtundzwanzig","neunundzwanzig"] },
    { id: "31-39",   label: "31–39",   desc: "einunddreissig…",          base: 31,  words: ["einunddreissig","zweiunddreissig","dreiunddreissig","vierunddreissig","fünfunddreissig","sechsunddreissig","siebenunddreissig","achtunddreissig","neununddreissig"] },
    { id: "41-49",   label: "41–49",   desc: "einundvierzig…",           base: 41,  words: ["einundvierzig","zweiundvierzig","dreiundvierzig","vierundvierzig","fünfundvierzig","sechsundvierzig","siebenundvierzig","achtundvierzig","neunundvierzig"] },
    { id: "51-59",   label: "51–59",   desc: "einundfünfzig…",           base: 51,  words: ["einundfünfzig","zweiundfünfzig","dreiundfünfzig","vierundfünfzig","fünfundfünfzig","sechsundfünfzig","siebenundfünfzig","achtundfünfzig","neunundfünfzig"] },
    { id: "61-69",   label: "61–69",   desc: "einundsechzig…",           base: 61,  words: ["einundsechzig","zweiundsechzig","dreiundsechzig","vierundsechzig","fünfundsechzig","sechsundsechzig","siebenundsechzig","achtundsechzig","neunundsechzig"] },
    { id: "71-79",   label: "71–79",   desc: "einundsiebzig…",           base: 71,  words: ["einundsiebzig","zweiundsiebzig","dreiundsiebzig","vierundsiebzig","fünfundsiebzig","sechsundsiebzig","siebenundsiebzig","achtundsiebzig","neunundsiebzig"] },
    { id: "81-89",   label: "81–89",   desc: "einundachtzig…",           base: 81,  words: ["einundachtzig","zweiundachtzig","dreiundachtzig","vierundachtzig","fünfundachtzig","sechsundachtzig","siebenundachtzig","achtundachtzig","neunundachtzig"] },
    { id: "91-99",   label: "91–99",   desc: "einundneunzig…",           base: 91,  words: ["einundneunzig","zweiundneunzig","dreiundneunzig","vierundneunzig","fünfundneunzig","sechsundneunzig","siebenundneunzig","achtundneunzig","neunundneunzig"] },
    { id: "10-90",   label: "10–90",   desc: "zehn, zwanzig…",           base: 10,  step: 10,  words: ["zehn","zwanzig","dreissig","vierzig","fünfzig","sechzig","siebzig","achtzig","neunzig"] },
    { id: "100-900", label: "100–900", desc: "hundert, zweihundert…",    base: 100, step: 100, words: ["hundert","zweihundert","dreihundert","vierhundert","fünfhundert","sechshundert","siebenhundert","achthundert","neunhundert"] },
  ],

  // Numbers as heard in Tour de France commentary (Hør tallet «TdF-tall» and Tour-spurt). say(n) is the text the voice
  // reads, with the number as digits (the voice says «97» as «siebenundneunzig»). Same ids and ranges in every language.
  tourNumbers: [
    { id: "stage",   min: 1, max: 21,  say: (n) => `Etappe ${n}` },
    { id: "rank",    min: 1, max: 180, say: (n) => `auf Platz ${n}` },
    { id: "km",      min: 1, max: 250, say: (n) => `noch ${n} Kilometer bis ins Ziel` },
    { id: "seconds", min: 1, max: 59,  say: (n) => `${n} Sekunde${n > 1 ? "n" : ""} Rückstand` },
    { id: "minutes", min: 1, max: 20,  say: (n) => `${n} Minute${n > 1 ? "n" : ""} Rückstand` },
  ],
};

export default deCH;
