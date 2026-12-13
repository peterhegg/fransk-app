// Tallsudoku puzzle data and rule checks, shared by SudokuScreen and its tests.
import { getActiveLang } from "../languages/index.js";

// ── Sudoku puzzles ────────────────────────────────────────────────────────────
export const PUZZLES = [
  {
    clues: [
      5,3,0, 0,7,0, 0,0,0,
      6,0,0, 1,9,5, 0,0,0,
      0,9,8, 0,0,0, 0,6,0,
      8,0,0, 0,6,0, 0,0,3,
      4,0,0, 8,0,3, 0,0,1,
      7,0,0, 0,2,0, 0,0,6,
      0,6,0, 0,0,0, 2,8,0,
      0,0,0, 4,1,9, 0,0,5,
      0,0,0, 0,8,0, 0,7,9,
    ],
    solution: [
      5,3,4, 6,7,8, 9,1,2,
      6,7,2, 1,9,5, 3,4,8,
      1,9,8, 3,4,2, 5,6,7,
      8,5,9, 7,6,1, 4,2,3,
      4,2,6, 8,5,3, 7,9,1,
      7,1,3, 9,2,4, 8,5,6,
      9,6,1, 5,3,7, 2,8,4,
      2,8,7, 4,1,9, 6,3,5,
      3,4,5, 2,8,6, 1,7,9,
    ],
  },
  {
    clues: [
      0,0,3, 0,2,0, 6,0,0,
      9,0,0, 3,0,5, 0,0,1,
      0,0,1, 8,0,6, 4,0,0,
      0,0,8, 1,0,2, 9,0,0,
      7,0,0, 0,0,0, 0,0,8,
      0,0,6, 7,0,8, 2,0,0,
      0,0,2, 6,0,9, 5,0,0,
      8,0,0, 2,0,3, 0,0,9,
      0,0,5, 0,1,0, 3,0,0,
    ],
    solution: [
      4,8,3, 9,2,1, 6,5,7,
      9,6,7, 3,4,5, 8,2,1,
      2,5,1, 8,7,6, 4,9,3,
      5,4,8, 1,3,2, 9,7,6,
      7,2,9, 5,6,4, 1,3,8,
      1,3,6, 7,9,8, 2,4,5,
      3,7,2, 6,8,9, 5,1,4,
      8,1,4, 2,5,3, 7,6,9,
      6,9,5, 4,1,7, 3,8,2,
    ],
  },
  {
    clues: [
      0,2,0, 0,0,0, 0,0,0,
      0,0,0, 6,0,0, 0,0,3,
      0,7,4, 0,8,0, 0,0,0,
      0,0,0, 0,0,3, 0,0,2,
      0,8,0, 0,4,0, 0,1,0,
      6,0,0, 5,0,0, 0,0,0,
      0,0,0, 0,1,0, 7,8,0,
      5,0,0, 0,0,9, 0,0,0,
      0,0,0, 0,0,0, 0,4,0,
    ],
    solution: [
      1,2,6, 4,3,7, 9,5,8,
      8,9,5, 6,2,1, 4,7,3,
      3,7,4, 9,8,5, 1,2,6,
      4,5,7, 1,9,3, 8,6,2,
      9,8,3, 2,4,6, 5,1,7,
      6,1,2, 5,7,8, 3,9,4,
      2,6,9, 3,1,4, 7,8,5,
      5,4,8, 7,6,9, 2,3,1,
      7,3,1, 8,5,2, 6,4,9,
    ],
  },
];

// ── Difficulty ────────────────────────────────────────────────────────────────
export const DIFF_LABELS = { lett: "Lett", middels: "Middels", vanskelig: "Vanskelig" };
export const DIFFICULTIES = Object.keys(DIFF_LABELS);

