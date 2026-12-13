import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import QuizExerciseScreen from "./QuizExerciseScreen.jsx";

vi.mock("../tts.js", () => ({ speak: vi.fn(), isSpeaking: () => false }));
vi.mock("../api.js", () => ({
  proxyFetch: vi.fn(async () => { throw new Error("offline"); }),
  apiErrorText: () => "",
}));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const card = { id: 1, fr: "le chat", no: "katten", level: 0 };

let root, container, onNext;
const render = (extra) => act(() => {
  root.render(<QuizExerciseScreen title="Gloseøvelse" queue={[card]} card={card} input="x" setInput={() => {}} checked={false} result=""
    stats={{ correct: 0, wrong: 0 }} history={[]} options={[]} mode="choice" onSubmit={() => {}} onNext={onNext} onBack={() => {}} speak={() => {}} onNav={() => {}} {...extra} />);
});
const click = text => {
  const button = [...container.querySelectorAll("button")].find(b => b.textContent.trim() === text);
  act(() => { button.click(); });
};
const pressEnter = () => act(() => { document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  onNext = vi.fn();
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("QuizExerciseScreen", () => {
  it("lists the missed words on the result screen", () => {
    render({ checked: true, result: "wrong", stats: { correct: 0, wrong: 1 } });
    render({ checked: true, result: "correct", stats: { correct: 1, wrong: 1 } });
    click("Se resultat");
    expect(container.textContent).toContain("Ord du bommet på");
    expect(container.textContent).toContain("le chat = katten");
  });

  it("says so when the explanation gets no answer", async () => {
    render({ checked: true, result: "wrong", isOnline: true });
    await act(async () => { [...container.querySelectorAll("button")].find(b => b.textContent.includes("Få tilbakemelding")).click(); });
    expect(container.querySelector('[role="alert"]').textContent).toBe("Fikk ikke svar. Prøv igjen.");
  });

  it("goes on with Enter only after the answer is shown", () => {
    render({ queue: [card, card] });
    pressEnter();
    expect(onNext).not.toHaveBeenCalled();
    render({ queue: [card, card], checked: true, result: "correct" });
    pressEnter();
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
