import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../tts.js", async (importOriginal) => ({
  ...(await importOriginal()),
  speak: vi.fn(), stop: vi.fn(), isSpeaking: () => false, isSpeakingText: () => false, subscribeSpeaking: () => () => {},
}));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = ["parler", "donner", "porter", "monter"].map(v => {
  const stem = v.slice(0, -2);
  return { fr: v, no: `no-${v}`, points: 3, forms: [[`je ${stem}e`, "pr", "BAD"], [`j'ai ${stem}é`, "pc", "BAD"]] };
});

let root, container, Screen;
const speak = vi.fn();
beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("sprakappen-lang", "fr");
  vi.resetModules();
  vi.useFakeTimers();
  speak.mockClear();
  Element.prototype.scrollIntoView = () => {};
  ({ default: Screen } = await import("./NegationScreen.jsx"));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const render = (props) => act(() => root.render(<Screen words={words} grammarWords={[]} onBack={() => {}} speak={speak} {...props} />));
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.trim() === label);
const press = (b) => { expect(b).toBeTruthy(); act(() => b.click()); };
const click = (label) => press(button(label));
const gap = (i) => container.querySelector(`[data-gap="${i}"]`);
const wait = () => act(() => { vi.advanceTimersByTime(500); });
const building = () => !!container.querySelector("[data-gap]");
const max = () => Number(container.querySelector('[role="progressbar"]').getAttribute("aria-valuemax"));
const log = () => JSON.parse(localStorage.getItem("fransk-activity-log") || "[]")[0];
const next = () => click(button("Neste") ? "Neste" : "Se resultat");
const listen = () => { wait(); return speak.mock.calls.at(-1)[0]; };
const solveListen = (form, wrong = false) => click((form.includes(" pas") === wrong) ? "Ja" : "Nei");
const solveBuild = () => { press(gap(1)); press(gap(2)); click("Sjekk svar"); };
const skipToBuild = () => { while (!building()) { solveListen(listen()); next(); } };

describe("Skjedde det eller ikke?", () => {
  it("plays the sentence and hides the text until answered", () => {
    render();
    const form = listen();
    expect(container.textContent).not.toContain(form);
    click("🐢 Sakte");
    expect(speak).toHaveBeenLastCalledWith(form, 0.5);
    solveListen(form);
    expect(container.textContent).toContain("Riktig!");
    expect(container.textContent).toContain(form);
    expect(container.textContent).toContain("no-");
    expect(container.textContent).not.toContain("BAD");
    expect(log().grammar).toBe(1);
  });

  it("builds the negation by tapping gaps, with undo, then plays the full sentence", () => {
    render();
    skipToBuild();
    speak.mockClear();
    wait();
    expect(speak).not.toHaveBeenCalled();
    expect(button("Sjekk svar").disabled).toBe(true);
    press(gap(0));
    click("ne");
    press(gap(1));
    press(gap(2));
    expect(button("Sjekk svar").disabled).toBe(false);
    click("Sjekk svar");
    expect(container.textContent).toContain("Riktig!");
    expect(container.textContent).toMatch(/je n(e |')\p{L}+ pas/u);
    wait();
    expect(speak.mock.calls.at(-1)[0]).toMatch(/^je n(e |')/);
    expect(container.querySelector("[data-gap]")).toBeNull();
  });

  it("marks misplaced tiles as wrong", () => {
    render();
    skipToBuild();
    press(gap(0));
    press(gap(1));
    click("Sjekk svar");
    expect(container.textContent).toContain("Riktig svar");
    expect(container.textContent).not.toContain("Riktig!");
    expect(container.textContent).toMatch(/je n(e |')\p{L}+ pas/u);
  });

  it("brings a wrong card back once, without word points", () => {
    const onBack = vi.fn();
    render({ onBack });
    const total = max();
    const first = listen();
    solveListen(first, true);
    next();
    let answers = 1;
    let repeated = 0;
    while (!button("Ferdig")) {
      if (building()) solveBuild();
      else {
        const form = listen();
        if (form === first) repeated++;
        solveListen(form);
      }
      answers++;
      next();
    }
    expect(repeated).toBe(1);
    expect(answers).toBe(total + 1);
    expect(log().grammar).toBe(total + 1);
    expect(words.every(w => w.points === 3)).toBe(true);
    expect(container.textContent).toContain(String(total - 1));
    click("Ferdig");
    expect(onBack).toHaveBeenCalled();
  });

  it("asks before leaving once a card is answered", () => {
    const onBack = vi.fn();
    render({ onBack });
    solveListen(listen());
    press([...container.querySelectorAll("button")].find(b => b.textContent.includes("Tilbake")));
    expect(container.querySelector('[role="alertdialog"]')).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("says what to do when the bank is too small", () => {
    render({ words: [] });
    expect(container.textContent).toContain("Lær flere verb");
    expect(button("Ja")).toBeFalsy();
  });
});
