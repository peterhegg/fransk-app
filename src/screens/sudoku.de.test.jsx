import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [],
}));

// This file runs in its own module registry: set the language before any import.
localStorage.setItem("sprakappen-lang", "de-CH");
const { default: SudokuScreen } = await import("./SudokuScreen.jsx");
const { PUZZLES } = await import("./sudokuLogic.js");
const { langNameNo } = await import("../content.js");
const { default: de } = await import("../languages/de-ch.js");

const RANGE = de.numberRanges.find(r => r.id === "21-29");
const PUZZLE = PUZZLES[0];
const EMPTY = PUZZLE.clues.map((v, i) => (v === 0 ? i : -1)).filter(i => i >= 0);

let root, container, speak;
beforeEach(() => {
  localStorage.setItem("sprakappen-lang", "de-CH");
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0);
  speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.removeItem("sudoku-save");
});

const render = () => act(() => root.render(<SudokuScreen onBack={() => {}} speak={speak} onNav={() => {}} onGameComplete={() => {}} />));
const click = (el) => act(() => el.click());
const cell = (i) => container.querySelector(`.sd-cell[data-idx="${i}"]`);
const input = () => container.querySelector(".sd-entry input");
const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
const typeInto = (value) => act(() => { setter.call(input(), value); input().dispatchEvent(new Event("input", { bubbles: true })); });
const enter = (i, word) => { click(cell(i)); typeInto(word); click(container.querySelector('[aria-label="Sett inn tallet"]')); };

describe("Tallsudoku in German (de-CH)", () => {
  it("runs on the German language file and names the language from it, never «fransk»", () => {
    expect(langNameNo).toBe("tysk");
    render();
    expect(container.textContent).toContain("Fyll inn tallene på tysk.");
    expect(container.textContent.toLowerCase()).not.toContain("fransk");
    const ranges = [...container.querySelectorAll("[data-range]")];
    expect(ranges[0].textContent).toContain("Start her");
    expect(ranges.filter(r => r.textContent.includes("Start her"))).toHaveLength(1);
  });

  it("plays 21–29 with the long compound words: they fit the card, are read aloud, and use no «ß»", () => {
    render();
    click(container.querySelector('[data-range="21-29"]'));
    const words = [...container.querySelectorAll("[data-numbers] button")];
    expect(words).toHaveLength(9);
    expect(words.map(w => w.textContent)).toEqual(RANGE.words.map((w, i) => `${21 + i}${w}`));
    expect(container.textContent).not.toContain("ß");
    expect(container.textContent.toLowerCase()).not.toContain("fransk");
    expect(container.querySelector(".sd-entry input").placeholder).toBe("f.eks. einundzwanzig");

    const i = EMPTY[0];
    const word = RANGE.words[PUZZLE.solution[i] - 1];
    enter(i, word.toUpperCase());
    expect(cell(i).querySelector(".sd-n").textContent).toBe(String(21 + PUZZLE.solution[i] - 1));
    expect(speak).toHaveBeenCalledWith(word);
  });

  it("an unknown word says it is not in the range, using the German range label", () => {
    render();
    click(container.querySelector('[data-range="21-29"]'));
    click(cell(EMPTY[0]));
    typeInto("dreissig");
    click(container.querySelector('[aria-label="Sett inn tallet"]'));
    expect(container.querySelector(".sd-status").textContent).toBe("Det ordet finnes ikke i 21–29.");
  });

  it("accepts a number word without umlauts (the keyboard on the phone makes them hard)", () => {
    render();
    click(container.querySelector('[data-range="1-9"]'));
    const five = PUZZLE.solution.findIndex((v, i) => v === 5 && PUZZLE.clues[i] === 0);
    enter(five, "funf");
    expect(cell(five).querySelector(".sd-n").textContent).toBe("5");
  });
});
