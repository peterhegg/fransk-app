import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import DagensExerciseScreen from "./DagensExerciseScreen.jsx";

vi.mock("../tts.js", () => ({ speak: vi.fn(), isSpeaking: () => false, isSpeakingText: () => false, stop: vi.fn() }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = [{ fr: "le chat", no: "katten" }];
const base = { title: "Dagens fem gloser", dailyWords: words, queue: words, card: words[0], input: "", setInput: () => {}, checked: false, result: "", stats: { correct: 0, wrong: 0 }, onBack: () => {}, speak: () => {}, onNav: () => {}, onSubmit: () => {}, onNext: () => {}, onStartExercise: () => {} };

let root, container;
const render = props => act(() => { root.render(<DagensExerciseScreen {...base} {...props} />); });
const button = text => [...container.querySelectorAll("button")].find(b => b.textContent.trim().startsWith(text));
const type = (input, value) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => { set.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); });
};
const enter = input => act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("Dagens gloser, copy phase", () => {
  it("asks for both fields, moves focus with Enter and runs every round", () => {
    const onStartExercise = vi.fn();
    render({ phase: 0, exerciseRounds: 2, onStartExercise });
    for (let round = 1; round <= 2; round++) {
      expect(container.textContent).toContain(`Ord 1 av 1 · runde ${round} av 2`);
      const [no, fr] = container.querySelectorAll("input");
      enter(no);
      expect(document.activeElement).toBe(fr);
      enter(fr);
      expect(document.activeElement).toBe(no);
      type(no, "katten");
      enter(no);
      expect(document.activeElement).toBe(fr);
      type(fr, "le chat");
      enter(fr);
      expect(container.querySelectorAll('[data-feedback="correct"]')).toHaveLength(2);
      act(() => { button(round === 2 ? "Start testing" : "Neste").click(); });
    }
    expect(onStartExercise).toHaveBeenCalledTimes(1);
  });
});

describe("Dagens gloser, test phases", () => {
  it("says which part and direction, without language names hard coded", () => {
    render({ phase: 2, card: { ...words[0], reverse: true } });
    expect(container.textContent).toContain("Oversett til fransk.");
    expect(container.textContent).toContain("Del 2 av 2 — til fransk");
    expect(container.textContent).toContain("katten");
    expect(container.textContent).not.toContain("le chat");
  });

  it("shows the answer and offers another try after a miss", () => {
    render({ phase: 1, queue: [words[0], words[0]], checked: true, result: "wrong", input: "hund", stats: { correct: 0, wrong: 1 } });
    expect(container.querySelector('[data-feedback="wrong"]').textContent).toContain("katten");
    expect(button("Prøv igjen")).toBeTruthy();
  });

  it("lists the learned words with sound on the summary", () => {
    render({ phase: 3 });
    expect(container.querySelector('[aria-label="Hør: le chat"]')).not.toBeNull();
    expect(button("Tilbake til hjem")).toBeTruthy();
  });
});