// Deterministic LCG shuffle
export function lcgShuffle(arr, seed) {
  const a = [...arr];
  let s = Math.abs(seed) || 42;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0x7FFFFFFF;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Returns 81-element clue array for the given difficulty
export function generateClues(puzzle, difficulty, seed) {
  if (difficulty === "middels") return [...puzzle.clues];

  const originalGiven = new Set(puzzle.clues.map((v, i) => v !== 0 ? i : -1).filter(i => i >= 0));

  if (difficulty === "lett") {
    // Add ~8 more cells from the solution (→ ~37 givens, 44 to fill)
    const notGiven = lcgShuffle(
      Array.from({ length: 81 }, (_, i) => i).filter(i => !originalGiven.has(i)),
      seed
    );
    const extra = new Set(notGiven.slice(0, 8));
    return puzzle.solution.map((v, i) => (originalGiven.has(i) || extra.has(i)) ? v : 0);
  }

  if (difficulty === "vanskelig") {
    // Remove ~9 cells from the original (→ ~20 givens, 61 to fill)
    const toRemove = new Set(lcgShuffle([...originalGiven], seed).slice(0, 9));
    return puzzle.solution.map((v, i) => (originalGiven.has(i) && !toRemove.has(i)) ? v : 0);
  }

  return [...puzzle.clues];
}

export function isConflict(board, row, col, val) {
  for (let c = 0; c < 9; c++) { if (c !== col && board[row * 9 + c] === val) return true; }
  for (let r = 0; r < 9; r++) { if (r !== row && board[r * 9 + col] === val) return true; }
  const br = Math.floor(row / 3) * 3, bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) for (let c = bc; c < bc + 3; c++) {
    if ((r !== row || c !== col) && board[r * 9 + c] === val) return true;
  }
  return false;
}

export function computeConflicts(board) {
  const set = new Set();
  for (let idx = 0; idx < 81; idx++) {
    if (!board[idx]) continue;
    if (isConflict(board, Math.floor(idx / 9), idx % 9, board[idx])) set.add(idx);
  }
  return set;
}

// Complete when every cell is filled and no row, column or box repeats a value.
// Checked against the rules, not one stored solution, so any valid fill counts.
export function isSolved(board) {
  return board.length === 81 && board.every(v => v >= 1 && v <= 9) && computeConflicts(board).size === 0;
}

// A stored game is only resumed when everything in it can be trusted; anything else is deleted
// by the screen and Peter gets the pick screen. The range must be one of the active language's.
// difficulty and elapsed were not always saved: missing means "middels" and 0, but a wrong value is invalid.
export const MAX_ELAPSED = 100 * 3600;

export function isValidSave(save, rangeIds = getActiveLang().numberRanges.map(r => r.id)) {
  if (!save || typeof save !== "object") return false;
  const full = (cells) => Array.isArray(cells) && cells.length === 81 && cells.every(v => Number.isInteger(v) && v >= 0 && v <= 9);
  if (!full(save.clues) || !full(save.board)) return false;
  if (!rangeIds.includes(save.rangeId)) return false;
  if (!Number.isInteger(save.puzzleIdx) || save.puzzleIdx < 0) return false;
  if (save.difficulty != null && !DIFFICULTIES.includes(save.difficulty)) return false;
  if (save.clues.some((v, i) => v !== 0 && save.board[i] !== v)) return false;
  if (save.elapsed != null && !(Number.isFinite(save.elapsed) && save.elapsed >= 0 && save.elapsed <= MAX_ELAPSED)) return false;
  return true;
}

// Time spent on a saved game, whole seconds. Saves from before the clock have none: 0.
export function readElapsed(save) {
  const e = save?.elapsed;
  return Number.isFinite(e) && e >= 0 && e <= MAX_ELAPSED ? Math.floor(e) : 0;
}

// Saves made before puzzle 3's solution was corrected can hold "lett" givens
// copied from the wrong solution. Replace such givens with the correct value.
export function repairSave(save) {
  const puzzle = PUZZLES[(save.puzzleIdx || 0) % PUZZLES.length];
  const clues = [...save.clues];
  const board = [...save.board];
  clues.forEach((v, i) => {
    if (v !== 0 && v !== puzzle.solution[i]) { clues[i] = puzzle.solution[i]; board[i] = puzzle.solution[i]; }
  });
  return { ...save, clues, board };
}

// ── Number words ──────────────────────────────────────────────────────────────
// Peter types the number word himself. Case, accents, hyphens and extra spaces do not matter.
export function normalizeWord(str) {
  return (str || "").toLowerCase().trim().replace(/\s+/g, " ")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-\s]+/g, " ").trim();
}
export function matchesWord(input, word) { return normalizeWord(input) === normalizeWord(word); }

// The value 1-9 of the word Peter typed in a number range, or null when it is not one of its nine words.
export function wordToValue(range, input) {
  if (!range || !normalizeWord(input)) return null;
  const i = range.words.findIndex(w => matchesWord(input, w));
  return i < 0 ? null : i + 1;
}

// What a cell shows for the value 1-9: base + (value - 1) * step.
export const rangeNumber = (range, value) => range.base + (value - 1) * (range.step || 1);
