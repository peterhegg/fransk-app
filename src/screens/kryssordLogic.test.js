import { describe, it, expect } from "vitest";
import fr from "../languages/fr.js";
import deCH from "../languages/de-ch.js";
import {
  MIN_WORDS, MAX_WORDS, MAX_COLS, MAX_ROWS, MAX_LETTERS,
  eligibleWords, makeCrossword, sanitizeTyped, checkAnswers, isPerfect, shownTyped, buildExplainPrompt, cellSizeFor,
  wordOrder, nextUnfilledId, stepId, wordForCell, filledCount, anyTyped, isFilled, cellLetter,
} from "./kryssordLogic.js";

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FR_BANK = [
  { fr: "le chat", no: "katten" }, { fr: "l'eau", no: "vannet" }, { fr: "la sœur", no: "søsteren" },
  { fr: "aujourd'hui", no: "i dag" }, { fr: "à", no: "til" }, { fr: "porter", no: "å bære / å ha på seg" },
  { fr: "le chat", no: "hannkatten" }, { fr: "un ami", no: "en venn" }, { fr: "très bien", no: "veldig bra" },
  { fr: "boulangerie", no: "bakeri" }, { fr: "château", no: "slott" }, { fr: "ça", no: "det" }, { fr: "maison", no: "" },
];
const DE_BANK = [
  { fr: "der Hund", no: "hunden" }, { fr: "das Haus", no: "huset" }, { fr: "gehen", no: "å gå" },
  { fr: "Straße", no: "gate (ß)" }, { fr: "die Strasse", no: "gata" }, { fr: "Brot", no: "brødet", forms: [["Brot", "n", "brødet"]] },
  { fr: "Mädchen", no: "jenta" }, { fr: "schnell", no: "rask" }, { fr: "ein Apfel", no: "et eple" },
];

describe("word choice", () => {
  it("French: strips articles, drops œ, apostrophes, too short/long, duplicates and words without a hint", () => {
    const out = eligibleWords(FR_BANK, fr);
    expect(out.map(w => w.fr)).toEqual(["chat", "eau", "porter", "ami", "château"]);
    expect(out.every(w => w.noun === false && w.shown === w.fr)).toBe(true);
  });

  it("the hint is the first meaning only", () => {
    const porter = eligibleWords(FR_BANK, fr).find(w => w.fr === "porter");
    expect(porter.hint).toBe("å bære");
    expect(porter.no).toBe("å bære / å ha på seg");
  });

  it("de-CH: German nouns get a capital, verbs and adjectives do not", () => {
    const out = eligibleWords(DE_BANK, deCH);
    const shown = Object.fromEntries(out.map(w => [w.fr, w.shown]));
    expect(shown).toMatchObject({ hund: "Hund", haus: "Haus", strasse: "Strasse", brot: "Brot", mädchen: "Mädchen", apfel: "Apfel", gehen: "gehen", schnell: "schnell" });
  });

  it("de-CH: never ß, neither in the word list nor in what can be typed", () => {
    const out = eligibleWords(DE_BANK, deCH);
    expect(out.some(w => w.fr.includes("ß"))).toBe(false);
    expect(sanitizeTyped("Straße", deCH)).toBe("strae");
    expect(sanitizeTyped("ß", deCH)).toBe("");
    expect(sanitizeTyped("ÄÖÜ äöü", deCH)).toBe("äöüäöü");
  });

  it("length limits come from the grid, not from the language", () => {
    expect(MAX_LETTERS).toBe(9);
    const long = eligibleWords([{ fr: "boulangerie", no: "bakeri" }, { fr: "chat", no: "katt" }], fr);
    expect(long.map(w => w.fr)).toEqual(["chat"]);
  });

  it("typing keeps only the language's letters, lower case, and stops at the word length", () => {
    expect(sanitizeTyped("ÉTAPE12!", fr, 5)).toBe("étape");
    expect(sanitizeTyped("l'eau", fr)).toBe("leau");
    expect(sanitizeTyped("étapes", fr, 5)).toBe("étape");
  });
});

