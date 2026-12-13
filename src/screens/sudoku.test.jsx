import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [],
}));

const here = dirname(fileURLToPath(import.meta.url));
const { default: SudokuScreen } = await import("./SudokuScreen.jsx");
const { PUZZLES } = await import("./sudokuLogic.js");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { default: fr } = await import("../languages/fr.js");

const RANGE = fr.numberRanges.find(r => r.id === "1-9");
const PUZZLE = PUZZLES[0];
const EMPTY = PUZZLE.clues.map((v, i) => (v === 0 ? i : -1)).filter(i => i >= 0);
const wordAt = (i) => RANGE.words[PUZZLE.solution[i] - 1];

let root, container, onBack, onNav, onGameComplete, speak;
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0); // puzzle 0
  onBack = vi.fn(); onNav = vi.fn(); onGameComplete = vi.fn(); speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete document.visibilityState;
});

const render = () => act(() => root.render(<SudokuScreen onBack={onBack} speak={speak} onNav={onNav} onGameComplete={onGameComplete} />));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const click = (el) => act(() => el.click());
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const cell = (i) => container.querySelector(`.sd-cell[data-idx="${i}"]`);
const input = () => container.querySelector(".sd-entry input");
const status = () => container.querySelector(".sd-status");
const clock = () => container.querySelector("[data-clock]").textContent;
const filled = () => container.querySelector("[data-filled]").textContent;
const insert = () => container.querySelector('[aria-label="Sett inn tallet"]');
const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
const typeInto = (value) => act(() => { setter.call(input(), value); input().dispatchEvent(new Event("input", { bubbles: true })); });
const startGame = (id = "1-9") => { render(); click(container.querySelector(`[data-range="${id}"]`)); };
// Tap a square, type a word, press →.
const enter = (i, word) => { click(cell(i)); typeInto(word); click(insert()); };
const fillAll = (except = []) => { for (const i of EMPTY) if (!except.includes(i)) enter(i, wordAt(i)); };
// Fills the board that is open now, whichever puzzle it is (the saved game holds its clues and puzzle number).
const fillCurrent = () => {
  const save = JSON.parse(localStorage.getItem("sudoku-save"));
  const puzzle = PUZZLES[save.puzzleIdx % PUZZLES.length];
  save.clues.forEach((v, i) => { if (v === 0) enter(i, RANGE.words[puzzle.solution[i] - 1]); });
};
const hide = (hidden) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
};
const savedGame = () => JSON.parse(localStorage.getItem("sudoku-save"));
const nearlyDone = (extra = {}) => {
  const board = [...PUZZLE.clues];
  for (const i of EMPTY) if (i !== EMPTY[0]) board[i] = PUZZLE.solution[i];
  return { rangeId: "1-9", puzzleIdx: 0, difficulty: "middels", clues: [...PUZZLE.clues], board, elapsed: 100, ...extra };
};

