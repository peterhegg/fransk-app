// Pure logic for Lyttejakt: hear a word, then pick how it is written.
// No React, no storage. A bank word's target-language text lives in `fr` for every language.
import { pickGameWords } from "../components/frame/gameWords.js";
import { firstMeaning } from "./spillALogic.js";
import { capitalise, germanNouns, isGermanNoun } from "./german-nouns.js";

export const LYTTEJAKT_MIN_WORDS = 6;   // fewest usable bank words that start a round
export const ROUND_WORDS = 10;          // words in the «10 ord» round
export const ROUND_SECONDS = 60;        // length of the timed round
export const OPTION_COUNT = 4;          // buttons per question
export const MAX_TEXT_WORDS = 3;        // single words and short phrases only
export const MIN_TEXT_LETTERS = 2;      // one letter is too hard to tell by ear
export const TIMED_QUEUE = 30;          // words lined up for the timed round
export const MODES = ["words10", "seconds60"];

const NO_SHARP_S = "ß";                  // Swiss German always writes «ss»
const TEXT_PATTERN = /^\p{L}[\p{L}'’ -]*$/u;

const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const phoneticKey = (w) => String(w?.phonetic ?? w?.p ?? "").toLowerCase().replace(/[\s\-.'’]/g, "");

// «le chat / les chats» → «chat»; «der Mann» → «Mann». The first alternative, no article.
export function listenText(raw, lang) {
  const first = String(raw ?? "").normalize("NFC").split(/\s*\/\s*/)[0];
  const bare = lang?.articlePattern ? first.replace(lang.articlePattern, "") : first;
  return bare.replace(/\s+/g, " ").trim();
}

export function isListenText(text) {
  if (!text || text.includes(NO_SHARP_S) || !TEXT_PATTERN.test(text)) return false;
  if (text.split(" ").length > MAX_TEXT_WORDS) return false;
  return text.replace(/[^\p{L}]/gu, "").length >= MIN_TEXT_LETTERS;
}

// Bank words Lyttejakt can ask. Every entry keeps the bank word's own fields (id, points, nextReview …)
// so the weak-words-first picker works, plus: text (heard), shown (written on the button, German nouns
// with a capital), meaning (first Norwegian meaning), key (identity), phon (sound-alike check).
export function lyttejaktPool(words, lang) {
  const nouns = lang?.capitalizeNouns ? germanNouns(words || []) : null;
  const seen = new Set();
  const pool = [];
  for (const w of words || []) {
    if (!w?.fr || !w?.no) continue;
    const text = listenText(w.fr, lang);
    const meaning = firstMeaning(w.no);
    if (!meaning || !isListenText(text)) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const noun = !!nouns && (isGermanNoun(w, nouns) || /^\p{Lu}/u.test(text));
    pool.push({ ...w, text, shown: noun ? capitalise(text) : text, noun, meaning, key, phon: phoneticKey(w) });
  }
  return pool;
}

export const canPlayLyttejakt = (words, lang) => lyttejaktPool(words, lang).length >= LYTTEJAKT_MIN_WORDS;

export function shuffled(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Lower is more alike: same first two letters, then a small length difference, then chance.
function unlikeness(entry, other, rng) {
  const samePrefix = fold(other.text).slice(0, 2) === fold(entry.text).slice(0, 2);
  const lengthGap = Math.abs(other.text.length - entry.text.length);
  const nounMismatch = entry.noun !== other.noun;
  return (samePrefix ? 0 : 12) + lengthGap + (nounMismatch ? 2 : 0) + rng() * 1.5;
}

// The right word and up to 3 look-alikes from the bank. Never the same word, never the same Norwegian meaning,
// never a word that sounds the same (equal phonetic spelling), no duplicates. Fewer buttons when the bank is small.
export function lyttejaktOptions(entry, pool, rng = Math.random, count = OPTION_COUNT) {
  const meaning = entry.meaning.toLowerCase();
  const candidates = pool.filter(w => w.key !== entry.key
    && w.meaning.toLowerCase() !== meaning
    && !(entry.phon && w.phon === entry.phon));
  const picked = candidates
    .map(w => ({ w, score: unlikeness(entry, w, rng) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count - 1)
    .map(({ w }) => w);
  const options = [entry, ...picked].map(w => ({ key: w.key, text: w.text, shown: w.shown, correct: w.key === entry.key }));
  return shuffled(options, rng);
}

// One question. Null when no look-alike exists (a single button is no question).
export function buildQuestion(entry, pool, rng = Math.random) {
  const options = lyttejaktOptions(entry, pool, rng);
  if (options.length < 2) return null;
  return { id: entry.key, entry, text: entry.text, shown: entry.shown, meaning: entry.meaning, options };
}

// A round: weak and due words first (same picker as the other games). «10 ord» never repeats a word,
// so a small bank gives a shorter round. The timed round lines up a long queue; it cycles if it runs out.
export function buildQuestions(pool, mode, rng = Math.random) {
  const size = mode === "seconds60" ? TIMED_QUEUE : ROUND_WORDS;
  const pick = pickGameWords(pool, { count: size, min: LYTTEJAKT_MIN_WORDS });
  if (!pick.enough) return { enough: false, available: pick.available, questions: [] };
  const questions = pick.words.map(w => buildQuestion(w, pool, rng)).filter(Boolean);
  return { enough: questions.length > 0, available: pick.available, questions };
}

// Both rounds are scored by the number of right answers (words 10: of 10, timed: in 60 seconds).
export const lyttejaktScore = (correct) => correct;