// Every crossing and every run of letters in the finished grid must be a real, listed word.
function validate(cw) {
  const { grid, words, rows, cols } = cw;
  expect(rows).toBeLessThanOrEqual(MAX_ROWS);
  expect(cols).toBeLessThanOrEqual(MAX_COLS);
  expect(words.length).toBeLessThanOrEqual(MAX_WORDS);
  expect(new Set(words.map(w => w.fr)).size).toBe(words.length);
  expect(new Set(words.map(w => w.id)).size).toBe(words.length);

  const covered = new Set();
  for (const w of words) {
    for (let i = 0; i < w.fr.length; i++) {
      const r = w.dir === "across" ? w.row : w.row + i;
      const c = w.dir === "across" ? w.col + i : w.col;
      expect(grid[r]?.[c]?.letter, `${w.fr} letter ${i}`).toBe(w.fr[i]);
      expect(grid[r][c].wordIds).toContain(w.id);
      covered.add(`${r},${c}`);
    }
  }
  let letters = 0;
  grid.forEach((row, r) => row.forEach((cell, c) => {
    if (!cell) return;
    letters++;
    expect(covered.has(`${r},${c}`)).toBe(true);
    expect(cell.wordIds.length).toBeLessThanOrEqual(2);
  }));
  expect(covered.size).toBe(letters);

  const runs = [];
  for (let r = 0; r < rows; r++) {
    let start = -1;
    for (let c = 0; c <= cols; c++) {
      const on = c < cols && grid[r][c];
      if (on && start < 0) start = c;
      if (!on && start >= 0) { if (c - start >= 2) runs.push({ dir: "across", row: r, col: start, len: c - start }); start = -1; }
    }
  }
  for (let c = 0; c < cols; c++) {
    let start = -1;
    for (let r = 0; r <= rows; r++) {
      const on = r < rows && grid[r][c];
      if (on && start < 0) start = r;
      if (!on && start >= 0) { if (r - start >= 2) runs.push({ dir: "down", row: start, col: c, len: r - start }); start = -1; }
    }
  }
  expect(runs.length).toBe(words.length);
  for (const run of runs) {
    expect(words.some(w => w.dir === run.dir && w.row === run.row && w.col === run.col && w.fr.length === run.len), `run ${JSON.stringify(run)}`).toBe(true);
  }

  // One piece: walk from the first letter over neighbouring letters.
  const first = [...covered][0];
  const seen = new Set([first]);
  const todo = [first];
  while (todo.length) {
    const [r, c] = todo.pop().split(",").map(Number);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${r + dr},${c + dc}`;
      if (covered.has(key) && !seen.has(key)) { seen.add(key); todo.push(key); }
    }
  }
  expect(seen.size).toBe(covered.size);

  // Numbers: one per start cell, counted row by row.
  const starts = [...new Set(words.map(w => `${w.row},${w.col}`))]
    .sort((a, b) => { const [ar, ac] = a.split(",").map(Number); const [br, bc] = b.split(",").map(Number); return ar - br || ac - bc; });
  for (const w of words) expect(w.number).toBe(starts.indexOf(`${w.row},${w.col}`) + 1);
}

describe("grid builder", () => {
  const frWords = eligibleWords(Object.values(fr.staticVocab).flat(), fr);
  const deWords = eligibleWords(Object.values(deCH.staticVocab).flat(), deCH);

  it("has enough words to test with", () => {
    expect(frWords.length).toBeGreaterThan(100);
    expect(deWords.length).toBeGreaterThan(50);
  });

  it("French: 120 seeds give valid, connected grids of at most 9 x 10", () => {
    for (let seed = 1; seed <= 120; seed++) {
      const cw = makeCrossword(frWords, seeded(seed));
      expect(cw, `seed ${seed}`).not.toBeNull();
      expect(cw.words.length, `seed ${seed}`).toBeGreaterThanOrEqual(6);
      validate(cw);
    }
  });

  it("de-CH: 120 seeds give valid grids, no ß, nouns marked", () => {
    for (let seed = 1; seed <= 120; seed++) {
      const cw = makeCrossword(deWords, seeded(seed));
      expect(cw, `seed ${seed}`).not.toBeNull();
      validate(cw);
      expect(cw.words.some(w => w.fr.includes("ß"))).toBe(false);
    }
    const cw = makeCrossword(deWords, seeded(3));
    expect(cw.words.every(w => (w.noun ? w.shown[0] !== w.shown[0].toLowerCase() : w.shown === w.fr))).toBe(true);
  });

  it("small banks: below the minimum there is no crossword, at the minimum there is", () => {
    const four = eligibleWords([{ fr: "porter", no: "å bære" }, { fr: "parler", no: "å snakke" }, { fr: "manger", no: "å spise" }, { fr: "arriver", no: "å komme" }], fr);
    expect(makeCrossword(four.slice(0, MIN_WORDS - 1), seeded(1))).toBeNull();
    const three = makeCrossword(four.slice(0, MIN_WORDS), seeded(1));
    expect(three).not.toBeNull();
    validate(three);
    const all = makeCrossword(four, seeded(1));
    expect(all.words.length).toBeGreaterThanOrEqual(3);
    validate(all);
  });

  it("words that never cross give no crossword", () => {
    const apart = eligibleWords([{ fr: "aaa", no: "a" }, { fr: "bbb", no: "b" }, { fr: "ccc", no: "c" }], fr);
    expect(makeCrossword(apart, seeded(1))).toBeNull();
  });
});

describe("play state", () => {
  const cw = makeCrossword(eligibleWords(Object.values(fr.staticVocab).flat(), fr), seeded(5));
  const order = wordOrder(cw.words);

  it("lists across words by number, then down words by number", () => {
    const dirs = order.map(w => w.dir);
    expect(dirs.join(",")).toBe([...dirs].sort((a, b) => (a === "across" ? -1 : 1) - (b === "across" ? -1 : 1)).join(","));
    const across = order.filter(w => w.dir === "across").map(w => w.number);
    expect(across).toEqual([...across].sort((a, b) => a - b));
  });

  it("counts filled words and finds the next one that is not filled", () => {
    const typed = {};
    expect(anyTyped(typed)).toBe(false);
    typed[order[0].id] = order[0].fr;
    expect(isFilled(order[0], typed)).toBe(true);
    expect(filledCount(cw.words, typed)).toBe(1);
    expect(anyTyped(typed)).toBe(true);
    expect(nextUnfilledId(order, typed, order[0].id)).toBe(order[1].id);
    for (const w of order) typed[w.id] = w.fr;
    expect(nextUnfilledId(order, typed, order[0].id)).toBeNull();
    typed[order[3].id] = order[3].fr.slice(0, 1);
    expect(nextUnfilledId(order, typed, order[0].id)).toBe(order[3].id);
    expect(nextUnfilledId(order, typed, order[3].id)).toBeNull();
  });

  it("steps through the list and wraps around", () => {
    expect(stepId(order, order[order.length - 1].id, 1)).toBe(order[0].id);
    expect(stepId(order, order[0].id, -1)).toBe(order[order.length - 1].id);
  });

  it("tapping a cell picks a word through it, tapping again turns to the crossing word", () => {
    const crossing = cw.grid.flat().find(cell => cell?.wordIds.length === 2);
    const [a, b] = crossing.wordIds;
    expect(wordForCell(crossing, null)).toBe(a);
    expect(wordForCell(crossing, a)).toBe(b);
    expect(wordForCell(crossing, b)).toBe(a);
    expect(wordForCell(null, 4)).toBe(4);
  });

  it("a cell shows the selected word's letter first", () => {
    const crossing = cw.grid.flatMap((row, r) => row.map((cell, c) => ({ cell, r, c }))).find(x => x.cell?.wordIds.length === 2);
    const [a, b] = crossing.cell.wordIds;
    const wa = cw.words.find(w => w.id === a);
    const wb = cw.words.find(w => w.id === b);
    const idx = (w) => (w.dir === "across" ? crossing.c - w.col : crossing.r - w.row);
    const typed = { [a]: "x".repeat(idx(wa)) + "p", [b]: "y".repeat(idx(wb)) + "q" };
    expect(cellLetter(crossing.cell, crossing.r, crossing.c, cw.words, typed, a)).toBe("p");
    expect(cellLetter(crossing.cell, crossing.r, crossing.c, cw.words, typed, b)).toBe("q");
    expect(cellLetter(crossing.cell, crossing.r, crossing.c, cw.words, {}, a)).toBe("");
  });
});

describe("check and result", () => {
  const words = [
    { id: 0, fr: "chat", shown: "chat", hint: "katten", noun: false },
    { id: 1, fr: "hund", shown: "Hund", hint: "hunden", noun: true },
    { id: 2, fr: "maison", shown: "maison", hint: "huset", noun: false },
  ];

  it("all right is perfect; the time can be a record", () => {
    const res = checkAnswers(words, { 0: "chat", 1: "hund", 2: "MAISON " });
    expect(res).toMatchObject({ correct: 3, wrong: 0, total: 3, wrongWords: [] });
    expect(isPerfect(res)).toBe(true);
  });

  it("a wrong or empty word is not perfect and is listed with what was typed", () => {
    const res = checkAnswers(words, { 0: "chat", 1: "hnud" });
    expect(res.correct).toBe(1);
    expect(res.wrong).toBe(2);
    expect(isPerfect(res)).toBe(false);
    expect(res.wrongWords.map(x => [x.word.fr, x.typed])).toEqual([["hund", "hnud"], ["maison", ""]]);
  });

  it("what was typed is shown in the same style as the right answer", () => {
    expect(shownTyped(words[1], "hnud")).toBe("Hnud");
    expect(shownTyped(words[0], "chta")).toBe("chta");
    expect(shownTyped(words[0], "")).toBe("");
  });
});

describe("AI prompt", () => {
  const wrongWords = [{ word: { fr: "hund", shown: "Hund", hint: "hunden" }, typed: "hnud" }];

  it("names the language from the language file", () => {
    const de = buildExplainPrompt({ lang: deCH, wrongWords });
    expect(de).toContain("tysk kryssord");
    expect(de).toContain("Standard German as written in Switzerland");
    expect(de).not.toMatch(/fransk|french/i);
    expect(de).toContain('riktig "Hund" (hunden) — eleven skrev "hnud"');
    const f = buildExplainPrompt({ lang: fr, wrongWords: [{ word: { fr: "chat", shown: "chat", hint: "katten" }, typed: "" }] });
    expect(f).toContain("fransk kryssord");
    expect(f).toContain("French");
    expect(f).not.toMatch(/tysk|german/i);
    expect(f).toContain('eleven skrev "—"');
  });
});

describe("cell size", () => {
  it("is larger than the old 25 px on a 375 px phone", () => {
    expect(cellSizeFor(9, 8, 375, 812)).toBeGreaterThanOrEqual(33);
    expect(cellSizeFor(9, 9, 375, 812)).toBeGreaterThanOrEqual(30);
    expect(cellSizeFor(9, 10, 375, 812)).toBeGreaterThanOrEqual(28);
  });

  it("never goes below 26 or above 40 px", () => {
    expect(cellSizeFor(9, 10, 320, 600)).toBeGreaterThanOrEqual(26);
    expect(cellSizeFor(5, 5, 900, 1200)).toBe(40);
  });

  it("shrinks with the width and with an open keyboard, so the field stays in view", () => {
    expect(cellSizeFor(9, 9, 360, 812)).toBeLessThanOrEqual(cellSizeFor(9, 9, 411, 812));
    const open = cellSizeFor(9, 9, 375, 440);
    expect(open).toBeLessThan(cellSizeFor(9, 9, 375, 812));
    const boardHeight = 9 * open + 8 * 2 + 14;
    expect(boardHeight).toBeLessThanOrEqual(440 - 170 + 2);
  });

  it("the grid never grows wider than the screen", () => {
    for (const width of [320, 360, 375, 390, 411]) {
      const cell = cellSizeFor(9, 9, width, 812);
      expect(9 * cell + 8 * 2 + 14 + 40).toBeLessThanOrEqual(width);
    }
  });
});
