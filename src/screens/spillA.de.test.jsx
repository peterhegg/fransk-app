import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [],
}));

// This file runs in its own module registry: set the language before any import.
localStorage.setItem("sprakappen-lang", "de-CH");
const { default: MemoryMatchScreen } = await import("./MemoryMatchScreen.jsx");
const { default: TidspressScreen } = await import("./TidspressScreen.jsx");
const { langNameNo, langCode } = await import("../content.js");
const { rawStorage } = await import("../storage-namespace.js");

const BANK = [
  ["das Haus", "huset"], ["der Mann", "mannen"], ["die Frau", "kvinnen"], ["das Brot", "brødet"],
  ["der Tisch", "bordet"], ["die Strasse", "gata"], ["der Wein", "vinen"], ["der Zug", "toget"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));

let root, container;
beforeEach(() => {
  vi.useFakeTimers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });
const render = (el) => act(() => root.render(el));
const click = (el) => act(() => el.click());
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));

describe("Memory and Tidspress in German (de-CH)", () => {
  it("runs on the German language file", () => {
    expect(langNameNo).toBe("tysk");
    expect(langCode).toBe("de-CH");
  });

  it("Tidspress names the language from the language file, never «fransk»", () => {
    render(<TidspressScreen words={BANK} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    expect(container.textContent).toContain("Velg riktig ord på tysk før tiden går ut.");
    expect(container.textContent.toLowerCase()).not.toContain("fransk");
    click(button("Start"));
    expect(container.textContent.toLowerCase()).not.toContain("fransk");
    expect(container.querySelectorAll("button[data-state]")[0].getAttribute("lang")).toBe("de-CH");
  });

  it("Memory has the same board and tags the German cards", () => {
    const speak = vi.fn();
    render(<MemoryMatchScreen words={BANK} onBack={() => {}} speak={speak} onNav={() => {}} />);
    const cards = [...container.querySelectorAll("button[data-pair]")];
    expect(cards).toHaveLength(16);
    expect(container.textContent.toLowerCase()).not.toContain("fransk");
    const pair = cards.filter(c => c.dataset.pair === "0");
    pair.forEach(click);
    expect(pair.map(c => c.dataset.state)).toEqual(["correct", "correct"]);
    expect(pair.map(c => c.querySelector("[lang]").getAttribute("lang")).sort()).toEqual(["de-CH", "nb"]);
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("a found German card is heard again when tapped", () => {
    const speak = vi.fn();
    render(<MemoryMatchScreen words={BANK} onBack={() => {}} speak={speak} onNav={() => {}} />);
    const pair = [...container.querySelectorAll("button[data-pair]")].filter(c => c.dataset.pair === "0");
    pair.forEach(click);
    const de = pair.find(c => c.querySelector("[lang]").getAttribute("lang") === "de-CH");
    const no = pair.find(c => c.querySelector("[lang]").getAttribute("lang") === "nb");
    speak.mockClear();
    click(de);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe(de.querySelector("[lang]").textContent);
    expect(de.querySelector("[data-speaker]")).toBeTruthy();
    click(no);
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("both games need the same minimum words as in French", () => {
    render(<MemoryMatchScreen words={BANK.slice(0, 3)} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    expect(container.textContent).toContain("Du trenger minst 4 ord for å spille. Nå har du 3.");
    render(<TidspressScreen words={BANK.slice(0, 7)} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    expect(container.textContent).toContain("Du trenger minst 8 ord for å spille. Nå har du 7.");
  });
});

describe("Memory record per board size in German", () => {
  it("is stored under the German prefix for the smaller size", () => {
    localStorage.clear();
    render(<MemoryMatchScreen words={BANK.slice(0, 5)} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    act(() => { vi.advanceTimersByTime(3000); });
    for (let p = 0; p < 5; p++) [...container.querySelectorAll(`button[data-pair="${p}"]`)].forEach(click);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(rawStorage.getItem("de-CH:fransk-game-record-memory-5")).toContain("score");
    expect(rawStorage.getItem("fransk-game-record-memory-5")).toBeNull();
    expect(container.textContent).toContain("Rekorden gjelder brett med 5 par.");
  });
});
