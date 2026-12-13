import { describe, it, expect } from "vitest";
import { PUZZLES, generateClues, computeConflicts, isSolved, isValidSave, repairSave } from "./sudokuLogic.js";

const DIFFICULTIES = ["lett", "middels", "vanskelig"];
// startGame seeds with puzzleIdx * 100 + rangeIndex + 1 (12 ranges); "Ny puzzle" keeps raising puzzleIdx.
const SEEDS = Array.from({ length: 30 }, (_, p) => Array.from({ length: 12 }, (_, r) => p * 100 + r + 1)).flat();

function fits(board, i, v) {
  const r = Math.floor(i / 9), c = i % 9;
  for (let k = 0; k < 9; k++) if (board[r * 9 + k] === v || board[k * 9 + c] === v) return false;
  const br = r - (r % 3), bc = c - (c % 3);
  for (let y = br; y < br + 3; y++) for (let x = bc; x < bc + 3; x++) if (board[y * 9 + x] === v) return false;
  return true;
}

// Backtracking solver: returns a solved board or null.
function solve(clues) {
  const b = [...clues];
  const step = () => {
    const i = b.indexOf(0);
    if (i < 0) return true;
    for (let v = 1; v <= 9; v++) {
      if (fits(b, i, v)) { b[i] = v; if (step()) return true; b[i] = 0; }
    }
    return false;
  };
  return step() ? b : null;
}

describe("Tallsudoku puzzles", () => {
  PUZZLES.forEach((p, n) => {
    it(`puzzle ${n + 1} has a valid solution that matches its clues`, () => {
      expect(isSolved(p.solution)).toBe(true);
      p.clues.forEach((v, i) => { if (v) expect(v).toBe(p.solution[i]); });
    });

    it(`puzzle ${n + 1} is solvable from its clues`, () => {
      expect(isSolved(solve(p.clues))).toBe(true);
    });

    DIFFICULTIES.forEach(diff => {
      it(`puzzle ${n + 1} is solvable on "${diff}" for every seed`, () => {
        for (const seed of SEEDS) {
          const clues = generateClues(p, diff, seed);
          expect(computeConflicts(clues).size).toBe(0);
          clues.forEach((v, i) => { if (v) expect(v).toBe(p.solution[i]); });
        }
        // Full solver run on a sample of seeds (every seed is covered above via the solution).
        for (const seed of SEEDS.slice(0, 5)) expect(isSolved(solve(generateClues(p, diff, seed)))).toBe(true);
      });
    });
  });
});

describe("isSolved", () => {
  const solved = PUZZLES[0].solution;

  it("rejects a board with empty cells", () => {
    expect(isSolved(solved.map((v, i) => (i === 40 ? 0 : v)))).toBe(false);
  });

  it("rejects a board with a repeated value", () => {
    const b = [...solved];
    b[0] = b[1];
    expect(isSolved(b)).toBe(false);
  });

  it("accepts any valid fill, not only the stored solution", () => {
    const relabelled = solved.map(v => (v % 9) + 1); // swapping digit names keeps every rule
    expect(relabelled).not.toEqual(solved);
    expect(isSolved(relabelled)).toBe(true);
  });
});

describe("repairSave", () => {
  it("fixes givens copied from the old, wrong solution of puzzle 3", () => {
    const p = PUZZLES[2];
    const clues = [...p.clues];
    const board = [...p.clues];
    clues[55] = board[55] = 4; // old wrong value; correct is 6
    const fixed = repairSave({ rangeId: "1-9", puzzleIdx: 2, difficulty: "lett", clues, board });
    expect(fixed.clues[55]).toBe(p.solution[55]);
    expect(fixed.board[55]).toBe(p.solution[55]);
    expect(computeConflicts(fixed.clues).size).toBe(0);
  });

  it("leaves a correct save and the user's own entries alone", () => {
    const p = PUZZLES[0];
    const board = [...p.clues];
    const empty = board.indexOf(0);
    board[empty] = 9;
    const fixed = repairSave({ puzzleIdx: 0, clues: p.clues, board });
    expect(fixed.board).toEqual(board);
    expect(fixed.clues).toEqual(p.clues);
  });
});

describe("Tallsudoku number words per language", () => {
  it("fr and de-CH have the same ranges, each with 9 words", async () => {
    const fr = (await import("../languages/fr.js")).default.numberRanges;
    const de = (await import("../languages/de-ch.js")).default.numberRanges;
    expect(de.map(r => r.id)).toEqual(fr.map(r => r.id));
    for (const r of [...fr, ...de]) expect(r.words).toHaveLength(9);
    expect(de.flatMap(r => r.words).some(w => w.includes("ß"))).toBe(false);
  });
});

describe("isValidSave", () => {
  it("accepts a full save and rejects broken ones", () => {
    const p = PUZZLES[0];
    expect(isValidSave({ puzzleIdx: 0, clues: p.clues, board: [...p.clues] })).toBe(true);
    expect(isValidSave(null)).toBe(false);
    expect(isValidSave({ clues: p.clues })).toBe(false);
    expect(isValidSave({ clues: p.clues, board: p.clues.slice(1) })).toBe(false);
    expect(isValidSave({ clues: p.clues, board: p.clues.map(() => "x") })).toBe(false);
  });
});
