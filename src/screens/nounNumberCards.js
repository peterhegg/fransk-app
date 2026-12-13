// Card building for «Én eller flere?»: the user hears a noun with its article
// and picks whether it is one or several.
//
// Which pairs are used: both forms must start with an article that fits their
// number, and the two must not sound the same. Forms are compared as the speech
// engine reads them, so identical text is identical sound. A French singular and
// plural article always differ (le/la/l' against les, also before h and vowels:
// "l'homme" / "les hommes"), even when the noun itself sounds the same. German
// "die" serves both numbers, so there the noun ending or umlaut has to differ
// ("die Etappe" / "die Etappen"), and "die X" for both is dropped.
import { shuffle } from "../utils.jsx";
import { NOUN_DATA } from "./nounNumberData.js";

export const NUMBERS = ["one", "many"];
export const ROUND_SIZE = 15;
export const MIN_CARDS = 6;
// Neither answer may outnumber the other by more than this.
const MAX_LEAD = 2;
const TDF_HEAD_START = 2;

const clean = (s) => String(s || "").replace(/\([^)]*\)/g, "").replace(/’/g, "'").replace(/\s+/g, " ").trim();
export const soundKey = (form) => clean(form).toLowerCase().replace(/[.,!?…]/g, "").trim();

function articleNumbers(form, data) {
  const match = soundKey(form).match(/^(l'|\S+(?= ))/);
  return (match && data.articles[match[1]]) || [];
}

// The word's singular and plural, or null when they cannot be told apart.
export function nounPair(word, lang) {
  const data = NOUN_DATA[lang];
  if (!data) return null;
  const find = (code, number) => clean((word.forms || []).find(([form, type]) =>
    type === code && !form.includes("/") && articleNumbers(form, data).includes(number))?.[0]);
  const one = find("n", "one");
  const many = find("np", "many");
  return one && many && soundKey(one) !== soundKey(many) ? { one, many } : null;
}

function wordCards(word, pair, tdf) {
  return NUMBERS.map(number => ({
    id: `${pair[number]}|${number}`, group: pair.one, number, form: pair[number], pair,
    base: clean(word.fr), phonetic: clean(word.p), no: clean(word.no), tdf,
  }));
}

// `numberOf` settles an article that fits both numbers: the form must be known
// from a word as exactly one of them.
function grammarCard(item, data, numberOf, pairOf) {
  const form = clean(item.fr);
  if (item.topicId !== data.topic || !form || form.includes("/")) return null;
  const fits = articleNumbers(form, data);
  const known = numberOf.get(soundKey(form));
  const numbers = fits.length > 1 ? fits.filter(n => known?.has(n)) : fits;
  if (numbers.length !== 1) return null;
  const pair = pairOf.get(soundKey(form)) || null;
  return {
    id: `${form}|${numbers[0]}`, group: pair?.one || form, number: numbers[0], form, pair,
    base: "", phonetic: clean(item.phonetic), no: clean(item.no), tdf: false,
  };
}

// Every usable card. `reference` is extra words used only to know the forms of
// grammar bank nouns. A sound that stands for both numbers is dropped.
export function nounPool(words, grammarWords = [], { lang, isTdf = () => false, reference = [] } = {}) {
  const data = NOUN_DATA[lang];
  if (!data) return [];
  const numberOf = new Map();
  const pairOf = new Map();
  const note = (form, number) => {
    const key = soundKey(form);
    if (!numberOf.has(key)) numberOf.set(key, new Set());
    numberOf.get(key).add(number);
  };
  const paired = [];
  for (const word of [...words, ...reference]) {
    const pair = nounPair(word, lang);
    if (!pair) continue;
    for (const number of NUMBERS) {
      note(pair[number], number);
      if (!pairOf.has(soundKey(pair[number]))) pairOf.set(soundKey(pair[number]), pair);
    }
  }
  for (const word of words) {
    const pair = nounPair(word, lang);
    if (pair) paired.push(...wordCards(word, pair, isTdf(word)));
  }
  const all = [...paired, ...grammarWords.map(g => grammarCard(g, data, numberOf, pairOf)).filter(Boolean)];
  for (const card of all) note(card.form, card.number);
  const seen = new Set();
  return all.filter(card => {
    const key = soundKey(card.form);
    if (numberOf.get(key).size > 1 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// One card from the list, spread over nouns. Tour de France nouns come first:
// both of their forms may be used before another noun is taken.
function take(list, uses) {
  let best = 0;
  const rank = (c) => (uses.get(c.group) || 0) + (c.tdf ? 0 : TDF_HEAD_START);
  for (let i = 1; i < list.length; i++) if (rank(list[i]) < rank(list[best])) best = i;
  const [card] = list.splice(best, 1);
  uses.set(card.group, (uses.get(card.group) || 0) + 1);
  return card;
}

// A round with the two answers as even as the pool allows, or [] when the pool
// is too small to make a fair one.
export function buildNounQueue(words, grammarWords = [], options = {}) {
  const pool = shuffle(nounPool(words, grammarWords, options));
  const left = Object.fromEntries(NUMBERS.map(n => [n, pool.filter(c => c.number === n)]));
  const picked = { one: [], many: [] };
  const uses = new Map();
  let count = 0;
  while (count < ROUND_SIZE) {
    const open = shuffle(NUMBERS.filter(n => left[n].length));
    if (!open.length) break;
    const number = open.reduce((a, b) => (picked[b].length < picked[a].length ? b : a));
    const other = NUMBERS.find(n => n !== number);
    if (!left[other].length && picked[number].length >= picked[other].length + MAX_LEAD) break;
    picked[number].push(take(left[number], uses));
    count++;
  }
  if (count < MIN_CARDS || NUMBERS.some(n => !picked[n].length)) return [];
  return shuffle([...picked.one, ...picked.many]);
}
