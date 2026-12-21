import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import MultipleChoiceOnlyScreen from "./MultipleChoiceOnlyScreen.jsx";

vi.mock("../tts.js", () => ({ speak: vi.fn(), isSpeaking: () => false }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const bank = [["le chat", "katten"], ["le chien", "hunden"], ["la maison", "huset"], ["le vélo", "sykkelen"]]
  .map(([fr, no], i) => ({ id: i + 1, fr, no, points: 4 }));

let root, container, speak;
function Harness(props) {
  const [words, setWords] = useState(bank);
  return <MultipleChoiceOnlyScreen words={words} setWords={setWords} title="Flervalg" onBack={() => {}} speak={speak} onNav={() => {}} {...props} />;
}
const today = () => JSON.parse(localStorage.getItem("fransk-activity-log") || "[]").at(-1);
beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = () => {};
  speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => { root.render(<Harness />); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const options = () => [...container.querySelectorAll(".ex-option")];
const prompt = () => bank.find(w => container.textContent.includes(w.fr) && !options().some(o => o.textContent === w.fr))
  ?? bank.find(w => container.textContent.includes(w.no));
const answer = pick => {
  const word = prompt();
  const reverse = options().some(o => o.textContent === word.fr);
  const right = reverse ? word.fr : word.no;
  const choice = options().find(o => pick === "right" ? o.textContent === right : o.textContent !== right);
  act(() => { choice.click(); });
  act(() => { [...container.querySelectorAll("button")].find(b => b.textContent === "Sjekk svar").click(); });
  return { right, chosen: choice.textContent, reverse };
};
const marked = mark => options().filter(o => o.dataset.mark === mark).map(o => o.textContent);

describe("MultipleChoiceOnlyScreen", () => {
  it("counts an answer as vocabulary, and as grammar for the grammar bank", () => {
    answer("right");
    expect(today()).toMatchObject({ answers: 1, vocab: 1, grammar: 0 });
    act(() => { root.render(<Harness key="grammar" answerKind="grammar" />); });
    answer("wrong");
    expect(today()).toMatchObject({ answers: 2, vocab: 1, grammar: 1 });
  });

  it("keeps the options and marks the right and the wrong one", () => {
    const { right, chosen } = answer("wrong");
    expect(options()).toHaveLength(4);
    expect(marked("correct")).toEqual([right]);
    expect(marked("wrong")).toEqual([chosen]);
    expect(container.querySelector('[data-feedback="wrong"]')).not.toBeNull();
  });

  it("marks only the right one after a correct answer", () => {
    const { right } = answer("right");
    expect(marked("correct")).toEqual([right]);
    expect(marked("wrong")).toEqual([]);
  });

  it("lets target-language options be heard only after answering", () => {
    for (let i = 0; i < 8; i++) {
      expect(container.querySelectorAll('.ex-option[aria-label^="Hør:"], .ex-option [aria-label^="Hør:"]')).toHaveLength(0);
      const { reverse, chosen } = answer("wrong");
      const heard = container.querySelectorAll('.ex-option [aria-label^="Hør:"]');
      expect(heard).toHaveLength(reverse ? 4 : 0);
      if (reverse) {
        act(() => { container.querySelector(`.ex-option [aria-label="Hør: ${chosen}"]`).click(); });
        expect(speak).toHaveBeenCalledWith(chosen, 0.85);
        return;
      }
      act(() => { [...container.querySelectorAll("button")].find(b => b.textContent === "Neste").click(); });
    }
    throw new Error("no reverse card");
  });

  it("has a speak button after a wrong answer in both directions", () => {
    const seen = new Set();
    for (let i = 0; i < 8 && seen.size < 2; i++) {
      const { reverse } = answer("wrong");
      seen.add(reverse);
      expect(container.textContent).toContain("Hør");
      act(() => { [...container.querySelectorAll("button")].find(b => b.textContent === "Neste").click(); });
    }
    expect(seen.size).toBe(2);
  });
});

describe("MultipleChoiceOnlyScreen with a minimum word count", () => {
  const show = count => act(() => {
    root.render(<MultipleChoiceOnlyScreen key={count} words={bank.slice(0, count)} setWords={() => {}} title="Grammatikkflervalg"
      minWords={3} tooFewMsg="Too few words" emptyMsg="No words" onBack={() => {}} speak={speak} onNav={() => {}} />);
  });

  it("shows the message instead of a question below the minimum", () => {
    show(2);
    expect(options()).toHaveLength(0);
    expect(container.textContent).toContain("Too few words");
  });

  it("keeps the empty message for an empty bank", () => {
    show(0);
    expect(container.textContent).toContain("No words");
  });

  it("asks questions at the minimum", () => {
    show(3);
    expect(options()).toHaveLength(3);
  });
});
