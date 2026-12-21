// Shared exercise catalog for the Øv hub (OvelserScreen) and Snakk hub (SnakkScreen).
// Grouped by the skill the learner practices, not by technical type.
// Every id maps to a screen via the onStart() dispatcher in App.jsx — unchanged here.
import { IcoGrid, IcoSwap, IcoList, IcoMic as IcoMicSvg, IcoPen, IcoChat as IcoChatSvg, IcoSpeak, IcoArrow, IcoFlame } from "./components/Icons.jsx";
import { MASTERY_LABELS } from "./constants.js";
import { photo } from "./photos.js";
import { LANGUAGES } from "./languages/index.js";

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// ① Gloser — vocabulary
export const VOCAB_EXERCISES = [
  { id: "glose",           label: "Gloseøvelse",     sub: "Glosekort med repetisjon",        Icon: IcoGrid },
  { id: "ordoversettelse", label: "Ordoversettelse", sub: "Skriv oversettelse, begge veier", Icon: IcoSwap },
  { id: "flervalg",        label: "Flervalg",        sub: "Velg riktig ord",                Icon: IcoList },
  { id: "tom-hodet",       label: "Tøm hodet",       sub: "Skriv ordene du husker",          Icon: IcoList },
  { id: "si-ordet",        label: "Si ordet",        sub: "Hør og øv på uttalen",            Icon: IcoMicSvg },
  { id: "glose-tier-0",    label: `Øv: ${cap(MASTERY_LABELS[0])}`,                             sub: "Kun ord du ikke har lært ennå",          Icon: IcoGrid },
  { id: "glose-tier-1-2",  label: `Øv: ${cap(MASTERY_LABELS[1])} – ${cap(MASTERY_LABELS[2])}`, sub: "Ord du kjenner litt, men ikke behersker", Icon: IcoGrid },
  { id: "glose-tier-3-4",  label: `Øv: ${cap(MASTERY_LABELS[3])} – ${cap(MASTERY_LABELS[4])}`, sub: "Ord du kan godt — vedlikehold og mestre", Icon: IcoGrid },
];

// ② Setninger & grammatikk — production + rules
export const SENTENCE_GRAMMAR_EXERCISES = [
  { id: "grammatikk-teori",      label: "Grammatikkteori",       sub: "Lær teorien bak reglene",            Icon: IcoArrow },
  { id: "grammatikk-ovelse",     label: "Grammatikkøvelse",      sub: "Repeter lærte regler",               Icon: IcoPen },
  { id: "artikkel-ovelse",       label: "Artikkeltest",          sub: "Velg riktig artikkel",              Icon: IcoPen },
  { id: "bøying-ovelse",         label: "Bøyingstest",           sub: "Skriv riktig bøyingsform",           Icon: IcoPen },
  { id: "for-naa-senere",        label: "Før, nå eller senere?",  sub: "Hør verbet og si når det skjer",     Icon: IcoMicSvg, langs: Object.keys(LANGUAGES).filter(id => LANGUAGES[id].tenseListening) },
  { id: "en-eller-flere",        label: "Én eller flere?",       sub: "Hør ordet: én eller flere",          Icon: IcoMicSvg },
  { id: "skjedde-det",           label: "Skjedde det eller ikke?", sub: "Hør ja eller nei, bygg med ne og pas", Icon: IcoMicSvg, langs: Object.keys(LANGUAGES).filter(id => LANGUAGES[id].negationListening) },
  { id: "boyningstabell",        label: "Bøyningstabellen",      sub: "Lær og test hele paradigmet",        Icon: IcoList },
  { id: "oversett-grammatikken", label: "Oversett grammatikken", sub: "Skriv oversettelse av grammatikk",   Icon: IcoSwap },
  { id: "grammatikk-flervalg",   label: "Grammatikkflervalg",    sub: "Flervalg på grammatikk",             Icon: IcoList },
  { id: "oversett-setningen",    label: "Oversett setningen",    sub: "AI lager setninger fra ordbanken",   Icon: IcoSwap },
  { id: "generert-flervalg",     label: "Generert flervalg",     sub: "AI lager flervalg, begge retninger", Icon: IcoList },
  { id: "si-setningen",          label: "Si setningen!",         sub: "Hør og si hele setningen høyt",      Icon: IcoMicSvg },
  { id: "bygg-setningen",        label: "Bygg setningen",        sub: "Sett ordene i riktig rekkefølge",    Icon: IcoPen },
  { id: "kommentator",           label: "Du er kommentatoren",   sub: "Lag TV-meldingen selv",              Icon: IcoPen, langs: Object.keys(LANGUAGES).filter(id => LANGUAGES[id].commentatorTemplates) },
  { id: "lydbiter",              label: "Lydbiter",              sub: "Hør ordet, bygg det med lyder",      Icon: IcoPen, langs: Object.keys(LANGUAGES).filter(id => LANGUAGES[id].soundChunks) },
  { id: "egen-setning",          label: "Min egen setning",       sub: "Skriv med to ord, få rettelse",      Icon: IcoPen },
  { id: "historiediktat",        label: "Historiediktat",        sub: "Hør historien, fyll inn ordene",     Icon: IcoMicSvg },
  { id: "tour-kommentar",        label: "Tour-kommentar",        sub: "Hør sykkelkommentar, svar på norsk", Icon: IcoMicSvg, langs: Object.keys(LANGUAGES).filter(id => LANGUAGES[id].tourCommentary.lines.length) },
  { id: "tour-prove",            label: "Tour-prøven",           sub: "10 nye klipp i TV-tempo",            Icon: IcoMicSvg, langs: Object.keys(LANGUAGES).filter(id => LANGUAGES[id].tourCommentary.testSets.length) },
];

