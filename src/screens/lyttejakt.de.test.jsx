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
const { default: LyttejaktScreen } = await import("./LyttejaktScreen.jsx");
const { langNameNo, langCode } = await import("../content.js");
const { loadRecord } = await import("../components/frame/gameRecord.js");

const BANK = [
  ["der Mann", "mannen"], ["die Frau", "kvinnen"], ["das Haus", "huset"], ["der Hund", "hunden"], ["die Katze", "katten"],
  ["das Brot", "brødet"], ["gehen", "å gå"], ["der Tisch", "bordet"], ["die Strasse", "gata"], ["schön", "pen"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));

let root, container, speak;
beforeEach(() => {
  localStorage.setItem("sprakappen-lang", "de-CH");
  vi.useFakeTimers();
  speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const screen = (words = BANK) => <LyttejaktScreen words={words} onBack={() => {}} speak={speak} speaking={false} onNav={() => {}} />;
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const options = () => [...container.querySelectorAll(".lj-opt")];
const right = () => options().find(b => b.dataset.correct === "true");
const wrong = () => options().find(b => b.dataset.correct === "false");
const noFrench = () => expect(container.textContent.toLowerCase()).not.toContain("fransk");

describe("Lyttejakt in German (de-CH)", () => {
  it("runs on the German language file", () => {
    expect(langNameNo).toBe("tysk");
    expect(langCode).toBe("de-CH");
  });

  it("start, round and result never mention French", () => {
    render(screen());
    noFrench();
    expect(container.textContent).toContain("Hør ordet og trykk riktig skrivemåte.");
    click(button("Start"));
    noFrench();
    for (let i = 0; i < 10; i++) {
      tick(1000);
      click(i % 2 ? wrong() : right());
      noFrench();
      if (i % 2) click(button("Neste") || button("Se resultat")); else tick(900);
    }
    expect(container.textContent).toContain("Runden er ferdig!");
    noFrench();
  });

  it("tags the buttons as German, writes nouns with a capital, never uses ß", () => {
    render(screen());
    click(button("Start"));
    const heard = speak.mock.calls[0][0];
    expect(options().every(b => b.getAttribute("lang") === "de-CH")).toBe(true);
    const shown = options().map(b => b.textContent);
    expect(shown).toContain(["gehen", "schön"].includes(heard) ? heard : heard.charAt(0).toUpperCase() + heard.slice(1));
    for (const text of shown) expect(text).not.toContain("ß");
    expect(speak.mock.calls[0][0]).not.toMatch(/^(der|die|das) /);
  });

  it("needs the same minimum words as in French", () => {
    render(screen(BANK.slice(0, 5)));
    expect(container.textContent).toContain("Du trenger minst 6 ord for å spille. Nå har du 5.");
  });

  it("saves the record for the round like in French", () => {
    render(screen());
    click(button("Start"));
    for (let i = 0; i < 10; i++) { tick(1000); click(right()); tick(900); }
    expect(container.textContent).toContain("Ny rekord!");
    expect(loadRecord("lyttejakt", "words10").score).toBe(10);
  });

  it("the timed round works the same", () => {
    render(screen());
    click(button("60 sekunder"));
    click(button("Start"));
    tick(1000);
    click(right());
    tick(70000);
    expect(container.textContent).toContain("Tid ute!");
    expect(loadRecord("lyttejakt", "seconds60").score).toBe(1);
    noFrench();
  });
});
