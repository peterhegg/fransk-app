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

// Keeps the prompt the screen would send, so the test can read it (no AI call is made).
const ai = vi.hoisted(() => ({ props: null }));
vi.mock("../components/AiFeedback.jsx", () => ({
  default: (props) => { ai.props = props; return <button type="button">AI</button>; },
}));

// This file runs in its own module registry: set the language before any import.
localStorage.setItem("sprakappen-lang", "de-CH");
const { default: KryssordScreen } = await import("./KryssordScreen.jsx");
const { langNameNo, langCode } = await import("../content.js");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { rawStorage } = await import("../storage-namespace.js");

const BANK = [
  ["der Hund", "hunden"], ["das Haus", "huset"], ["der Mann", "mannen"], ["die Frau", "kvinnen"], ["das Brot", "brødet"],
  ["der Tisch", "bordet"], ["die Strasse", "gata"], ["der Wein", "vinen"], ["gehen", "å gå"], ["schnell", "rask"], ["Straße", "gate (ß)"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));
const answerOf = (hint) => BANK.find(w => w.no === hint).fr.replace(/^(der |die |das )/, "").toLowerCase();

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let root, container, onBack;
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("sprakappen-lang", "de-CH");
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockImplementation(seeded(5));
  window.scrollTo = vi.fn();
  ai.props = null;
  onBack = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); vi.restoreAllMocks(); });

const render = (words = BANK) => act(() => root.render(<KryssordScreen words={words} onBack={onBack} onNav={vi.fn()} isOnline />));
const click = (el) => act(() => el.click());
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const rows = () => [...container.querySelectorAll(".kw-hint")];
const hintOf = (row) => row.querySelector("span").textContent.replace(/^\d+\.\s*/, "").trim();
const input = () => container.querySelector(".kw-entry input");
const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
const typeInto = (value) => act(() => { setter.call(input(), value); input().dispatchEvent(new Event("input", { bubbles: true })); });
const fill = (answer) => { for (const row of rows()) { click(row); typeInto(answer(hintOf(row))); } };

describe("Kryssord in German (de-CH)", () => {
  it("runs on the German language file", () => {
    expect(langNameNo).toBe("tysk");
    expect(langCode).toBe("de-CH");
  });

  it("shows no French anywhere and names the language from the language file", () => {
    render();
    expect(input().getAttribute("placeholder")).toBe(`Skriv på ${langNameNo}…`);
    expect(input().getAttribute("lang")).toBe("de-CH");
    expect(container.textContent).not.toMatch(/fransk|french/i);
  });

  it("small German bank: the shared message with the same minimum", () => {
    render(BANK.slice(0, 2));
    expect(container.textContent).toContain("Du trenger minst 3 ord for å spille. Nå har du 2.");
  });

  it("never asks for ß: a word with ß is left out, and ß cannot be typed", () => {
    render();
    expect(rows().every(r => hintOf(r) !== "gate (ß)")).toBe(true);
    typeInto("straßeß");
    expect(input().value).not.toContain("ß");
    expect(input().value).toBe("strae".slice(0, input().value.length));
  });

  it("wrong nouns come back with a capital, and what was typed is shown in the same style", () => {
    render();
    fill(() => "zzz");
    click(button("Sjekk svar"));
    const cards = [...container.querySelectorAll("[data-wrong]")];
    expect(cards.length).toBeGreaterThanOrEqual(5);
    // Everything is a noun except «gehen» and «schnell», which keep lower case.
    for (const card of cards) {
      const answer = card.querySelector("button.ex-speak span").textContent;
      const noun = !["gehen", "schnell"].includes(answer);
      expect(answer[0] === answer[0].toUpperCase(), answer).toBe(noun);
      expect(card.textContent).toContain(noun ? "Du svarte: Zzz" : "Du svarte: zzz");
    }
  });

  it("all right in German saves the time as the record", () => {
    render();
    act(() => { vi.advanceTimersByTime(30_000); });
    fill(answerOf);
    click(button("Sjekk svar"));
    expect(container.textContent).toContain("Perfekt!");
    expect(loadRecord("kryssord")?.score).toBe(30);
  });

  it("the AI prompt is built from the language file: tysk, never fransk", () => {
    render();
    fill((hint) => (hint === hintOf(rows()[0]) ? "" : answerOf(hint)));
    click(button("Sjekk svar"));
    expect(ai.props).not.toBeNull();
    const prompt = ai.props.buildPrompt();
    expect(prompt).toContain("tysk kryssord");
    expect(prompt).toContain("Standard German as written in Switzerland");
    expect(prompt).not.toMatch(/fransk|french/i);
  });
});

describe("Kryssord record per board size in German", () => {
  it("is stored under the German prefix for the smaller size", () => {
    render(BANK.slice(0, 5));
    const words = rows().length;
    expect(words).toBeLessThan(8);
    act(() => { vi.advanceTimersByTime(20_000); });
    fill(answerOf);
    click(button("Sjekk svar"));
    expect(rawStorage.getItem(`de-CH:fransk-game-record-kryssord-${words}`)).toContain("score");
    expect(rawStorage.getItem(`fransk-game-record-kryssord-${words}`)).toBeNull();
    expect(container.textContent).toContain(`Rekorden gjelder kryssord med ${words} ord.`);
  });
});
