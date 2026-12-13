// Pure crossword logic for the Kryssord game (package B of the games review).
// No React, no storage. A bank word's target-language text lives in `fr` for every language.
import { firstMeaning } from "./spillALogic.js";
import { capitalise, germanNouns, isGermanNoun } from "./german-nouns.js";

export const MIN_WORDS = 3;      // fewest usable bank words that start a crossword
export const MIN_LETTERS = 3;
export const MAX_LETTERS = 9;    // longest word: fits the widest grid
export const MAX_WORDS = 8;      // words placed in one crossword
export const MAX_COLS = 9;       // widest grid, so cells stay large on a 375 px phone
export const MAX_ROWS = 10;
const POOL_SIZE = 16;
const ATTEMPTS = 60;
const WORK = 2 * MAX_ROWS + 2 * MAX_LETTERS + 1;
const NO_SHARP_S = "ß";          // Swiss German always writes «ss»: the letter is never asked for or accepted

// ── Word choice ──────────────────────────────────────────────────────────────

function withoutArticle(raw, lang) {
  const w = String(raw || "").normalize("NFC").trim();
  return (lang?.articlePattern ? w.replace(lang.articlePattern, "") : w).trim();
}

export const normalizeWord = (raw, lang) => withoutArticle(raw, lang).toLowerCase();

export function isCrosswordWord(word, lang) {
  if (!word || word.length < MIN_LETTERS || word.length > MAX_LETTERS) return false;
  if (word.includes(NO_SHARP_S)) return false;
  return lang.wordLetterPattern.test(word);
}

// Bank words that can be placed: one word without article, 3-9 letters, only letters the
// language file allows (French «œ» words are left out as before; German «ß» is never used).
// `fr` is the lower-case answer, `shown` how it is written (German nouns with a capital).
export function eligibleWords(bankWords, lang) {
  const nouns = lang.capitalizeNouns ? germanNouns(bankWords || []) : null;
  const seen = new Set();
  const out = [];
  for (const w of bankWords || []) {
    const fr = normalizeWord(w?.fr, lang);
    if (!isCrosswordWord(fr, lang) || seen.has(fr)) continue;
    const no = String(w.no || "");
    const hint = firstMeaning(no) || no.trim();
    if (!hint) continue;
    seen.add(fr);
    // German nouns: known noun forms or article, or stored with a capital letter.
    const noun = !!nouns && (isGermanNoun(w, nouns) || /^\p{Lu}/u.test(withoutArticle(w.fr, lang)));
    out.push({ fr, no, hint, noun, shown: noun ? capitalise(fr) : fr });
  }
  return out;
}

