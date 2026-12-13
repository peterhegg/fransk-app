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
const { default: HorTalletScreen } = await import("./HorTalletScreen.jsx");
const { langNameNo, langCode } = await import("../content.js");
const { getActiveLang } = await import("../languages/index.js");
const { loadRecord } = await import("../components/frame/gameRecord.js");

const RANGES = getActiveLang().numberRanges;
const TOUR = [
  { id: "stage", min: 1, max: 21, say: (n) => `Etappe ${n}` },
  { id: "rank", min: 1, max: 180, say: (n) => `auf Platz ${n}` },
  { id: "seconds", min: 1, max: 59, say: (n) => `${n} Sekunde${n > 1 ? "n" : ""} Rückstand` },
];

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

const screen = () => <HorTalletScreen tourNumbers={TOUR} onBack={() => {}} speak={speak} speaking={false} onNav={() => {}} />;
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const key = (k) => container.querySelector(`[data-key="${k}"]`);
const typeNumber = (digits) => { for (const d of String(digits)) click(key(d)); };
const ok = () => click(key("ok"));
const level = (id) => container.querySelector(`[data-level="${id}"]`);
const noFrench = () => expect(container.textContent.toLowerCase()).not.toContain("fransk");
const valueOf = (text) => Number(String(text).match(/\d+/)[0]);

describe("Hør tallet in German (de-CH)", () => {
  it("runs on the German language file", () => {
    expect(langNameNo).toBe("tysk");
    expect(langCode).toBe("de-CH");
  });

  it("start, round and result never mention French", () => {
    render(screen());
    noFrench();
    expect(container.textContent).toContain("Hør tallet og tast det inn.");
    click(level("1-9"));
    click(button("Start"));
    noFrench();
    for (let i = 0; i < 10; i++) {
      tick(1000);
      const value = valueOf(speak.mock.calls.at(-1)[0]);
      if (i % 2) { typeNumber(value === 1 ? 2 : 1); ok(); noFrench(); click(button("Neste") || button("Se resultat")); }
      else { typeNumber(value); ok(); noFrench(); tick(900); }
    }
    expect(container.textContent).toContain("Runden er ferdig!");
    noFrench();
  });

  it("shows the German number word after the answer, tagged as German, never with ß", () => {
    render(screen());
    click(level("21-29"));
    click(button("Start"));
    tick(1000);
    const value = valueOf(speak.mock.calls.at(-1)[0]);
    typeNumber(value); ok();
    const word = container.querySelector(".ht-answer button.ex-speak");
    expect(word.textContent).toBe(RANGES.find(r => r.id === "21-29").words[value - 21]);
    expect(word.querySelector("[lang]").getAttribute("lang")).toBe("de-CH");
    expect(word.textContent).not.toContain("ß");
  });

  it("the Tour level reads German phrases with the number as digits and has no French in it", () => {
    render(screen());
    click(level("tdf"));
    click(button("Start"));
    tick(1000);
    const text = speak.mock.calls.at(-1)[0];
    expect(TOUR.some(t => t.say(valueOf(text)) === text)).toBe(true);
    expect(text).not.toContain("ß");
    typeNumber(valueOf(text)); ok();
    expect(container.querySelector(".ht-answer").dataset.state).toBe("correct");
    const phrase = container.querySelector(".ht-answer button.ex-speak");
    expect(phrase.textContent).toBe(text);
    expect(phrase.querySelector("[lang]").getAttribute("lang")).toBe("de-CH");
    noFrench();
  });

  it("saves the record per level like in French", () => {
    render(screen());
    click(level("11-19"));
    click(button("Start"));
    for (let i = 0; i < 10; i++) { tick(1000); typeNumber(valueOf(speak.mock.calls.at(-1)[0])); ok(); tick(900); }
    expect(container.textContent).toContain("Ny rekord!");
    expect(loadRecord("hortallet", "11-19-numbers10").score).toBe(10);
  });

  it("the timed round works the same", () => {
    render(screen());
    click(button("60 sekunder"));
    click(button("Start"));
    tick(1000);
    typeNumber(valueOf(speak.mock.calls.at(-1)[0])); ok();
    tick(70000);
    expect(container.textContent).toContain("Tid ute!");
    expect(loadRecord("hortallet", "1-9-seconds60").score).toBe(1);
    noFrench();
  });
});
