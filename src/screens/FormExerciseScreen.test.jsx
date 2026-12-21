import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ArticleExerciseScreen, ConjugationExerciseScreen } from "./FormExerciseScreen.jsx";
import { WORDS_KEY } from "../constants.js";

globalThis.React = React; // vitest.config has no React plugin; components rely on the automatic runtime
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

const render = (el) => act(() => { root.render(el); });
const button = (text) => [...container.querySelectorAll("button")].find(b => b.textContent.trim() === text);
const click = (text) => act(() => { button(text).click(); });
const answered = () => container.querySelector('[role="progressbar"]').getAttribute("aria-valuetext");
const type = (value) => {
  const input = container.querySelector("input");
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
};

describe("ArticleExerciseScreen", () => {
  const words = [
    { fr: "rue", no: "gaten", phonetic: "ry", forms: [["la rue", "n", "gaten"]] },
    { fr: "école", no: "skolen", phonetic: "ekol", forms: [["l'école", "n", "skolen"]] },
  ];

  it("keeps the progress stable and returns a missed card once", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const speak = vi.fn();
    render(<ArticleExerciseScreen words={words} onBack={() => {}} speak={speak} autoPlay onNav={() => {}} />);
    expect(answered()).toBe("0 av 2");
    click("le");
    expect(container.querySelector('[data-feedback="wrong"]').textContent).toContain("la rue");
    expect(answered()).toBe("0 av 2");
    expect(speak).toHaveBeenLastCalledWith("la rue");
    click("Neste");
    click("l'");
    click("Neste");
    click("la");
    click("Se resultat");
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(container.textContent).toMatch(/1\s*Riktige/);
  });
});

describe("ConjugationExerciseScreen", () => {
  it("shows which person to write before the answer", () => {
    render(<ConjugationExerciseScreen words={[{ fr: "comprendre", no: "å forstå", forms: [["nous comprenons", "pr", "vi forstår"]] }]} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    expect(container.textContent).toContain("vi ___");
    expect(container.textContent).not.toContain("nous comprenons");
  });

  const parler = [{ fr: "parler", no: "å snakke", forms: [["je parle", "pr", "jeg snakker"]] }];
  const feedback = () => container.querySelector("[data-feedback]").getAttribute("data-feedback");

  it("gives one more try for the wrong person before showing the answer", () => {
    const speak = vi.fn();
    render(<ConjugationExerciseScreen words={parler} onBack={() => {}} speak={speak} autoPlay onNav={() => {}} />);
    speak.mockClear();
    type("il parle");
    expect(feedback()).toBe("retry");
    expect(container.textContent).not.toContain("je parle");
    expect(speak).not.toHaveBeenCalled();
    type("il parle");
    expect(feedback()).toBe("wrong");
    expect(container.textContent).toContain("je parle");
  });

  it("does not save the internal review hint with a mastered word that is answered wrong", () => {
    const mastered = [{ ...parler[0], points: 20, level: 5, nextReview: 1, masteredRound: 3, retestRound: 30 }];
    let saved = mastered;
    const setWords = (update) => { saved = update(saved); };
    render(<ConjugationExerciseScreen words={mastered} setWords={setWords} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    type("il parle");
    expect(saved[0].points).toBe(18);
    expect(saved[0]).not.toHaveProperty("_srOverride");
    expect(JSON.parse(localStorage.getItem(WORDS_KEY))[0]).not.toHaveProperty("_srOverride");
  });

  it("returns the card when only the second try is right", () => {
    render(<ConjugationExerciseScreen words={parler} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    type("il parle");
    type("je parle");
    expect(container.textContent).toContain("Riktig nå!");
    click("Neste");
    expect(answered()).toBe("0 av 1");
  });
});