export function shuffled(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// What the answer field keeps: letters the language allows, lower case, never «ß», at most `maxLength`.
export function sanitizeTyped(value, lang, maxLength = MAX_LETTERS) {
  const letters = [...String(value || "").normalize("NFC").toLowerCase()]
    .filter(ch => ch !== NO_SHARP_S && lang.wordLetterPattern.test(ch));
  return letters.slice(0, maxLength).join("");
}

// ── Grid builder ─────────────────────────────────────────────────────────────

function cellAt(grid, r, c) {
  return r < 0 || c < 0 || r >= WORK || c >= WORK ? "" : grid[r][c];
}

function wordCells(word, row, col, dir) {
  return Array.from(word, (letter, i) => ({ letter, r: dir === "across" ? row : row + i, c: dir === "across" ? col + i : col }));
}

// A word fits when it only crosses at equal letters (never along a placed word), never touches another word side by side or
// end to end, is not hidden inside another word, and keeps the grid within MAX_ROWS x MAX_COLS.
function canPlace(grid, box, word, row, col, dir) {
  const cells = wordCells(word, row, col, dir);
  const last = cells[cells.length - 1];
  const before = dir === "across" ? [row, col - 1] : [row - 1, col];
  const after = dir === "across" ? [last.r, last.c + 1] : [last.r + 1, last.c];
  if (cellAt(grid, ...before) || cellAt(grid, ...after)) return false;
  let crossings = 0;
  let lastWasCrossing = false;
  for (const { letter, r, c } of cells) {
    const here = cellAt(grid, r, c);
    if (here) {
      // Two crossings in a row would run along a word that is already placed.
      if (here !== letter || lastWasCrossing) return false;
      crossings++;
      lastWasCrossing = true;
    } else {
      lastWasCrossing = false;
      const a = dir === "across" ? [r - 1, c] : [r, c - 1];
      const b = dir === "across" ? [r + 1, c] : [r, c + 1];
      if (cellAt(grid, ...a) || cellAt(grid, ...b)) return false;
    }
  }
  if (crossings === word.length) return false;
  const rows = Math.max(box.maxR, last.r, row) - Math.min(box.minR, row, last.r) + 1;
  const cols = Math.max(box.maxC, last.c, col) - Math.min(box.minC, col, last.c) + 1;
  if (rows > MAX_ROWS || cols > MAX_COLS) return false;
  return { crossings, rows, cols };
}

function place(grid, box, entry) {
  for (const { letter, r, c } of wordCells(entry.fr, entry.row, entry.col, entry.dir)) {
    grid[r][c] = letter;
    box.minR = Math.min(box.minR, r); box.maxR = Math.max(box.maxR, r);
    box.minC = Math.min(box.minC, c); box.maxC = Math.max(box.maxC, c);
  }
}

function buildOnce(order, rng) {
  const grid = Array.from({ length: WORK }, () => Array(WORK).fill(""));
  const first = order[0];
  const startRow = Math.floor(WORK / 2);
  const startCol = Math.floor((WORK - first.fr.length) / 2);
  const box = { minR: startRow, maxR: startRow, minC: startCol, maxC: startCol };
  const firstEntry = { ...first, id: 0, row: startRow, col: startCol, dir: "across" };
  place(grid, box, firstEntry);
  const placed = [firstEntry];

  for (let k = 1; k < order.length && placed.length < MAX_WORDS; k++) {
    const cand = order[k];
    const options = [];
    const tried = new Set();
    for (const p of placed) {
      const dir = p.dir === "across" ? "down" : "across";
      for (let pi = 0; pi < p.fr.length; pi++) {
        for (let wi = 0; wi < cand.fr.length; wi++) {
          if (cand.fr[wi] !== p.fr[pi]) continue;
          const row = p.dir === "across" ? p.row - wi : p.row + pi;
          const col = p.dir === "across" ? p.col + pi : p.col - wi;
          const key = `${row},${col},${dir}`;
          if (tried.has(key)) continue;
          tried.add(key);
          const fit = canPlace(grid, box, cand.fr, row, col, dir);
          if (fit) options.push({ row, col, dir, area: fit.rows * fit.cols, crossings: fit.crossings, tie: rng() });
        }
      }
    }
    if (!options.length) continue;
    options.sort((a, b) => a.area - b.area || b.crossings - a.crossings || a.tie - b.tie);
    const best = options[0];
    const entry = { ...cand, id: placed.length, row: best.row, col: best.col, dir: best.dir };
    place(grid, box, entry);
    placed.push(entry);
  }
  return { placed, box };
}

// Trims the work grid to the used box and numbers the word starts row by row.
function finish({ placed, box }) {
  const rows = box.maxR - box.minR + 1;
  const cols = box.maxC - box.minC + 1;
  const words = placed.map(p => ({ ...p, row: p.row - box.minR, col: p.col - box.minC }));
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (const w of words) {
    for (const { letter, r, c } of wordCells(w.fr, w.row, w.col, w.dir)) {
      grid[r][c] = { letter, wordIds: [...(grid[r][c]?.wordIds || []), w.id] };
    }
  }
  const starts = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (words.some(w => w.row === r && w.col === c)) starts.push(`${r},${c}`);
    }
  }
  const numbered = words.map(w => ({ ...w, number: starts.indexOf(`${w.row},${w.col}`) + 1 }));
  return { grid, words: numbered, rows, cols };
}

// Tries many orders and keeps the crossword with most words, then the smallest area.
export function buildCrossword(candidates, rng = Math.random) {
  const pool = shuffled(candidates, rng).slice(0, POOL_SIZE);
  if (pool.length < 2) return null;
  let best = null;
  for (let i = 0; i < ATTEMPTS; i++) {
    const attempt = buildOnce(i === 0 ? pool : shuffled(pool, rng), rng);
    if (attempt.placed.length < 2) continue;
    const rows = attempt.box.maxR - attempt.box.minR + 1;
    const cols = attempt.box.maxC - attempt.box.minC + 1;
    attempt.cost = rows * 12 + cols;   // low first: a tall grid pushes the hint list down the page
    const better = !best || attempt.placed.length > best.placed.length
      || (attempt.placed.length === best.placed.length && attempt.cost < best.cost);
    if (better) best = attempt;
  }
  return best ? finish(best) : null;
}

export function makeCrossword(eligible, rng = Math.random) {
  return eligible.length >= MIN_WORDS ? buildCrossword(eligible, rng) : null;
}

