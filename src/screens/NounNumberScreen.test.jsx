import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../tts.js", async (importOriginal) => ({
  ...(await importOriginal()),
  speak: vi.fn(), stop: vi.fn(), isSpeaking: () => false, isSpeakingText: () => false, subscribeSpeaking: () => () => {},
}));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const vocab = (article, plural, list) => list.map(w => ({ fr: w, no: `no-${w}`, p: "lyd", points: 3, forms: [
  [`${article} ${w}`, "n", "BAD"], [`${plural} ${w}s`, "np", "BAD"],
] }));
const BANKS = {
  fr: vocab("le", "les", ["zorg", "blim", "drap", "vunk"]),
  "de-CH": vocab("der", "die", ["Zorg", "Blim", "Drap", "Vunk"]),
};

let root, container, Screen, NUMBER_LABELS;
const speak = vi.fn();
async function load(lang) {
  localStorage.setItem("sprakappen-lang", lang);
  vi.resetModules();
  ({ default: Screen, NUMBER_LABELS } = await import("./NounNumberScreen.jsx"));
}
beforeEach(async () => {
  localStorage.clear();
  vi.useFakeTimers();
  speak.mockClear();
  Element.prototype.scrollIntoView = () => {};
  await load("fr");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const render = (props) => act(() => root.render(<Screen words={BANKS.fr} grammarWords={[]} onBack={() => {}} speak={speak} {...props} />));
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.trim() === label);
const click = (label) => {
  const b = button(label);
  expect(b, `button "${label}"`).toBeTruthy();
  act(() => b.click());
};
const numberOf = (form) => (/^(les|die) /.test(form) ? "many" : "one");
const listen = () => { act(() => vi.advanceTimersByTime(500)); return speak.mock.calls.at(-1)[0]; };
const answer = (form, right = true) => {
  const number = numberOf(form);
  click(NUMBER_LABELS[right ? number : number === "one" ? "many" : "one"]);
};
const log = () => JSON.parse(localStorage.getItem("fransk-activity-log") || "[]")[0];
const max = () => Number(container.querySelector('[role="progressbar"]').getAttribute("aria-valuemax"));

describe("Én eller flere?", () => {
  it.each(["fr", "de-CH"])("plays the noun, hides the text until answered, then shows form, phonetics and meaning (%s)", async (lang) => {
    await load(lang);
    render({ words: BANKS[lang] });
    const form = listen();
    expect(container.textContent).not.toContain(form);
    click("🐢 Sakte");
    expect(speak).toHaveBeenLastCalledWith(form, 0.5);
    answer(form);
    expect(container.textContent).toContain("Riktig!");
    expect(container.textContent).toContain(form);
    expect(container.textContent).toContain("[lyd]");
    expect(container.textContent).toContain("no-");
    expect(container.textContent).not.toContain("BAD");
    expect(container.textContent).not.toContain("🔊 Én:");
    expect(button("Flere")).toBeFalsy();
  });

  it("lets the user hear both forms after a wrong answer", () => {
    render();
    const form = listen();
    answer(form, false);
    const both = [...container.querySelectorAll("button")].filter(b => /^🔊 (Én|Flere):/.test(b.textContent));
    expect(both).toHaveLength(2);
    for (const b of both) {
      act(() => b.click());
      expect(speak).toHaveBeenLastCalledWith(b.textContent.split(": ")[1], 0.85);
    }
  });

  it("brings a wrong card back once, with no word points or retry", () => {
    render();
    const total = max();
    const first = listen();
    answer(first, false);
    click("Neste");
    let answers = 1;
    let repeated = 0;
    while (!button("Ferdig")) {
      const form = listen();
      if (form === first) repeated++;
      answer(form);
      answers++;
      click(button("Neste") ? "Neste" : "Se resultat");
    }
    expect(repeated).toBe(1);
    expect(answers).toBe(total + 1);
    expect(log().grammar).toBe(total + 1);
    expect(BANKS.fr.every(w => w.points === 3)).toBe(true);
    expect(container.textContent).toContain(String(total - 1));
  });

  it("asks before leaving once a card is answered", () => {
    const onBack = vi.fn();
    render({ onBack });
    answer(listen());
    act(() => [...container.querySelectorAll("button")].find(b => b.textContent.includes("Tilbake")).click());
    expect(container.querySelector('[role="alertdialog"]')).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("says what to do when the bank is too small", () => {
    render({ words: [] });
    expect(container.textContent).toContain("Lær flere ord");
    expect(button("Én")).toBeFalsy();
  });
});
