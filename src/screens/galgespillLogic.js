// Pure logic for Galgespill (hangman with a cyclist): guess a word one letter at a time.
// No React, no storage. A bank word's target-language text lives in `fr` for every language.
import { selectExerciseWords } from "../utils.jsx";
import { firstMeaning } from "./spillALogic.js";
import { capitalise, germanNouns, isGermanNoun } from "./german-nouns.js";

export const GALGESPILL_MIN_WORDS = 5;   // fewest usable bank words that start a game
export const MIN_LETTERS = 3;
export const MAX_LETTERS = 10;
export const MAX_TEXT_WORDS = 3;
export const LIVES = 7;                  // wrong letters before the cyclist is out of energy
export const HELP_AFTER = 3;             // «Hør ordet» is offered after this many wrong letters
const FIRST_BATCH = 20;                  // the first words of a row are picked weak and due first

const NO_SHARP_S = "ß";                  // Swiss German always writes «ss»: the letter is never asked for
const SEPARATOR = /[\s'’-]/u;            // shown from the start
const BASE_LETTERS = [..."abcdefghijklmnopqrstuvwxyz"];
// Letters that can appear in the language file's word pattern; tested one by one against the pattern.
const CANDIDATES = [...BASE_LETTERS, ...[..."àáâãäåæçèéêëìíîïñòóôõöøùúûüýÿœ"]];

const stripMarks = (ch) => ch.normalize("NFD").replace(/[̀-ͯ]/g, "");

// Which key a letter belongs to. Where accents are optional (accentsOptional in the language file) the accent is
// left out: «é», «è» and «e» are all the key «e». Where an accent makes another letter (ä, ö, ü) it is its own key.
export function guessKey(ch, lang) {
  const lower = String(ch).normalize("NFC").toLowerCase();
  return lang?.accentsOptional ? stripMarks(lower) : lower;
}

// The keys of the on-screen keyboard, from the language file's letter pattern: a–z, then the language's own
// letters (ä ö ü) when accents are not optional. Never «ß».
export function keyboardLetters(lang) {
  const allowed = CANDIDATES.filter(ch => ch !== NO_SHARP_S && lang.wordLetterPattern.test(ch));
  const keys = [...new Set(allowed.map(ch => guessKey(ch, lang)))].filter(k => lang.wordLetterPattern.test(k));
  const base = BASE_LETTERS.filter(k => keys.includes(k));
  const extra = keys.filter(k => !BASE_LETTERS.includes(k)).sort(); // by code point, so the order never depends on the device language
  return [...base, ...extra];
}

// «le chat / les chats» → «chat»; «der Mann» → «Mann»; the first alternative, no article, ’ as '.
export function bareText(raw, lang) {
  const first = String(raw ?? "").normalize("NFC").split(/\s*\/\s*/)[0].replace(/’/g, "'");
  const bare = lang?.articlePattern ? first.replace(lang.articlePattern, "") : first;
  return bare.replace(/\s+/g, " ").trim();
}

// The letters of a word (separators left out).
export const lettersOf = (text) => [...text].filter(ch => !SEPARATOR.test(ch));

// 3-10 letters, only letters the language file allows (French «œ» words are left out as in Kryssord),
// spaces, hyphens and apostrophes as separators, at most 3 words, every letter on the keyboard.
export function isGalgeWord(text, lang, keys = keyboardLetters(lang)) {
  if (!text || text.includes(NO_SHARP_S)) return false;
  if (text.split(" ").length > MAX_TEXT_WORDS) return false;
  const letters = lettersOf(text);
  if (letters.length < MIN_LETTERS || letters.length > MAX_LETTERS) return false;
  for (const ch of text) {
    if (SEPARATOR.test(ch)) continue;
    const lower = ch.toLowerCase();
    if (!lang.wordLetterPattern.test(lower) || !keys.includes(guessKey(lower, lang))) return false;
  }
  return !/^[\s'’-]|[\s'’-]$/.test(text);
}

// Bank words Galgespill can ask. Every entry keeps the bank word's own fields (id, points, nextReview …) so the
// weak-words-first picker works, plus: text (what is heard), shown (how it is written, German nouns with a capital),
// hint (first Norwegian meaning), key (identity).
export function galgespillPool(words, lang) {
  const keys = keyboardLetters(lang);
  const nouns = lang.capitalizeNouns ? germanNouns(words || []) : null;
  const seen = new Set();
  const pool = [];
  for (const w of words || []) {
    if (!w?.fr || !w?.no) continue;
    const text = bareText(w.fr, lang);
    const hint = firstMeaning(w.no);
    if (!hint || !isGalgeWord(text, lang, keys)) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const noun = !!nouns && (isGermanNoun(w, nouns) || /^\p{Lu}/u.test(text));
    pool.push({ ...w, text, shown: noun ? capitalise(text) : text, hint, key });
  }
  return pool;
}

export const canPlayGalgespill = (words, lang) => galgespillPool(words, lang).length >= GALGESPILL_MIN_WORDS;

// The order of a row: the first words are picked weak and due first (same picker as the other games), then the rest
// in random order. No word comes twice in one row.
export function wordOrder(pool, rng = Math.random) {
  const firstCount = pool.length > FIRST_BATCH ? FIRST_BATCH : Math.max(1, Math.ceil(pool.length / 2));
  const first = selectExerciseWords(pool, firstCount);
  const taken = new Set(first.map(w => w.key));
  const rest = pool.filter(w => !taken.has(w.key));
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...first, ...rest];
}