describe("Tallsudoku pick screen", () => {
  it("shows the standard instruction, the three difficulties with «Middels» chosen, and no record yet", () => {
    render();
    expect(container.textContent).toContain("Fyll inn tallene på fransk.");
    const radios = [...container.querySelectorAll('[role="radio"]')];
    expect(radios.map(r => r.textContent)).toEqual(["Lett", "Middels", "Vanskelig"]);
    expect(radios.map(r => r.getAttribute("aria-checked"))).toEqual(["false", "true", "false"]);
    expect(container.textContent).toContain("Ingen rekord ennå.");
  });

  it("«Start her» is on the first range only, and the ranges carry no level labels", () => {
    render();
    const ranges = [...container.querySelectorAll("[data-range]")];
    expect(ranges).toHaveLength(12);
    expect(ranges.filter(r => r.textContent.includes("Start her"))).toHaveLength(1);
    expect(ranges[0].textContent).toContain("Start her");
    for (const r of ranges) expect(r.textContent).not.toMatch(/Avansert|Middels|Lett|✓/);
  });

  it("the record follows the chosen difficulty", () => {
    localStorage.setItem("fransk-game-record-sudoku-lett", JSON.stringify({ score: 754, at: 1 }));
    render();
    expect(container.textContent).toContain("Ingen rekord ennå.");
    click(button("Lett"));
    expect(container.textContent).toContain("Rekord: 12:34");
    click(button("Vanskelig"));
    expect(container.textContent).toContain("Ingen rekord ennå.");
  });

  it("Tilbake on the pick screen goes to the hub", () => {
    render();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("Tallsudoku game", () => {
  it("opens a board with the pinned field first, the number card and 9 x 9 squares", () => {
    startGame();
    expect(container.querySelectorAll(".sd-cell")).toHaveLength(81);
    expect(filled()).toBe(`0/${EMPTY.length}`);
    expect(clock()).toBe("0:00");
    expect(container.querySelector("[role=progressbar]")).toBeTruthy();
    const order = [".sd-pin", ".sd-card", ".sd-grid"].map(sel => container.querySelector(sel));
    expect(order[0].compareDocumentPosition(order[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(order[1].compareDocumentPosition(order[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector(".sd-pin").contains(input())).toBe(true);
  });

  it("tells given squares from empty ones", () => {
    startGame();
    const given = PUZZLE.clues.findIndex(v => v !== 0);
    expect(cell(given).dataset.given).toBe("true");
    expect(cell(EMPTY[0]).dataset.given).toBe("false");
    expect(cell(given).getAttribute("aria-label")).toContain("gitt");
    expect(cell(EMPTY[0]).getAttribute("aria-label")).toContain("tom");
  });

  it("a tap on an empty square selects it, says where it is, and focuses the field in the same tap", () => {
    startGame();
    expect(status().textContent).toBe("Trykk en tom rute.");
    click(cell(EMPTY[0]));
    expect(cell(EMPTY[0]).dataset.selected).toBe("true");
    expect(status().textContent).toBe(`Rute: rad ${Math.floor(EMPTY[0] / 9) + 1}, kolonne ${(EMPTY[0] % 9) + 1}`);
    expect(document.activeElement).toBe(input());
  });

  it("marks the row, column and box of the selected square", () => {
    startGame();
    click(cell(EMPTY[0]));
    const peers = [...container.querySelectorAll('.sd-cell[data-peer="true"]')];
    expect(peers).toHaveLength(20);
    expect(cell(EMPTY[0]).dataset.peer).toBe("false");
  });

  it("a tap on a given square changes nothing and says so", () => {
    startGame();
    const given = PUZZLE.clues.findIndex(v => v !== 0);
    click(cell(given));
    expect(status().textContent).toBe("Den ruten er gitt.");
    expect(container.querySelector('.sd-cell[data-selected="true"]')).toBeNull();
  });

  it("an unknown word shakes the field and says it is not in the range; nothing is entered", () => {
    startGame();
    click(cell(EMPTY[0]));
    typeInto("quatorze");
    click(insert());
    expect(status().textContent).toBe("Det ordet finnes ikke i 1–9.");
    expect(status().dataset.kind).toBe("error");
    expect(status().querySelector("svg")).toBeTruthy();
    expect(container.querySelector(".sd-entry").className).toContain("fb-anim-wrong");
    expect(cell(EMPTY[0]).querySelector(".sd-n")).toBeNull();
    expect(filled()).toBe(`0/${EMPTY.length}`);
    expect(speak).not.toHaveBeenCalled();
    tick(600);
    expect(container.querySelector(".sd-entry").className).not.toContain("fb-anim-wrong");
    typeInto("trois");
    expect(status().textContent).toBe(`Rute: rad ${Math.floor(EMPTY[0] / 9) + 1}, kolonne ${(EMPTY[0] % 9) + 1}`);
  });

  it("a known word is entered, read aloud, counted and saved", () => {
    startGame();
    const i = EMPTY[0];
    enter(i, wordAt(i).toUpperCase());
    expect(cell(i).querySelector(".sd-n").textContent).toBe(String(PUZZLE.solution[i]));
    expect(cell(i).dataset.own).toBe("true");
    expect(speak).toHaveBeenCalledWith(wordAt(i));
    expect(filled()).toBe(`1/${EMPTY.length}`);
    expect(input().value).toBe("");
    expect(container.querySelector('.sd-cell[data-selected="true"]')).toBeNull();
    expect(savedGame().board[i]).toBe(PUZZLE.solution[i]);
  });

  it("Enter in the field also enters the word", () => {
    startGame();
    const i = EMPTY[1];
    click(cell(i));
    typeInto(wordAt(i));
    act(() => { input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    expect(cell(i).querySelector(".sd-n")).toBeTruthy();
  });

  it("the arrow and the cross are disabled until they make sense, and the cross clears an own number", () => {
    startGame();
    expect(insert().disabled).toBe(true);
    const clear = () => container.querySelector('[aria-label="Tøm ruten"]');
    expect(clear().disabled).toBe(true);
    const i = EMPTY[0];
    click(cell(i));
    expect(insert().disabled).toBe(true);
    typeInto("un");
    expect(insert().disabled).toBe(false);
    click(insert());
    click(cell(i));
    expect(clear().disabled).toBe(false);
    click(clear());
    expect(cell(i).querySelector(".sd-n")).toBeNull();
    expect(filled()).toBe(`0/${EMPTY.length}`);
  });

  it("a number that repeats in its row, column or box turns red with a cross", () => {
    startGame();
    // An empty square and a digit that a given square in the same row or column already holds.
    let target = null;
    for (const idx of EMPTY) {
      const k = PUZZLE.clues.findIndex((v, n) => v !== 0 && (Math.floor(n / 9) === Math.floor(idx / 9) || n % 9 === idx % 9));
      if (k >= 0) { target = [idx, PUZZLE.clues[k]]; break; }
    }
    enter(target[0], RANGE.words[target[1] - 1]);
    expect(cell(target[0]).dataset.conflict).toBe("true");
    expect(cell(target[0]).querySelector(".sd-x svg")).toBeTruthy();
    expect(cell(target[0]).getAttribute("aria-label")).toContain("samme tall to ganger");
    expect(container.querySelectorAll('.sd-cell[data-conflict="true"]').length).toBeGreaterThanOrEqual(2);
  });

  it("the number card shows the nine words, hides and shows, and a tap on a number reads it aloud", () => {
    startGame();
    const words = () => container.querySelectorAll("[data-numbers] button");
    expect(words()).toHaveLength(9);
    expect(button("Skjul tallene")).toBeTruthy();
    click(words()[2]);
    expect(speak).toHaveBeenCalledWith("trois", 0.85);
    click(button("Skjul tallene"));
    expect(words()).toHaveLength(0);
    expect(button("Vis tallene")).toBeTruthy();
    expect(container.textContent).not.toMatch(/fasit/i);
    click(button("Vis tallene"));
    expect(words()).toHaveLength(9);
  });

  it("the placeholder is fixed: it does not change while typing", () => {
    startGame();
    const before = input().placeholder;
    expect(before).toBe("f.eks. un");
    click(cell(EMPTY[0]));
    typeInto("t");
    typeInto("tr");
    expect(input().placeholder).toBe(before);
    expect(Math.random).toHaveBeenCalledTimes(1); // only the puzzle pick
  });
});

describe("Tallsudoku bottom menu", () => {
  it("steps aside while a board is open (the grid needs the room) and is back on the pick screen", () => {
    render();
    expect(button("Banken")).toBeTruthy();
    click(container.querySelector('[data-range="21-29"]'));
    expect(container.querySelector(".sd-grid")).toBeTruthy();
    expect(button("Banken")).toBeUndefined();
    expect(button("Hjem")).toBeUndefined();
    click(button("Tilbake"));
    expect(container.querySelector(".sd-grid")).toBeNull();
    expect(button("Banken")).toBeTruthy();
  });

  it("is back on the result screen", () => {
    localStorage.setItem("sudoku-save", JSON.stringify(nearlyDone()));
    render();
    click(container.querySelector("[data-resume]"));
    expect(button("Banken")).toBeUndefined();
    enter(EMPTY[0], wordAt(EMPTY[0]));
    expect(container.textContent).toContain("Sudoku fullført!");
    expect(button("Banken")).toBeTruthy();
  });
});

describe("Tallsudoku clock", () => {
  it("counts seconds, stands still while the page is hidden, and goes on when it is shown", () => {
    startGame();
    tick(3000);
    expect(clock()).toBe("0:03");
    hide(true);
    tick(30000);
    expect(clock()).toBe("0:03");
    hide(false);
    tick(2000);
    expect(clock()).toBe("0:05");
  });

  it("saves the time when the page is hidden", () => {
    startGame();
    tick(7000);
    hide(true);
    expect(savedGame().elapsed).toBe(7);
  });

  it("Tilbake saves the game with its time and shows the pick screen with «Fortsett»", () => {
    startGame();
    enter(EMPTY[0], wordAt(EMPTY[0]));
    tick(9000);
    click(button("Tilbake"));
    expect(onBack).not.toHaveBeenCalled();
    expect(container.querySelector("[data-range]")).toBeTruthy();
    expect(savedGame().elapsed).toBe(9);
    const resume = container.querySelector("[data-resume]");
    expect(resume.textContent).toContain("Fortsett der du slapp");
    expect(resume.textContent).toContain("1–9 · Middels · 0:09");
  });

  it("«Fortsett» opens the saved board and the clock goes on from the saved time", () => {
    startGame();
    enter(EMPTY[0], wordAt(EMPTY[0]));
    tick(9000);
    click(button("Tilbake"));
    click(container.querySelector("[data-resume]"));
    expect(clock()).toBe("0:09");
    expect(filled()).toBe(`1/${EMPTY.length}`);
    expect(cell(EMPTY[0]).querySelector(".sd-n").textContent).toBe(String(PUZZLE.solution[EMPTY[0]]));
    tick(2000);
    expect(clock()).toBe("0:11");
  });

  it("the bottom menu (leaving without Tilbake) saves the time too", () => {
    startGame();
    tick(4000);
    act(() => root.render(<div />));
    expect(savedGame().elapsed).toBe(4);
  });
});

describe("Tallsudoku finishing a board", () => {
  it("the last number shows the result with the time, saves the record per difficulty, and clears the saved game", () => {
    startGame();
    tick(5000);
    fillAll();
    expect(container.textContent).toContain("Sudoku fullført!");
    expect(container.textContent).toContain("1–9 · Middels");
    expect(container.textContent).toContain("0:05");
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.querySelectorAll(".sd-cell")).toHaveLength(0);
    expect(loadRecord("sudoku", "middels").score).toBe(5);
    expect(loadRecord("sudoku", "lett")).toBeNull();
    expect(localStorage.getItem("sudoku-save")).toBeNull();
    expect(onGameComplete).toHaveBeenCalledTimes(1);
  });

  it("a slower second round is no record and shows the old one; a faster one is", () => {
    startGame();
    tick(5000);
    fillAll();
    click(button("Spill igjen"));
    tick(9000);
    fillCurrent();
    expect(container.textContent).toContain("Sudoku fullført!");
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(container.textContent).toContain("Rekord: 0:05");
    expect(loadRecord("sudoku", "middels").score).toBe(5);
    click(button("Spill igjen"));
    tick(2000);
    fillCurrent();
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.textContent).toContain("Forrige rekord: 0:05 → 0:02");
    expect(loadRecord("sudoku", "middels").score).toBe(2);
  });

  it("«Spill igjen» gives a new board in the same range; «Bytt tallrekke» and Tilbake go to the pick screen", () => {
    startGame();
    fillAll();
    click(button("Spill igjen"));
    expect(container.querySelectorAll(".sd-cell")).toHaveLength(81);
    expect(filled()).toMatch(/^0\//);
    expect(savedGame().puzzleIdx).toBe(1);
    click(button("Tilbake"));
    expect(container.querySelector("[data-range]")).toBeTruthy();
    click(container.querySelector('[data-range="1-9"]'));
    fillAll();
    click(button("Bytt tallrekke"));
    expect(container.querySelector("[data-range]")).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("a record is kept per difficulty", () => {
    render();
    click(button("Vanskelig"));
    click(container.querySelector('[data-range="1-9"]'));
    const board = JSON.parse(JSON.stringify(savedGame()));
    expect(board.difficulty).toBe("vanskelig");
    const hardEmpty = board.clues.map((v, i) => (v === 0 ? i : -1)).filter(i => i >= 0);
    tick(3000);
    for (const i of hardEmpty) enter(i, RANGE.words[PUZZLE.solution[i] - 1]);
    expect(loadRecord("sudoku", "vanskelig").score).toBe(3);
    expect(loadRecord("sudoku", "middels")).toBeNull();
    expect(container.textContent).toContain("1–9 · Vanskelig");
  });

  it("a resumed board counts the saved time and the saved difficulty", () => {
    localStorage.setItem("sudoku-save", JSON.stringify(nearlyDone({ difficulty: "vanskelig" })));
    render();
    click(container.querySelector("[data-resume]"));
    expect(clock()).toBe("1:40");
    expect(container.textContent).not.toContain("Sudoku fullført!");
    tick(2000);
    enter(EMPTY[0], wordAt(EMPTY[0]));
    expect(container.textContent).toContain("Sudoku fullført!");
    expect(container.textContent).toContain("1:42");
    expect(loadRecord("sudoku", "vanskelig").score).toBe(102);
    expect(loadRecord("sudoku", "middels")).toBeNull();
  });
});

describe("Tallsudoku saved game that cannot be trusted", () => {
  const good = () => nearlyDone();
  const wrongGiven = () => { const s = good(); const g = s.clues.findIndex(v => v !== 0); s.board[g] = (s.clues[g] % 9) + 1; return s; };
  const CASES = {
    "not json": "{{{",
    "null": "null",
    "a number": "42",
    "no cells": JSON.stringify({ rangeId: "1-9", puzzleIdx: 0 }),
    "short board": JSON.stringify({ ...good(), board: good().board.slice(1) }),
    "unknown range": JSON.stringify({ ...good(), rangeId: "999-9999" }),
    "no range": JSON.stringify({ ...good(), rangeId: undefined }),
    "negative puzzle number": JSON.stringify({ ...good(), puzzleIdx: -1 }),
    "fractional puzzle number": JSON.stringify({ ...good(), puzzleIdx: 1.5 }),
    "text puzzle number": JSON.stringify({ ...good(), puzzleIdx: "2" }),
    "unknown difficulty": JSON.stringify({ ...good(), difficulty: "umulig" }),
    "board differs from the given squares": JSON.stringify(wrongGiven()),
    "negative time": JSON.stringify({ ...good(), elapsed: -5 }),
    "text time": JSON.stringify({ ...good(), elapsed: "100" }),
  };

  it.each(Object.entries(CASES))("%s: no «Fortsett», the save is deleted, no crash", (_name, raw) => {
    localStorage.setItem("sudoku-save", raw);
    render();
    expect(container.querySelector("[data-resume]")).toBeNull();
    expect(container.querySelector("[data-range]")).toBeTruthy();
    expect(localStorage.getItem("sudoku-save")).toBeNull();
  });

  it("a good save is kept and offered", () => {
    localStorage.setItem("sudoku-save", JSON.stringify(good()));
    render();
    expect(container.querySelector("[data-resume]")).toBeTruthy();
    expect(localStorage.getItem("sudoku-save")).not.toBeNull();
  });

  it("a save from before the clock and the difficulty is resumed with 0:00 and «Middels»", () => {
    const old = good();
    delete old.elapsed;
    delete old.difficulty;
    localStorage.setItem("sudoku-save", JSON.stringify(old));
    render();
    expect(container.querySelector("[data-resume]").textContent).toContain("1–9 · Middels · 0:00");
    click(container.querySelector("[data-resume]"));
    expect(clock()).toBe("0:00");
  });

  it("a save is repaired for givens copied from the old, wrong solution of puzzle 3", () => {
    const p3 = PUZZLES[2];
    const clues = [...p3.clues];
    const board = [...p3.clues];
    clues[55] = board[55] = 4; // old wrong value; correct is 6
    localStorage.setItem("sudoku-save", JSON.stringify({ rangeId: "1-9", puzzleIdx: 2, difficulty: "lett", clues, board }));
    render();
    click(container.querySelector("[data-resume]"));
    expect(cell(55).querySelector(".sd-n").textContent).toBe(String(p3.solution[55]));
  });
});

describe("Tallsudoku look", () => {
  const css = readFileSync(join(here, "../styles/spill-c.css"), "utf8");
  const jsx = readFileSync(join(here, "SudokuScreen.jsx"), "utf8");

  it("uses design tokens only: no accent colour (red in light French mode), no rgba, no hex colours", () => {
    for (const [name, src] of [["SudokuScreen.jsx", jsx], ["spill-c.css", css]]) {
      expect(src, `${name} must not use the accent colour`).not.toContain("--cream");
      expect(src, `${name} must not use rgba()`).not.toMatch(/rgba?\(/);
      expect(src, `${name} must not use hex colours`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });

  it("selected square and own numbers use the info colours; wrong uses the feedback colours", () => {
    expect(css).toMatch(/\.sd-cell\[data-selected="true"\][^}]*--color-info/);
    expect(css).toMatch(/\.sd-cell\{?[^}]*color: var\(--color-info\)/);
    expect(css).toMatch(/\.sd-cell\[data-conflict="true"\][^}]*--fb-wrong/);
    expect(css).toMatch(/color-mix\(in srgb, var\(--text\)/);
  });

  it("every control on the pick screen and in the entry row is at least 44 px", () => {
    for (const sel of [".sd-diff", ".sd-range", ".sd-resume", ".sd-card-toggle", ".sd-words .sd-num"]) {
      const rule = css.match(new RegExp(`${sel.replace(/\./g, "\\.")}\\s*\\{[^}]*min-height:\\s*(var\\(--ex-touch\\)|\\d+px)`));
      expect(rule, `${sel} needs a min-height`).toBeTruthy();
      const px = rule[1].startsWith("var") ? 52 : parseInt(rule[1], 10); // --ex-touch is 52 px
      expect(px, sel).toBeGreaterThanOrEqual(44);
    }
    expect(css).toMatch(/\.sd-btn\s*\{[^}]*width: var\(--ex-touch\); min-height: var\(--ex-touch\)/);
  });

  it("no text smaller than the exercise text size", () => {
    const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map(m => m[1].trim());
    for (const s of sizes) expect(s, `font-size ${s}`).toMatch(/var\(--ex-|^22px$|^19px$|max\(var\(--ex-small-size\)/);
  });
});