// ── Play state ───────────────────────────────────────────────────────────────

export const isFilled = (word, typed) => (typed[word.id] || "").length === word.fr.length;
export const filledCount = (words, typed) => words.filter(w => isFilled(w, typed)).length;
export const anyTyped = (typed) => Object.values(typed).some(t => t);

// Across words by number, then down words by number: the order of the hint list.
export function wordOrder(words) {
  const byNumber = (a, b) => a.number - b.number || a.id - b.id;
  return [
    ...words.filter(w => w.dir === "across").sort(byNumber),
    ...words.filter(w => w.dir === "down").sort(byNumber),
  ];
}

// The next word (in list order) that is not filled yet, or null when all others are filled.
export function nextUnfilledId(order, typed, currentId) {
  const at = order.findIndex(w => w.id === currentId);
  for (let step = 1; step <= order.length; step++) {
    const w = order[(at + step + order.length) % order.length];
    if (w.id !== currentId && !isFilled(w, typed)) return w.id;
  }
  return null;
}

export function stepId(order, currentId, delta) {
  const at = order.findIndex(w => w.id === currentId);
  return order[(at + delta + order.length) % order.length].id;
}

// Tapping a cell picks a word through it; tapping again turns to the crossing word.
export function wordForCell(cell, selectedId) {
  const ids = cell?.wordIds || [];
  if (!ids.length) return selectedId;
  return ids.includes(selectedId) ? ids[(ids.indexOf(selectedId) + 1) % ids.length] : ids[0];
}

// The letter shown in a cell: from the selected word first, else from any word through it.
export function cellLetter(cell, r, c, words, typed, selectedId) {
  const ids = [...(cell.wordIds || [])].sort((a, b) => (b === selectedId) - (a === selectedId));
  for (const id of ids) {
    const w = words.find(x => x.id === id);
    const index = w.dir === "across" ? c - w.col : r - w.row;
    const ch = (typed[id] || "")[index];
    if (ch) return ch;
  }
  return "";
}

// ── Check, result, prompt ────────────────────────────────────────────────────

export function checkAnswers(words, typed) {
  const results = {};
  let correct = 0;
  for (const w of words) {
    const ok = String(typed[w.id] || "").toLowerCase().trim() === w.fr;
    results[w.id] = ok ? "correct" : "wrong";
    if (ok) correct++;
  }
  return {
    results, correct, wrong: words.length - correct, total: words.length,
    wrongWords: words.filter(w => results[w.id] === "wrong").map(w => ({ word: w, typed: typed[w.id] || "" })),
  };
}

// What the learner wrote, in the same style as the right answer (German nouns with a capital).
export function shownTyped(word, typed) {
  if (!typed) return "";
  return word.noun ? capitalise(typed) : typed;
}

// The time counts as a record only when every word is right.
export const isPerfect = (check) => check.wrong === 0;

export function buildExplainPrompt({ lang, level = "A1/A2", wrongWords }) {
  const wrongList = wrongWords
    .map(({ word, typed }) => `riktig "${word.shown}" (${word.hint}) — eleven skrev "${typed || "—"}"`)
    .join("; ");
  return `Norsk ${level}-elev løste et ${lang.nameNo} kryssord og stavet noen ord feil.\nSpråk: ${lang.promptName || lang.nameEn}.\nFeil: ${wrongList}\n\nStore og små bokstaver teller ikke som feil. Forklar på norsk (2-3 korte setninger) SPESIFIKT hva som er galt med stavingen for akkurat disse ordene. Gi én huskeregel for å huske riktig staving.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`;
}

// ── Cell size ────────────────────────────────────────────────────────────────

export const GRID_LOOK = { gap: 2, pad: 7, pageMargin: 40, maxCell: 40, minCell: 26, maxHeight: 330, maxWidth: 500, chrome: 170 };

// pad = board padding 6 + border 1. Biggest square cell that fits the phone's width and keeps the pinned block (grid, status line,
// hint, field) inside the visible height, so an open Android keyboard does not cover the field.
export function cellSizeFor(cols, rows, viewportWidth, viewportHeight = Infinity, look = GRID_LOOK) {
  const room = Math.min(viewportWidth, look.maxWidth) - look.pageMargin - 2 * look.pad - (cols - 1) * look.gap;
  const height = Math.min(look.maxHeight, viewportHeight - look.chrome);
  const tall = height - 2 * look.pad - (rows - 1) * look.gap;
  return Math.max(look.minCell, Math.min(look.maxCell, Math.floor(room / cols), Math.floor(tall / rows)));
}