// ③ Spill — playful drilling
export const GAME_EXERCISES = [
  { id: "memory-match",      label: "Memory",          sub: "Finn ordparene — 8 par",           Icon: IcoGrid },
  { id: "tidspress",         label: "Tidspress",       sub: "Oversett flest mulig på 60 sek", Icon: IcoFlame },
  { id: "lyttedetektiv",     label: "Lyttedetektiv",   sub: "Hør og velg riktig svar",        Icon: IcoMicSvg },
  { id: "kategorisortering", label: "Kategorisortering", sub: "Sorter ord i riktig kategori", Icon: IcoList },
  { id: "ordstokken",        label: "Ordstokken",      sub: "Stav ordet",                    Icon: IcoSwap },
  { id: "lyttejakt",         label: "Lyttejakt",       sub: "Hør ordet og velg skrivemåten", Icon: IcoMicSvg },
  { id: "galgespill",        label: "Galgespill",      sub: "Gjett ordet bokstav for bokstav", Icon: IcoSwap },
  { id: "hor-tallet",        label: "Hør tallet",      sub: "Hør tallet og tast det inn",    Icon: IcoSpeak },
  { id: "tour-spurt",        label: "Tour-spurt",      sub: "En etappe med blandede oppgaver", Icon: IcoFlame },
  { id: "kryssord",          label: "Kryssord",        sub: "Fyll inn ord fra ordbanken", Icon: IcoGrid },
  { id: "sudoku",            label: "Tallsudoku",      sub: "Sudoku — skriv tallene med ord", Icon: IcoGrid },
];

