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
function Harness() {
  const [words, setWords] = useState(bank);
  return <MultipleChoiceOnlyScreen words={words} setWords={setWords} title="Flervalg" onBack={() => {}} speak={speak} onNav={() => {}} />;
}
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

const options = () => [...container.querySelectorAll("button.ex-option")];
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

  it("has a speak button after a wrong answer in both directions", () => {
    const seen = new Set();
    for (let i = 0; i < 8 && seen.size < 2; i++) {
      const { reverse } = answer("wrong");
      seen.add(reverse);
      expect(container.textContent).toContain("Les opp");
      act(() => { [...container.querySelectorAll("button")].find(b => b.textContent === "Neste").click(); });
    }
    expect(seen.size).toBe(2);
  });
});
