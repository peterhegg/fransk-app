// Standard Norwegian wording for every exercise. One short sentence per task
// type; the same task type uses the same words in every exercise and language.
// {lang} is replaced with the active language's Norwegian name ("fransk",
// "tysk") from the language file. Area leads: reuse these keys, add new ones
// here (one sentence, ends with "." or "?"), never hardcode a language name.
import { langNameNo } from "../../content.js";

export const INSTRUCTIONS = {
  // Translate / recognise
  translateToNorwegian: "Oversett til norsk.",
  translateToTarget: "Oversett til {lang}.",
  chooseTranslation: "Velg riktig oversettelse.",
  writeSentenceTarget: "Skriv setningen på {lang}.",
  copyWord: "Skriv ordet på norsk og på {lang}.",
  // Listen / speak
  listenChoose: "Hør og velg riktig svar.",
  listenWrite: "Hør og skriv det du hører.",
  sayWord: "Si ordet høyt på {lang}.",
  saySentence: "Si setningen høyt på {lang}.",
  // Build / spell
  buildSentence: "Sett ordene i riktig rekkefølge.",
  spellWord: "Sett bokstavene i riktig rekkefølge.",
  buildSentenceIn: "Sett ordene i riktig rekkefølge på {lang}.",
  spellWordIn: "Sett bokstavene i riktig rekkefølge på {lang}.",
  soundChunks: "Sett lydbitene i riktig rekkefølge.",
  ownSentence: "Skriv en kort setning med begge ordene på {lang}.",
  // Commentator
  chooseLevel: "Velg nivå.",
  commentate: "Lag meldingen på {lang}.",
  commentateVerb: "Skriv verbet selv, og lag meldingen på {lang}.",
  commentateNoun: "Skriv substantivet selv, og lag meldingen på {lang}.",
  // Grammar
  chooseArticle: "Velg riktig artikkel.",
  conjugate: "Skriv riktig form av verbet.",
  fillTable: "Fyll inn tabellen.",
  // Recall
  pickCategory: "Velg en kategori.",
  recallWords: "Skriv ord du husker på {lang}.",
  // Games
  sortCategory: "Velg riktig kategori for ordet.",
  matchPairs: "Finn ordene som hører sammen.",
  timedChoose: "Velg riktig ord på {lang} før tiden går ut.",
  listenSpell: "Hør ordet og trykk riktig skrivemåte.",
  guessLetters: "Gjett ordet, én bokstav av gangen.",
  listenNumber: "Hør tallet og tast det inn.",
  tourSprint: "Svar riktig for å komme fram til mål.",
  crossword: "Trykk et hint og skriv ordet.",
  sudokuNumbers: "Fyll inn tallene på {lang}.",
};

// Feedback and buttons: same words everywhere.
export const FEEDBACK_TEXT = {
  correct: "Riktig!",
  close: "Nesten riktig.",
  wrong: "Feil.",
  retry: "Ikke helt. Prøv én gang til.",
  correctOnRetry: "Riktig nå!",
  yourAnswer: "Du svarte:",
  correctAnswer: "Riktig svar:",
};

export const GAME_TEXT = {
  start: "Start",
  record: "Rekord",
  noRecord: "Ingen rekord ennå.",
  newRecord: "Ny rekord!",
  chooseMode: "Velg runde",
  points: "Poeng",
  time: "Tid",
  percent: "Prosent",
  home: "Hjem",
};

// Too few words for a game or exercise. {need} and {have} are filled in.
export const EMPTY_TEXT = {
  title: "For få ord",
  needWords: "Du trenger minst {need} ord for å spille. Nå har du {have}.",
  none: "Du har ingen ord her ennå.",
  needFitting: "Du trenger minst {need} ord som passer i meldingene. Nå har du {have}.",
  needChunkable: "Du trenger minst {need} ord som kan deles i lydbiter. Nå har du {have}.",
  needSingleWords: "Du trenger minst {need} enkeltord. Nå har du {have}.",
  howTo: "Lær nye ord i Dagens gloser, så kommer de hit.",
};

export const ROUND_TEXT = {
  repeatWrong: "Nå kommer ordene du hadde feil.",
};

export const OWN_SENTENCE_TEXT = {
  placeholder: "Skriv setningen på {lang}…",
  checking: "Sjekker…",
  approved: "Godkjent:",
  fixed: "Rettet:",
  rewrite: "Skriv setningen én gang til, riktig.",
  rewritten: "Riktig skrevet!",
  skip: "Hopp over",
  overruled: "Se på forskjellen mellom de to setningene.",
  wordNotSeen: "Jeg finner ikke «{word}» i setningen. Sjekk at du brukte ordet.",
  offline: "Ingen internettforbindelse. Setningen din står her.",
  badReply: "Svaret kunne ikke leses. Prøv igjen.",
};

export const BUTTON_TEXT = {
  check: "Sjekk svar",
  next: "Neste",
  seeResult: "Se resultat",
  finish: "Ferdig",
  back: "Tilbake",
  playAgain: "Spill igjen",
  // Audio buttons: one verb everywhere (docs/gjennomgang/ordliste-grensesnitt.md).
  hear: "Hør",
  hearAgain: "Hør igjen",
  slow: "Sakte",
  hearSlow: "Hør sakte",
  tryAgain: "Prøv igjen",
};

export const GAME_EXIT_TEXT = {
  title: "Vil du avslutte spillet?",
  body: "Runden blir ikke lagret.",
};

export const EXIT_TEXT = {
  title: "Vil du avslutte øvelsen?",
  body: "Svarene du har gitt er lagret.",
  stay: "Fortsett",
  leave: "Avslutt",
};

// Leaving the app from Home (ExitDialog). Norwegian only, no language-specific
// references, so the same dialog works for every language. {tutor} = tutor name.
export const APP_EXIT_PHRASES = [
  "Er du sikker på at du vil avslutte?",
  "Allerede ferdig for i dag?",
  "Vil du virkelig forlate {tutor}?",
  "Vi savner deg allerede!",
  "Sikker? Du var så nær fremgang!",
];

export const RESULT_TEXT = {
  title: "Runden er ferdig!",
  correct: "Riktige",
  wrong: "Feil",
  wrongWords: "Ord du bommet på",
  empty: "Ingen ord å øve på ennå.",
};

export function fillLang(text, lang = langNameNo) {
  return text.replace(/\{lang\}/g, lang || "målspråket");
}

export function instruction(key, lang) {
  const t = INSTRUCTIONS[key];
  if (!t) throw new Error(`Unknown instruction "${key}". Add it to src/components/frame/instructions.js.`);
  return fillLang(t, lang);
}
