// "Lydbiter": picks words from the bank and cuts them into sound chunks. The
// chunk data comes from the language file (soundChunks).
import { shuffle } from "../utils.jsx";
import { pickGameWords } from "../components/frame/gameWords.js";

export const MIN_WORDS = 8;
export const ROUND_SIZE = 10;
const MIN_LETTERS = 4;
const MAX_LETTERS = 12;
const DISTRACTORS = 2;
const SINGLE_WORD = /^\p{L}+(?:'\p{L}+)*$/u;

const normalize = (s) => (s || "").replace(/[‘’ʼ]/g, "'").normalize("NFC").trim();

// First side of "beau / belle"; `base` is what gets built (lower case, no article).
export function cleanWord(fr, articlePattern) {
  const full = normalize((fr || "").split("/")[0].replace(/\([^)]*\)/g, ""));
  return { full, base: full.replace(articlePattern, "").trim().toLowerCase() };
}

// Longest chunk first; anything unknown is one letter. An apostrophe stays on
// the chunk before it.
export function splitChunks(word, rules) {
  const s = normalize(word).toLowerCase();
  const chunks = [];
  for (let i = 0; i < s.length;) {
    if (s[i] === "'" && chunks.length) {
      chunks[chunks.length - 1] += "'";
      i += 1;
      continue;
    }
    let best = s[i];
    const consider = (chunk, allowed) => {
      if (chunk.length > best.length && s.startsWith(chunk, i) && allowed(s.slice(i + chunk.length))) best = chunk;
    };
    const fits = (chunk) => (rest) => {
      if (rules.onlyBefore[chunk] && !rules.onlyBefore[chunk].test(rest)) return false;
      return !(rules.notBeforeLl.includes(chunk) && rest.startsWith("ll"));
    };
    for (const unit of [...rules.units, ...Object.keys(rules.onlyBefore)]) consider(unit, fits(unit));
    for (const ending of rules.endings) consider(ending, rest => rest === "");
    for (const nasal of rules.nasals) consider(nasal, rest => !rules.nasalBlocker.test(rest));
    chunks.push(best);
    i += best.length;
  }
  return chunks;
}

// The round item for a bank entry, or null when the word does not fit.
export function soundItem(word, lang) {
  if (!lang.soundChunks || !word?.fr || !word?.no) return null;
  const { full, base } = cleanWord(word.fr, lang.articlePattern);
  if (!SINGLE_WORD.test(base)) return null;
  const letters = base.replace(/'/g, "").length;
  if (letters < MIN_LETTERS || letters > MAX_LETTERS) return null;
  const chunks = splitChunks(base, lang.soundChunks);
  if (chunks.length < 2) return null;
  return { ...word, full, base, chunks, meaning: word.no.split("/")[0].trim() };
}

// Fitting words, each spelling once.
export function eligibleWords(words, lang) {
  const byBase = new Map();
  for (const word of words || []) {
    const item = soundItem(word, lang);
    if (item && !byBase.has(item.base)) byBase.set(item.base, item);
  }
  return [...byBase.values()];
}

// Weak and overdue words first.
export function pickRound(eligible) {
  return pickGameWords(eligible, { count: ROUND_SIZE, min: MIN_WORDS }).words;
}

// Wrong chunks that sound like the right ones; never a chunk the word uses.
export function pickDistractors(chunks, rules, count = DISTRACTORS) {
  const used = new Set(chunks);
  const picked = [];
  const add = (pool) => {
    const chunk = shuffle(pool.filter(c => !used.has(c)))[0];
    if (chunk && picked.length < count) {
      used.add(chunk);
      picked.push(chunk);
    }
  };
  const groups = rules.soundAlikes.filter(group => group.some(c => chunks.includes(c)));
  for (let pass = 0; pass < count; pass++) groups.forEach(add);
  while (picked.length < count && rules.fillers.some(c => !used.has(c))) add(rules.fillers);
  return picked;
}

export function buildTiles(item, rules) {
  const all = [...item.chunks, ...pickDistractors(item.chunks, rules)].map((text, i) => ({ id: `t${i}`, text }));
  let tiles = shuffle(all);
  // The answer must not stand ready in the first slots.
  for (let tries = 0; tries < 10 && tiles.map(t => t.text).join("").startsWith(item.base); tries++) tiles = shuffle(all);
  return tiles;
}

// Any split that spells the word counts.
export const isCorrect = (built, item) => normalize(built.join("")).toLowerCase() === item.base;
