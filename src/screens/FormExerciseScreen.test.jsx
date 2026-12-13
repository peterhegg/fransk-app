import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ArticleExerciseScreen, ConjugationExerciseScreen } from "./FormExerciseScreen.jsx";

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

describe("ArticleExerciseScreen", () => {
  const words = [
    { fr: "rue", no: "gaten", phonetic: "ry", forms: [["la rue", "n", "gaten"]] },
    { fr: "école", no: "skolen", phonetic: "ekol", forms: [["l'école", "n", "skolen"]] },
  ];

  it("keeps the counter stable and returns a missed card once", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const speak = vi.fn();
    render(<ArticleExerciseScreen words={words} onBack={() => {}} speak={speak} autoPlay onNav={() => {}} />);
    expect(container.textContent).toContain("1 / 2");
    click("le");
    expect(container.textContent).toContain("✗ Riktig: la rue");
    expect(container.textContent).toContain("1 / 2");
    expect(speak).toHaveBeenLastCalledWith("la rue");
    click("Neste →");
    click("l'");
    click("Neste →");
    click("la");
    click("Fullfør");
    expect(container.textContent).toContain("Ferdig! 1/2 riktige");
  });
});

describe("ConjugationExerciseScreen", () => {
  it("shows which person to write before the answer", () => {
    render(<ConjugationExerciseScreen words={[{ fr: "comprendre", no: "å forstå", forms: [["nous comprenons", "pr", "vi forstår"]] }]} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    expect(container.textContent).toContain("vi ___");
    expect(container.textContent).not.toContain("nous comprenons");
  });

  it("marks the wrong person as wrong", () => {
    render(<ConjugationExerciseScreen words={[{ fr: "parler", no: "å snakke", forms: [["je parle", "pr", "jeg snakker"]] }]} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    const input = container.querySelector("input");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "il parle");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    expect(container.textContent).toContain("✗ Riktig svar:");
  });
});
