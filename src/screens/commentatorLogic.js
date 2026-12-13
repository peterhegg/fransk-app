// "Du er kommentatoren": picks templates from the word bank and checks answers.
import { selectExerciseWords, shuffle } from "../utils.jsx";
import { checkSentenceAnswer } from "./sentence-check.js";

export const MIN_WORDS = 6;
export const ROUND_SIZE = 8;

const fold = (s) => (s || "").replace(/[‘’ʼ]/g, "'").normalize("NFC").trim().toLowerCase();

// Dictionary spellings a bank entry can be found under: the word itself (each
// side of "ami / amie") and its noun forms, all without article.
export function bankKeys(entry, articlePattern) {
  const nounForms = (entry.forms || []).filter(([, code]) => code === "n" || code === "np").map(([form]) => form);
  return [...(entry.fr || "").split("/"), ...nounForms]
    .map(w => fold(w).replace(articlePattern, "").trim())
    .filter(Boolean);
}

// One item per key word that both has a template and is in the bank.
export function eligibleTemplates(templates, words, articlePattern) {
  const bank = new Map();
  for (const word of words || []) {
    for (const key of bankKeys(word, articlePattern)) {
      if (!bank.has(key) || word.goal === "tdf") bank.set(key, word);
    }
  }
  const byKey = new Map();
  for (const t of templates || []) {
    const key = fold(t.key);
    if (!bank.has(key)) continue;
    if (!byKey.has(key)) byKey.set(key, { key, word: bank.get(key), templates: [] });
    byKey.get(key).templates.push(t);
  }
  return [...byKey.values()];
}

// Tour de France words first; inside each group weak and due words first.
export function pickRound(eligible, size = ROUND_SIZE) {
  const asWords = eligible.map(e => ({ ...e.word, id: e.key, item: e }));
  const tdf = asWords.filter(w => w.goal === "tdf");
  const rest = asWords.filter(w => w.goal !== "tdf");
  const first = selectExerciseWords(tdf, size);
  const picked = [...first, ...(first.length < size ? selectExerciseWords(rest, size - first.length) : [])];
  return picked.map(w => shuffle(w.item.templates)[0]);
}

export function tokenize(sentence) {
  return (sentence.match(/\S+/g) || []).map(w => w.replace(/^[«"“]+|[.!?,;:»"”]+$/g, "")).filter(Boolean);
}

// Tile text: the sentence-opening capital is dropped, other capitals are real.
const sentenceTiles = (sentence) => tokenize(sentence).map((w, i) => (i === 0 ? w.charAt(0).toLowerCase() + w.slice(1) : w));

// A wrong tile taken from another line whose key word is also in the bank.
function bankDistractor(template, eligible, taken) {
  const pool = eligible
    .flatMap(e => e.templates)
    .filter(t => t.pos === template.pos && t.key !== template.key && !template.avoid.includes(t.key))
    .map(t => t.gap.toLowerCase())
    .filter(w => !taken.has(w));
  return shuffle(pool)[0] || null;
}

// Level 1: the words of the line plus wrong tiles. Level 2: the key word is
// replaced by one tile that shows what the learner types, and no wrong verb or
// noun is offered.
export function buildTiles(template, level, eligible = []) {
  const words = sentenceTiles(template.answer);
  const gapAt = words.findIndex(w => w.toLowerCase() === template.gap.toLowerCase());
  const tiles = words.map((word, i) => ({ id: `c${i}`, word, gap: level === 2 && i === gapAt }));
  const wrong = level === 1 ? [...template.wrong, template.wrongWord] : [...template.wrong];
  if (level === 1) {
    const extra = bankDistractor(template, eligible, new Set([...words, ...wrong].map(w => w.toLowerCase())));
    if (extra) wrong.push(extra);
  }
  return shuffle([...tiles, ...wrong.map((word, i) => ({ id: `w${i}`, word, gap: false }))]);
}

// Exact comparison of the placed words with every accepted order (only the
// capital letter is ignored). Returns the matched sentence, or null.
export function matchOrder(built, template) {
  const got = built.join(" ").toLowerCase();
  return [template.answer, ...template.alt].find(s => tokenize(s).join(" ").toLowerCase() === got) || null;
}

// The one typed word: the app's sentence check (small typo = "close"), without
// the article. strictAccents turns an accent slip into "close".
export function checkTypedWord(input, gap, { articlePattern, strictAccents = false } = {}) {
  const bare = (s) => fold(s).replace(articlePattern, "").replace(/[.,!?;:]+$/g, "").trim();
  const typed = bare(input);
  const key = bare(gap);
  if (!typed || typed.includes(" ")) return "wrong";
  const { result } = checkSentenceAnswer(typed, key);
  return result === "correct" && strictAccents && typed !== key ? "close" : result;
}
