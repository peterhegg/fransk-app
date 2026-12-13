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
const { default: GalgespillScreen } = await import("./GalgespillScreen.jsx");
const { langNameNo, langCode } = await import("../content.js");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { LANGUAGES } = await import("../languages/index.js");
const { bareText, guessKey, lettersOf } = await import("./galgespillLogic.js");

const DE = LANGUAGES["de-CH"];
const BANK = [
  ["der Mann", "mannen"], ["die Frau", "kvinnen"], ["das Mädchen", "jenta"], ["gehen", "å gå"], ["schön", "pen"],
  ["die Strasse", "gata"], ["über", "over"], ["die Straße", "gata (ß)"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));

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

const screen = (words = BANK) => <GalgespillScreen words={words} onBack={() => {}} speak={speak} onNav={() => {}} />;
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const keys = () => [...container.querySelectorAll(".gg-key")];
const key = (k) => keys().find(b => b.textContent === k);
const press = (k) => click(key(k));
const start = (words = BANK) => { render(screen(words)); click(button("Start")); };
const current = () => BANK.find(w => w.no.split(" / ")[0] === container.querySelector(".gg-hint").textContent);
const target = () => bareText(current().fr, DE);
const shown = () => [...container.querySelectorAll(".gg-slot")].map(s => s.textContent || "_").join("");
const noFrench = () => expect(container.textContent.toLowerCase()).not.toContain("fransk");

describe("Galgespill in German (de-CH)", () => {
  it("runs on the German language file", () => {
    expect(langNameNo).toBe("tysk");
    expect(langCode).toBe("de-CH");
  });

  it("start, round and result never mention French", () => {
    render(screen());
    noFrench();
    expect(container.textContent).toContain("Gjett ordet, én bokstav av gangen.");
    click(button("Start"));
    noFrench();
    [...new Set(lettersOf(target()).map(ch => guessKey(ch, DE)))].forEach(press);
    noFrench();
    tick(600);
    click(button("Neste"));
    keys().filter(b => !b.disabled && !lettersOf(target()).map(ch => guessKey(ch, DE)).includes(b.textContent)).slice(0, 7).forEach(b => click(b));
    noFrench();
    click(button("Se resultat"));
    expect(container.textContent).toContain("Runden er ferdig!");
    noFrench();
  });

  it("has 29 keys: a-z and ä ö ü as their own keys, and never ß", () => {
    start();
    const letters = keys().map(b => b.textContent);
    expect(letters).toHaveLength(29);
    expect(letters.slice(26)).toEqual(["ä", "ö", "ü"]);
    expect(letters).not.toContain("ß");
    keys().forEach(b => expect(b.getAttribute("lang")).toBe("de-CH"));
  });

  it("the word with ß is not asked, the same word with «ss» is", () => {
    start();
    const asked = new Set();
    for (let i = 0; i < 7; i++) {
      asked.add(target());
      [...new Set(lettersOf(target()).map(ch => guessKey(ch, DE)))].forEach(press);
      tick(600);
      click(button("Neste") || button("Se resultat"));
    }
    expect(asked.has("Strasse")).toBe(true);
    expect([...asked].some(w => w.includes("ß"))).toBe(false);
    expect(asked.size).toBe(7);
  });

  it("nouns are written with a capital and without the article, other words in small letters", () => {
    start();
    const asked = [];
    for (let i = 0; i < 7; i++) {
      const word = target();
      asked.push(word);
      [...new Set(lettersOf(word).map(ch => guessKey(ch, DE)))].forEach(press);
      expect(shown()).toBe(word);
      tick(600);
      click(button("Neste") || button("Se resultat"));
    }
    expect(asked.sort()).toEqual(["Frau", "Mann", "Mädchen", "Strasse", "gehen", "schön", "über"].sort());
  });

  it("«ä» does not open «a»: Mädchen needs its own ä key", () => {
    start();
    // keep asking until Mädchen is the word
    for (let i = 0; i < 6 && target() !== "Mädchen"; i++) {
      [...new Set(lettersOf(target()).map(ch => guessKey(ch, DE)))].forEach(press);
      tick(600);
      click(button("Neste") || button("Se resultat"));
    }
    expect(target()).toBe("Mädchen");
    press("a");
    expect(key("a").dataset.state).toBe("miss");
    expect(shown()).toBe("_______");
    press("ä");
    expect(key("ä").dataset.state).toBe("hit");
    expect(shown()).toBe("_ä_____");
  });

  it("reads the finished word in German and offers the whole word for sound", () => {
    start();
    [...new Set(lettersOf(target()).map(ch => guessKey(ch, DE)))].forEach(press);
    tick(600);
    expect(speak).toHaveBeenCalledWith(target(), 1);
    expect(container.querySelector("button.gg-word-speak > span").getAttribute("lang")).toBe("de-CH");
  });

  it("needs the same minimum words as in French, and the ß word does not count", () => {
    render(screen(BANK.slice(0, 4)));
    expect(container.textContent).toContain("Du trenger minst 5 ord for å spille. Nå har du 4.");
    render(screen([...BANK.slice(0, 4), BANK.at(-1)]));
    expect(container.textContent).toContain("Nå har du 4.");
  });

  it("saves the record for the German row like in French", () => {
    start();
    for (let i = 0; i < 2; i++) {
      [...new Set(lettersOf(target()).map(ch => guessKey(ch, DE)))].forEach(press);
      tick(600);
      click(button("Neste"));
    }
    keys().filter(b => !b.disabled && !lettersOf(target()).map(ch => guessKey(ch, DE)).includes(b.textContent)).slice(0, 7).forEach(b => click(b));
    click(button("Se resultat"));
    expect(container.textContent).toContain("Ny rekord!");
    expect(loadRecord("galgespill").score).toBe(2);
  });
});
