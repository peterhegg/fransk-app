// Pure helpers for Memory and Tidspress (package A of the games review).
import { shuffle, getQuizOptions } from "../utils.jsx";
import { pickGameWords } from "../components/frame/gameWords.js";
import { formatScore } from "../components/frame/gameRecord.js";

export const MEMORY_MIN_PAIRS = 4;
export const MEMORY_MAX_PAIRS = 8;
export const TIDSPRESS_MIN_WORDS = 8;
export const STREAK_FOR_BONUS = 5;

// «å bære / å ha på seg» → «å bære». Cards and questions show one meaning.
export const firstMeaning = (text) => String(text ?? "").split(/\s*\/\s*/)[0].trim();

const norm = (text) => firstMeaning(text).toLowerCase();

// Words that can be a Memory pair. Both sides need text, the two sides must
// differ, and no two cards on the board may look the same (same shown text).
export function memoryPool(words) {
  const seen = new Set();
  const pool = [];
  for (const w of words || []) {
    if (!w?.fr || !w?.no) continue;
    const fr = norm(w.fr);
    const no = norm(w.no);
    if (!fr || !no || fr === no || seen.has(fr) || seen.has(no)) continue;
    seen.add(fr);
    seen.add(no);
    pool.push(w);
  }
  return pool;
}

export const canPlayMemory = (words) => memoryPool(words).length >= MEMORY_MIN_PAIRS;

// The pieces of the board text that cannot be broken: each word, and each part of a hyphenated
// word up to and including its hyphen. The Memory board sizes its cards from the widest one.
export function memoryTokens(cards) {
  const tokens = new Set();
  for (const card of cards || []) {
    for (const word of String(card?.text ?? "").split(/\s+/)) {
      const parts = word.split(/[-–]/);
      parts.forEach((part, i) => { if (part) tokens.add(i < parts.length - 1 ? `${part}-` : part); });
    }
  }
  return [...tokens];
}

// 4 columns normally; 3 or 2 when the widest piece of text would not fit a card.
// Unknown width (not laid out yet) keeps 4.
export function memoryColumns(boardWidth, neededWidth, gap = 8) {
  if (!(boardWidth > 0)) return 4;
  for (const cols of [4, 3]) if ((boardWidth - gap * (cols - 1)) / cols >= neededWidth) return cols;
  return 2;
}

// Two cards per chosen word. Text is the first meaning only.
export function buildMemoryCards(chosen, mix = shuffle) {
  const cards = [];
  chosen.forEach((w, i) => {
    cards.push({ id: `fr-${i}`, pairId: i, side: "fr", text: firstMeaning(w.fr), word: w });
    cards.push({ id: `no-${i}`, pairId: i, side: "no", text: firstMeaning(w.no), word: w });
  });
  return mix(cards);
}

// One Memory board: weak and due words first (same picker as before), then 4-8 pairs.
export function memoryRound(words) {
  const pool = memoryPool(words);
  const pick = pickGameWords(pool, { count: 20, min: MEMORY_MIN_PAIRS });
  if (!pick.enough) return { enough: false, available: pool.length, cards: [] };
  const chosen = shuffle(pick.words).slice(0, MEMORY_MAX_PAIRS);
  return { enough: true, available: pool.length, cards: buildMemoryCards(chosen) };
}

// Words Tidspress can ask: both sides filled, one question per foreign word.
export function tidspressPool(words) {
  const seen = new Set();
  return (words || []).filter(w => {
    if (!w?.fr || !w?.no) return false;
    const key = norm(w.fr);
    if (!key || !firstMeaning(w.no) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const canPlayTidspress = (words) => tidspressPool(words).length >= TIDSPRESS_MIN_WORDS;

// 10 points per right answer, 1.5x from the fifth right answer in a row.
export const tidspressPoints = (streakAfter) => Math.round(10 * (streakAfter >= STREAK_FOR_BONUS ? 1.5 : 1));

// Four options. Words with the same Norwegian meaning are left out as wrong
// options, since they could be right too.
export function tidspressOptions(card, bank) {
  const meaning = norm(card.no);
  const others = bank.filter(w => norm(w.no) !== meaning);
  return getQuizOptions(card, others, true);
}

// «Forrige rekord: 350 → 420», only for a real new record with an old one.
export function recordSubtitle(result, unit = "points") {
  if (!result?.isRecord || result.previous == null) return undefined;
  return `Forrige rekord: ${formatScore(result.previous, unit)} → ${formatScore(result.score, unit)}`;
}
