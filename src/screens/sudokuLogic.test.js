import { describe, it, expect } from "vitest";
import {
  PUZZLES, generateClues, computeConflicts, isSolved, isValidSave, repairSave, readElapsed, normalizeWord, matchesWord, wordToValue,
  rangeNumber, MAX_ELAPSED,
} from "./sudokuLogic.js";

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

  it.each([["fr", "../languages/fr.js"], ["de-CH", "../languages/de-ch.js"]])(
    "%s: the nine words of a range stay different once normalised, so a typed word means one number", async (_id, path) => {
      const ranges = (await import(path)).default.numberRanges;
      for (const r of ranges) {
        expect(new Set(r.words.map(normalizeWord)).size, `range ${r.id}`).toBe(9);
        // Every word finds itself, also written in capitals and without accents or hyphens.
        r.words.forEach((w, i) => {
          expect(wordToValue(r, w)).toBe(i + 1);
          expect(wordToValue(r, w.toUpperCase())).toBe(i + 1);
          expect(wordToValue(r, w.replace(/-/g, " "))).toBe(i + 1);
        });
      }
    });

  it("each number is base + (value - 1) * step", async () => {
    const fr = (await import("../languages/fr.js")).default.numberRanges;
    const by = Object.fromEntries(fr.map(r => [r.id, r]));
    expect([1, 9].map(v => rangeNumber(by["1-9"], v))).toEqual([1, 9]);
    expect([1, 9].map(v => rangeNumber(by["21-29"], v))).toEqual([21, 29]);
    expect([1, 2, 9].map(v => rangeNumber(by["10-90"], v))).toEqual([10, 20, 90]);
    expect([1, 5, 9].map(v => rangeNumber(by["100-900"], v))).toEqual([100, 500, 900]);
  });
});

describe("number word matching", () => {
  it("ignores case, accents, hyphens and extra spaces", () => {
    expect(normalizeWord("  Vingt-ET   un ")).toBe("vingt et un");
    expect(normalizeWord("zwölf")).toBe("zwolf");
    expect(normalizeWord("fünfundzwanzig")).toBe("funfundzwanzig");
    expect(normalizeWord(undefined)).toBe("");
    expect(matchesWord("Vingt-et-un", "vingt et un")).toBe(true);
    expect(matchesWord("ZWOELF", "zwölf")).toBe(false);
    expect(matchesWord("zwolf", "zwölf")).toBe(true);
  });

  it("finds the value 1-9 of a typed word, or null", () => {
    const range = { base: 1, words: ["un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf"] };
    expect(wordToValue(range, "Trois")).toBe(3);
    expect(wordToValue(range, " neuf ")).toBe(9);
    expect(wordToValue(range, "dix")).toBeNull();
    expect(wordToValue(range, "")).toBeNull();
    expect(wordToValue(range, "   ")).toBeNull();
    expect(wordToValue(range, "tr")).toBeNull();
    expect(wordToValue(null, "un")).toBeNull();
  });

  it("does not accept a word from another range", async () => {
    const fr = (await import("../languages/fr.js")).default.numberRanges;
    const r19 = fr.find(r => r.id === "1-9");
    const r2129 = fr.find(r => r.id === "21-29");
    expect(wordToValue(r19, "vingt-deux")).toBeNull();
    expect(wordToValue(r2129, "deux")).toBeNull();
  });
});