// ── One word ────────────────────────────────────────────────────────────────

// slots: one per character of the written word; separators are always shown.
export function newGame(entry, lang) {
  const slots = [...entry.shown].map(ch => (SEPARATOR.test(ch) ? { ch, sep: true } : { ch, key: guessKey(ch, lang) }));
  return { entry, slots, guessed: [], wrong: 0 };
}

export const isGuessed = (game, key) => game.guessed.includes(key);
export const inWord = (game, key) => game.slots.some(s => s.key === key);

// A new game state after a key press; the same state if the key was already used or the game is over.
export function guess(game, key) {
  if (isGuessed(game, key) || statusOf(game) !== "playing") return game;
  const hit = inWord(game, key);
  return { ...game, guessed: [...game.guessed, key], wrong: game.wrong + (hit ? 0 : 1) };
}

export function statusOf(game) {
  if (game.slots.every(s => s.sep || game.guessed.includes(s.key))) return "won";
  return game.wrong >= LIVES ? "lost" : "playing";
}

export const livesLeft = (game) => Math.max(0, LIVES - game.wrong);
export const canHear = (game) => game.wrong >= HELP_AFTER && statusOf(game) === "playing";

// What the word looks like now: the letter, or null for an unguessed one. When the game is over the whole word is
// shown, and the letters that were never guessed are marked (`missed`) in a lost game.
export function visibleSlots(game) {
  const status = statusOf(game);
  return game.slots.map(s => {
    const known = s.sep || game.guessed.includes(s.key);
    return { ch: s.ch, sep: !!s.sep, shown: known || status !== "playing", missed: !known && status === "lost" };
  });
}

// Right, wrong or not pressed, for a key of the keyboard.
export function keyState(game, key) {
  if (!isGuessed(game, key)) return "idle";
  return inWord(game, key) ? "hit" : "miss";
}

// The row is scored by the words solved before the first lost one.
export const galgespillScore = (solved) => solved;

// Which cyclist picture to show: 0 (full of energy) … LIVES (out of energy).
export const cyclistStage = (game) => Math.min(LIVES, game.wrong);

// Keyboard layout: 7 keys per row, 6 when there are many keys (29 with ä ö ü), the last row may be shorter.
export function keyRows(keys) {
  const perRow = keys.length <= 28 ? 7 : 6;
  const rows = [];
  for (let i = 0; i < keys.length; i += perRow) rows.push(keys.slice(i, i + perRow));
  return { rows, perRow };
}
