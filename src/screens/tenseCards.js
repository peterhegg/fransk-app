// Card building for «Før, nå eller senere?»: the user hears a verb form and
// picks when it happens.
import { shuffle } from "../utils.jsx";
import { TENSE_DATA, FORM_TIME, TOPIC_TIME } from "./tenseData.js";

export const TIMES = ["past", "now", "future"];
export const ROUND_SIZE = 15;
export const MIN_CARDS = 6;
export const MIN_TIMES = 2;
// No answer may outnumber the second most common one by more than this.
const MAX_LEAD = 2;
const TDF_HEAD_START = 3;

const clean = (s) => String(s || "").trim();

// Text for the speech engine: "allé(e)" is read as "allé".
const spokenText = (s) => s.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();

export function soundKey(text, lang) {
  const plain = spokenText(clean(text)).toLowerCase().replace(/’/g, "'").replace(/[.,!?…]/g, "").trim();
  return TENSE_DATA[lang].soundKey(plain);
}

function futureForms(word, lang) {
  const { future } = TENSE_DATA[lang];
  const verb = clean(word.fr);
  if (!future.infinitive.test(verb)) return [];
  const present = (word.forms || []).filter(([, type]) => type === "pr").map(([form]) => clean(form));
  return future.persons
    .filter(p => present.some(form => p.subject.test(form)))
    .map(p => `${p.prefix} ${verb}`);
}

function wordCards(word, lang, tdf) {
  const own = (word.forms || [])
    .filter(([form, type]) => FORM_TIME[type] && form && !form.includes("/"))
    .map(([form, type]) => ({ form: clean(form), time: FORM_TIME[type] }));
  // A word without any tense form is not a verb, so nothing is built from it.
  if (!own.length) return [];
  const built = futureForms(word, lang).map(form => ({ form, time: "future" }));
  const verb = clean(word.fr);
  return [...own, ...built].map(({ form, time }) => ({
    id: `${verb}|${form}`, group: verb, time, form, spoken: spokenText(form),
    verb, verbNo: clean(word.no), tdf,
  }));
}

function grammarCard(item) {
  const time = TOPIC_TIME[item.topicId];
  const form = clean(item.fr);
  if (!time || !form || form.includes("/")) return null;
  const id = `${item.topicId}|${form}`;
  return { id, group: id, time, form, spoken: spokenText(form), no: clean(item.no), tdf: false };
}

// Every usable card. Forms that sound the same but belong to different times
// cannot be told apart by ear, so all of them are dropped.
export function tensePool(words, grammarWords = [], { lang, isTdf = () => false } = {}) {
  if (!TENSE_DATA[lang]) return [];
  const all = [
    ...words.flatMap(w => wordCards(w, lang, isTdf(w))),
    ...grammarWords.map(grammarCard).filter(Boolean),
  ];
  const times = new Map();
  for (const card of all) {
    const key = soundKey(card.spoken, lang);
    if (!times.has(key)) times.set(key, new Set());
    times.get(key).add(card.time);
  }
  const seen = new Set();
  return all.filter(card => {
    const key = soundKey(card.spoken, lang);
    if (times.get(key).size > 1 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// One card from the list, spread over verbs. Tour de France verbs come first: each
// may get three cards before another verb gets one.
function take(list, uses) {
  let best = 0;
  const rank = (c) => (uses.get(c.group) || 0) + (c.tdf ? 0 : TDF_HEAD_START);
  for (let i = 1; i < list.length; i++) if (rank(list[i]) < rank(list[best])) best = i;
  const [card] = list.splice(best, 1);
  uses.set(card.group, (uses.get(card.group) || 0) + 1);
  return card;
}

// A round with the three answers as even as the pool allows, or [] when the
// pool is too small to make a fair one.
export function buildTenseQueue(words, grammarWords = [], options = {}) {
  const pool = shuffle(tensePool(words, grammarWords, options));
  const left = Object.fromEntries(TIMES.map(t => [t, pool.filter(c => c.time === t)]));
  const picked = Object.fromEntries(TIMES.map(t => [t, []]));
  const uses = new Map();
  let count = 0;
  while (count < ROUND_SIZE) {
    const open = shuffle(TIMES.filter(t => left[t].length));
    if (!open.length) break;
    const time = open.reduce((a, b) => (picked[b].length < picked[a].length ? b : a));
    const second = TIMES.map(t => picked[t].length).sort((a, b) => b - a)[1];
    const othersEmpty = TIMES.every(t => t === time || !left[t].length);
    if (othersEmpty && picked[time].length >= second + MAX_LEAD) break;
    picked[time].push(take(left[time], uses));
    count++;
  }
  const used = TIMES.filter(t => picked[t].length).length;
  if (count < MIN_CARDS || used < MIN_TIMES) return [];
  return shuffle(TIMES.flatMap(t => picked[t]));
}