describe("isValidSave", () => {
  const p = PUZZLES[0];
  const good = () => ({ rangeId: "21-29", puzzleIdx: 0, difficulty: "middels", clues: [...p.clues], board: [...p.clues], elapsed: 75 });
  const withEntry = () => { const s = good(); s.board[s.board.indexOf(0)] = 9; return s; };

  it("accepts a full save, also one with entries and one from before the clock and the difficulty", () => {
    expect(isValidSave(good())).toBe(true);
    expect(isValidSave(withEntry())).toBe(true);
    const old = good();
    delete old.elapsed;
    delete old.difficulty;
    expect(isValidSave(old)).toBe(true);
    expect(isValidSave({ ...good(), elapsed: null })).toBe(true);
    expect(isValidSave({ ...good(), elapsed: 0 })).toBe(true);
  });

  it("rejects nothing, a non-object and a save without cell lists", () => {
    expect(isValidSave(null)).toBe(false);
    expect(isValidSave(undefined)).toBe(false);
    expect(isValidSave("save")).toBe(false);
    expect(isValidSave(42)).toBe(false);
    expect(isValidSave({})).toBe(false);
    expect(isValidSave({ rangeId: "21-29", puzzleIdx: 0 })).toBe(false);
    expect(isValidSave({ ...good(), board: undefined })).toBe(false);
    expect(isValidSave({ ...good(), clues: undefined })).toBe(false);
  });

  it("rejects cell lists of the wrong size or with wrong values", () => {
    expect(isValidSave({ ...good(), board: p.clues.slice(1) })).toBe(false);
    expect(isValidSave({ ...good(), clues: [...p.clues, 0] })).toBe(false);
    expect(isValidSave({ ...good(), board: p.clues.map(() => "x") })).toBe(false);
    expect(isValidSave({ ...good(), board: p.clues.map((v, i) => (i === 3 ? 10 : v)) })).toBe(false);
    expect(isValidSave({ ...good(), board: p.clues.map((v, i) => (i === 3 ? -1 : v)) })).toBe(false);
    expect(isValidSave({ ...good(), board: p.clues.map((v, i) => (i === 3 ? 1.5 : v)) })).toBe(false);
  });

  it("rejects an unknown or missing rangeId", () => {
    expect(isValidSave({ ...good(), rangeId: "999-9999" })).toBe(false);
    expect(isValidSave({ ...good(), rangeId: undefined })).toBe(false);
    expect(isValidSave({ ...good(), rangeId: 21 })).toBe(false);
    expect(isValidSave({ ...good(), rangeId: "__proto__" })).toBe(false);
    expect(isValidSave(good(), ["1-9"])).toBe(false);
    expect(isValidSave({ ...good(), rangeId: "1-9" }, ["1-9"])).toBe(true);
  });

  it.each([[-1], [1.5], ["2"], [null], [undefined], [NaN], [Infinity]])("rejects puzzleIdx %s", (idx) => {
    expect(isValidSave({ ...good(), puzzleIdx: idx })).toBe(false);
  });

  it("accepts any whole puzzleIdx from 0 up (the number keeps growing with «Spill igjen»)", () => {
    expect(isValidSave({ ...good(), puzzleIdx: 0 })).toBe(true);
    expect(isValidSave({ ...good(), puzzleIdx: 47 })).toBe(true);
  });

  it("rejects an unknown difficulty", () => {
    expect(isValidSave({ ...good(), difficulty: "umulig" })).toBe(false);
    expect(isValidSave({ ...good(), difficulty: 3 })).toBe(false);
    expect(isValidSave({ ...good(), difficulty: "" })).toBe(false);
    for (const d of ["lett", "middels", "vanskelig"]) expect(isValidSave({ ...good(), difficulty: d })).toBe(true);
  });

  it("rejects a board that differs from the clues in a given square", () => {
    const s = good();
    const given = s.clues.findIndex(v => v !== 0);
    s.board[given] = (s.clues[given] % 9) + 1;
    expect(isValidSave(s)).toBe(false);
    const erased = good();
    erased.board[given] = 0;
    expect(isValidSave(erased)).toBe(false);
  });

  it.each([[-1], [NaN], [Infinity], ["75"], [MAX_ELAPSED + 1], [{}], [true]])("rejects elapsed %s", (elapsed) => {
    expect(isValidSave({ ...good(), elapsed })).toBe(false);
  });
});

describe("readElapsed", () => {
  it("reads whole seconds, and gives 0 for a missing or wrong value", () => {
    expect(readElapsed({ elapsed: 75 })).toBe(75);
    expect(readElapsed({ elapsed: 75.9 })).toBe(75);
    expect(readElapsed({ elapsed: 0 })).toBe(0);
    for (const bad of [undefined, null, -3, NaN, Infinity, "12", MAX_ELAPSED + 1]) expect(readElapsed({ elapsed: bad })).toBe(0);
    expect(readElapsed({})).toBe(0);
    expect(readElapsed(null)).toBe(0);
  });
});
