import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../tts.js", async (importOriginal) => ({
  ...(await importOriginal()),
  speak: vi.fn(), stop: vi.fn(), isSpeaking: () => false, isSpeakingText: () => false, subscribeSpeaking: () => () => {},
}));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = ["parler", "donner", "porter"].map(v => {
  const stem = v.slice(0, -2);
  return { fr: v, no: `no-${v}`, points: 3, forms: [
    [`je ${stem}e`, "pr", "BAD"], [`j'ai ${stem}é`, "pc", "BAD"], [`je ${v}ai`, "f", "BAD"],
  ] };
});

let root, container, Screen, TIME_LABELS;
const speak = vi.fn();
beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("sprakappen-lang", "fr");
  vi.resetModules();
  vi.useFakeTimers();
  speak.mockClear();
  Element.prototype.scrollIntoView = () => {};
  ({ default: Screen, TIME_LABELS } = await import("./TenseListenScreen.jsx"));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const render = (props) => act(() => root.render(<Screen words={words} grammarWords={[]} onBack={() => {}} speak={speak} {...props} />));
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.trim() === label);
const click = (label) => {
  const b = button(label);
  expect(b, `button "${label}"`).toBeTruthy();
  act(() => b.click());
};
const timeOf = (form) => (form.startsWith("j'ai") ? "past" : /vais|allons|vont|ai$/.test(form) ? "future" : "now");
const listen = () => { act(() => vi.advanceTimersByTime(500)); return speak.mock.calls.at(-1)[0]; };
const log = () => JSON.parse(localStorage.getItem("fransk-activity-log") || "[]")[0];
const max = () => Number(container.querySelector('[role="progressbar"]').getAttribute("aria-valuemax"));

describe("Før, nå eller senere?", () => {
  it("plays the form, hides the text until answered, then shows verb and base meaning", () => {
    render();
    const form = listen();
    expect(container.textContent).not.toContain(form);
    click("🐢 Sakte");
    expect(speak).toHaveBeenLastCalledWith(form, 0.5);
    click(TIME_LABELS[timeOf(form)]);
    expect(container.textContent).toContain("Riktig!");
    expect(container.textContent).toContain(form);
    expect(container.textContent).toContain("no-");
    expect(container.textContent).not.toContain("BAD");
    expect(log().grammar).toBe(1);
    expect(button("Før")).toBeFalsy();
    const verb = words.find(w => container.querySelector(`[aria-label="Hør: ${w.fr}"]`));
    expect(verb, "verb can be tapped").toBeTruthy();
  });

  it("brings a wrong card back once, with no word points or retry", () => {
    render();
    const total = max();
    const first = listen();
    click(TIME_LABELS[timeOf(first) === "now" ? "past" : "now"]);
    click("Neste");
    let answers = 1;
    let repeated = 0;
    while (!button("Ferdig")) {
      const form = listen();
      if (form === first) repeated++;
      click(TIME_LABELS[timeOf(form)]);
      answers++;
      click(button("Neste") ? "Neste" : "Se resultat");
    }
    expect(repeated).toBe(1);
    expect(answers).toBe(total + 1);
    expect(log().grammar).toBe(total + 1);
    expect(words.every(w => w.points === 3)).toBe(true);
    expect(container.textContent).toContain(String(total - 1));
  });

  it("asks before leaving once a card is answered", () => {
    const onBack = vi.fn();
    render({ onBack });
    click(TIME_LABELS[timeOf(listen())]);
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Tilbake")).click());
    expect(container.querySelector('[role="alertdialog"]')).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("says what to do when the bank is too small", () => {
    render({ words: [] });
    expect(container.textContent).toContain("Lær flere verb");
    expect(button("Før")).toBeFalsy();
  });
});
