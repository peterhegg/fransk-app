import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [], loadListeningSpeed: () => "normal", listeningRate: () => 1,
}));

// This file runs in its own module registry: set the language before any import.
localStorage.setItem("sprakappen-lang", "de-CH");
const { default: TourSpurtScreen } = await import("./TourSpurtScreen.jsx");
const { langNameNo, langCode } = await import("../content.js");
const { loadRecord } = await import("../components/frame/gameRecord.js");

const NAMES = [
  ["der Mann", "mannen"], ["die Frau", "kvinnen"], ["das Haus", "huset"], ["der Hund", "hunden"], ["die Katze", "katten"],
  ["das Brot", "brødet"], ["gehen", "å gå"], ["der Tisch", "bordet"], ["die Strasse", "gata"], ["schön", "pen"],
  ["das Velo", "sykkelen"], ["der Berg", "fjellet"], ["das Ziel", "målet"], ["der Fahrer", "rytteren"],
];
const BANK = NAMES.map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0, goal: i % 4 === 0 ? "tdf" : "core" }));
const TOUR = [
  { id: "stage", min: 1, max: 21, say: (n) => `Etappe ${n}` },
  { id: "rank", min: 1, max: 180, say: (n) => `auf Platz ${n}` },
  { id: "seconds", min: 1, max: 59, say: (n) => `${n} Sekunde${n > 1 ? "n" : ""} Rückstand` },
];

let root, container, speak;
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("sprakappen-lang", "de-CH");
  vi.useFakeTimers();
  speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const screen = (props = {}) => <TourSpurtScreen words={BANK} tourNumbers={TOUR} onBack={() => {}} speak={speak} speaking={false} onNav={() => {}} {...props} />;
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const key = (k) => container.querySelector(`[data-key="${k}"]`);
const noFrench = () => expect(container.textContent.toLowerCase()).not.toContain("fransk");
const taskType = () => (container.querySelector(".ht-keys") || container.querySelector(".ht-answer") ? "number"
  : container.querySelector(".lj-play") ? "listen" : container.querySelector(".ts-prompt") ? "choice" : null);

function answerTask(ok) {
  const type = taskType();
  const right = () => container.querySelector('.lj-opt[data-correct="true"]');
  const wrong = () => container.querySelector('.lj-opt[data-correct="false"]');
  if (type === "choice") click(ok ? right() : wrong());
  else if (type === "listen") { tick(1000); click(ok ? right() : wrong()); }
  else {
    tick(1000);
    const value = Number(speak.mock.calls.at(-1)[0].match(/\d+/)[0]);
    for (const d of String(ok ? value : (value === 1 ? 2 : 1))) click(key(d));
    click(key("ok"));
  }
  tick(ok ? 500 : 1500);
  return type;
}

describe("Tour-spurt in German (de-CH)", () => {
  it("runs on the German language file", () => {
    expect(langNameNo).toBe("tysk");
    expect(langCode).toBe("de-CH");
  });

  it("start, stage and result never mention French", () => {
    render(screen());
    noFrench();
    expect(container.textContent).toContain("Svar riktig for å komme fram til mål.");
    click(button("Start"));
    noFrench();
    for (let i = 0; i < 15; i++) { answerTask(i % 3 !== 0); noFrench(); }
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    noFrench();
  });

  it("the foreign word is tagged as German, nouns keep the article, never ß", () => {
    render(screen());
    click(button("Start"));
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) answerTask(true);
    const word = container.querySelector(".ts-prompt-word");
    expect(word.querySelector("[lang]").getAttribute("lang")).toBe("de-CH");
    expect(NAMES.map(n => n[0])).toContain(word.textContent);
    expect(speak.mock.calls.at(-1)[0]).toBe(word.textContent);
    expect(container.textContent).not.toContain("ß");
  });

  it("number tasks read German phrases with the number as digits", () => {
    render(screen());
    click(button("Start"));
    for (let i = 0; i < 15 && taskType() !== "number"; i++) answerTask(true);
    expect(taskType()).toBe("number");
    tick(1000);
    const text = speak.mock.calls.at(-1)[0];
    expect(TOUR.some(t => t.say(Number(text.match(/\d+/)[0])) === text)).toBe(true);
    expect(text).not.toContain("ß");
  });

  it("needs the same minimum words as in French", () => {
    render(screen({ words: BANK.slice(0, 7) }));
    expect(container.textContent).toContain("Du trenger minst 8 ord for å spille. Nå har du 7.");
  });

  it("saves the record and the passing times like in French", () => {
    render(screen());
    click(button("Start"));
    for (let i = 0; i < 15; i++) answerTask(true);
    expect(container.textContent).toContain("Ny rekord!");
    const record = loadRecord("tourspurt", "stage");
    expect(record.splits).toHaveLength(15);
    expect(record.splits.at(-1)).toBe(record.score);
  });

  it("the easy stage works the same", () => {
    render(screen());
    click(button("Rolig etappe"));
    click(button("Start"));
    expect(container.textContent).toContain("1/15");
    for (let i = 0; i < 15; i++) {
      const type = taskType();
      const right = container.querySelector('.lj-opt[data-correct="true"]');
      if (type === "choice") click(right);
      else if (type === "listen") { tick(1000); click(container.querySelector('.lj-opt[data-correct="true"]')); }
      else {
        tick(1000);
        for (const d of String(Number(speak.mock.calls.at(-1)[0].match(/\d+/)[0]))) click(key(d));
        click(key("ok"));
      }
      tick(900);
    }
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    expect(loadRecord("tourspurt", "stage")).toBeNull();
    noFrench();
  });
});