// Decorative local photos for the Øv cards (public/img/photos, see photos.js).
const IMG = {
  "okt": "1502602898657-3e91760cbb34", "okt-due": "1441974231531-c6227db76b6e",
  "glose": "1481627834876-b7833e8f5570", "ordoversettelse": "1455390582262-044cdead277a",
  "flervalg": "1434030216411-0b793f4b4173", "si-ordet": "1540039155733-5bb30b53aa14",
  "glose-tier-0": "1488459716781-31db52582fe9", "glose-tier-1-2": "1512149177596-f817c7ef5d4c",
  "glose-tier-3-4": "1450101499163-c8848c66ca85", "grammatikk-teori": "1544717305-2782549b5136",
  "grammatikk-ovelse": "1507842217343-583bb7270b66", "artikkel-ovelse": "1499856871958-5b9627545d1a",
  "bøying-ovelse": "1497366216548-37526070297c", "boyningstabell": "1461360370896-922624d12aa1",
  "oversett-grammatikken": "1543508282-6319a3e2621f", "grammatikk-flervalg": "1487958449943-2429e8be8625",
  "oversett-setningen": "1414235077428-338989a2e8c0", "generert-flervalg": "1520520731457-9283dd14aa66",
  "si-setningen": "1503917988258-f87a78e3c995", "bygg-setningen": "1530122037265-a5f1f91d3b99",
  "historiediktat": "1478720568477-152d9b164e26", "memory-match": "1504674900247-0877df9cc836",
  "tidspress": "1517649763962-0c623066013b", "lyttedetektiv": "1534787238916-9ba6764efd4f",
  "kategorisortering": "1549144511-f099e773c147", "lyttejakt": "1534787238916-9ba6764efd4f", "galgespill": "1488646953014-85cb44e25828", "hor-tallet": "1527668752968-14dc70a27c95", "tour-spurt": "1571068316344-75bc76f77890", "ordstokken": "1488646953014-85cb44e25828",
  "kryssord": "1504711434969-e33886168f5c", "sudoku": "1527668752968-14dc70a27c95",
  "intervju": "1476514525535-07fb3b4ae5f1", "tour-kommentar": "1571068316344-75bc76f77890",
  "tour-prove": "1517649763962-0c623066013b",
  "kommentator": "1571068316344-75bc76f77890",
  "tom-hodet": "1506126613408-eca07ce68773",
  "lydbiter": "1478720568477-152d9b164e26",
  "egen-setning": "1455390582262-044cdead277a",
  "for-naa-senere": "1517649763962-0c623066013b",
  "en-eller-flere": "1571068316344-75bc76f77890",
  "skjedde-det": "1517649763962-0c623066013b",
};
export const exerciseImage = (id) => (IMG[id] ? photo(IMG[id]) : null);

const byId = Object.fromEntries([...VOCAB_EXERCISES, ...SENTENCE_GRAMMAR_EXERCISES, ...GAME_EXERCISES].map(e => [e.id, e]));
const pick = (...ids) => ids.map(id => byId[id]);

// Øv tab rows: few skill groups, in display order. Every exercise appears exactly once;
// the default/most used one comes first. Conversation (Snakk fritt, Rollespill,
// Intervju) lives in the Snakk tab only. groupKey ties a row to its focus-group
// selector ("vocab" / "grammar"); null = none.
export const SKILL_ROWS = [
  { id: "vocab",   title: "Ordforråd",         groupKey: "vocab",   items: pick("glose-tier-0", "glose-tier-1-2", "glose-tier-3-4", "glose", "flervalg", "tom-hodet") },
  { id: "speak",   title: "Uttale og lytting", groupKey: null,      items: pick("si-ordet", "si-setningen", "lyttedetektiv", "historiediktat", "tour-kommentar", "tour-prove") },
  { id: "write",   title: "Skrive",            groupKey: null,      items: pick("ordoversettelse", "oversett-setningen", "bygg-setningen", "kommentator", "lydbiter", "egen-setning", "ordstokken", "oversett-grammatikken") },
  { id: "grammar", title: "Grammatikk",        groupKey: "grammar", items: pick("grammatikk-ovelse", "artikkel-ovelse", "bøying-ovelse", "for-naa-senere", "en-eller-flere", "skjedde-det", "boyningstabell", "grammatikk-flervalg", "generert-flervalg", "grammatikk-teori") },
  { id: "games",   title: "Spill",             groupKey: null,      items: pick("memory-match", "tidspress", "kategorisortering", "lyttejakt", "galgespill", "hor-tallet", "tour-spurt", "kryssord", "sudoku") },
];

// Snakk hub — conversation with the tutor
export const CONVERSATION_CHOICES = [
  { id: "fri",        label: "Snakk fritt",  sub: "Snakk med læreren din om hva som helst", Icon: IcoSpeak },
  { id: "rollespill", label: "Rollespill",   sub: "Øv på situasjoner — kafé, butikk, hotell", Icon: IcoSpeak },
  { id: "teksthjelp", label: "Teksthjelpen", sub: "Lim inn eller spør om en tekst",         Icon: IcoChatSvg },
  // Interview practice stays available but sits last: the interview was cancelled (main goal is now Tour de France).
  { id: "intervju",   label: "Intervju",     sub: "Øv på å intervjuere en forfatter på fransk", Icon: IcoMicSvg, langs: ["fr"] },
];
