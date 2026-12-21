// Pure logic for Hør tallet: hear a number, type it on the keypad. No React, no storage.
// Levels are the number ranges of the language file (the same as Tallsudoku) plus «TdF-tall», numbers made
// from templates in the language file (`tourNumbers`). No number word list lives here: the words come from `numberRanges`.

export const ROUND_NUMBERS = 10;        // numbers in the «10 tall» round
export const ROUND_SECONDS = 60;        // length of the timed round
export const TIMED_QUEUE = 40;          // numbers lined up for the timed round (it cycles if it runs out)
export const MODES = ["numbers10", "seconds60"];
export const TOUR_LEVEL = "tdf";

// What the keypad shows about a level: «1–9», …, «TdF-tall» (the label of the last one comes from the screen).
export const rangeValues = (range) => range.words.map((_, i) => range.base + i * (range.step || 1));

// A template is { id, min, max, say(n) }: say(n) is the text the voice reads, with the number as digits.
export function validTourNumbers(list) {
  return Array.isArray(list) && list.length > 0 && list.every(t =>
    t && typeof t.id === "string" && Number.isInteger(t.min) && Number.isInteger(t.max) && t.min >= 1 && t.max > t.min
    && typeof t.say === "function" && typeof t.say(t.min) === "string" && t.say(t.min).trim().length > 0);
}

// Norwegian help after an answer, per template id. A template without an entry shows no help.
export const TOUR_NO = {
  stage: (n) => `etappe ${n}`,
  rank: (n) => `plass ${n}`,
  km: (n) => `${n} km igjen`,
  seconds: (n) => `${n} sekunder bak`,
  minutes: (n) => `${n} minutter bak`,
};

// Levels the player can choose: one per range, and the Tour level when the language has templates.
export function listLevels(ranges, tourNumbers) {
  const levels = (ranges || []).map(range => ({ id: range.id, kind: "range", label: range.label, range }));
  if (validTourNumbers(tourNumbers)) levels.push({ id: TOUR_LEVEL, kind: "tour", label: null, templates: tourNumbers });
  return levels;
}

// «quatre-vingt-dix-sept» for 97, from the ranges; null when no range has the number (e.g. 150).
export function numberWord(value, ranges) {
  for (const range of ranges || []) {
    const step = range.step || 1;
    const i = (value - range.base) / step;
    if (Number.isInteger(i) && i >= 0 && i < range.words.length) return range.words[i];
  }
  return null;
}

// The highest value of a level; its length is how many digits the keypad takes.
export function maxValue(level) {
  if (level.kind === "tour") return Math.max(...level.templates.map(t => t.max));
  return Math.max(...rangeValues(level.range));
}
export const maxDigits = (level) => String(maxValue(level)).length;

export function shuffled(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// `count` items from `items`, never the same one twice in a row, each used about equally often.
export function drawBags(items, count, rng = Math.random) {
  if (!items.length) return [];
  const out = [];
  while (out.length < count) {
    const bag = shuffled(items, rng);
    if (out.length && bag.length > 1 && bag[0] === out[out.length - 1]) bag.push(bag.shift());
    out.push(...bag);
  }
  return out.slice(0, count);
}

function rangeQuestion(range, value) {
  const word = numberWord(value, [range]);
  return { key: `${range.id}:${value}`, value, text: String(value), written: word, word: null, help: null };
}

function tourQuestion(template, value, ranges) {
  const text = template.say(value);
  const help = TOUR_NO[template.id];
  return { key: `${template.id}:${value}`, value, text, written: text, word: numberWord(value, ranges), help: help ? help(value) : null, template: template.id };
}

// The questions of a round. «10 tall» never repeats a number when the level is wide enough; a range has only nine
// numbers, so the tenth one comes round again (never twice in a row). The timed round lines up a long queue.
export function buildQuestions(level, mode, { ranges = [], rng = Math.random } = {}) {
  const size = mode === "seconds60" ? TIMED_QUEUE : ROUND_NUMBERS;
  if (!level) return { questions: [] };
  if (level.kind === "range") {
    const values = drawBags(rangeValues(level.range), size, rng);
    return { questions: values.map(v => rangeQuestion(level.range, v)) };
  }
  const order = drawBags(level.templates, size, rng);
  const seen = new Set();
  const questions = [];
  for (const template of order) {
    let value = template.min + Math.floor(rng() * (template.max - template.min + 1));
    for (let tries = 0; tries < 30 && seen.has(`${template.id}:${value}`); tries++) {
      value = template.min + Math.floor(rng() * (template.max - template.min + 1));
    }
    seen.add(`${template.id}:${value}`);
    questions.push(tourQuestion(template, value, ranges));
  }
  return { questions };
}

// The keypad. A leading zero is ignored (no answer starts with 0) and the number stops at the digits of the level.
export function pressDigit(typed, digit, digits) {
  if (!/^\d$/.test(String(digit))) return typed;
  if (typed === "" && String(digit) === "0") return typed;
  return typed.length >= digits ? typed : typed + String(digit);
}
export const pressDelete = (typed) => typed.slice(0, -1);
export const isCorrect = (typed, value) => typed !== "" && Number(typed) === value;

// Both rounds are scored by the number of right answers (10 numbers: of 10, timed: in 60 seconds).
export const horTalletScore = (correct) => correct;

// One record per level and round: «1-9-numbers10», «tdf-seconds60».
export const recordMode = (levelId, mode) => `${levelId}-${mode}`;
export function splitRecordMode(composite) {
  const cut = String(composite).lastIndexOf("-");
  return { levelId: composite.slice(0, cut), mode: composite.slice(cut + 1) };
}
