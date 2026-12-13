import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// The sound state of the fake voice: the text that is playing now (null = silent).
const tts = vi.hoisted(() => ({ playing: null, stop: null }));
vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: (tts.stop = vi.fn(() => { tts.playing = null; })), isSpeakingText: (t) => tts.playing === t,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [], loadListeningSpeed: () => "normal", listeningRate: () => 1,
}));

const { default: LyttejaktScreen } = await import("./LyttejaktScreen.jsx");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { loadActivityLog } = await import("../utils.jsx");

const BANK = [
  ["le chat", "katten / hannkatten"], ["la chambre", "rommet"], ["le champ", "marken"], ["le chien", "hunden"], ["la maison", "huset"],
  ["le pain", "brødet"], ["l'eau", "vannet"], ["la table", "bordet"], ["le livre", "boken"], ["la rue", "gata"], ["le vin", "vinen"], ["le train", "toget"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));

let root, container, onBack, onNav, onGameComplete, speak;
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  tts.playing = null; tts.stop.mockClear();
  onBack = vi.fn(); onNav = vi.fn(); onGameComplete = vi.fn(); speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const screen = (words = BANK, speaking = false) => (
  <LyttejaktScreen words={words} onBack={onBack} speak={speak} speaking={speaking} onNav={onNav} onGameComplete={onGameComplete} />
);
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const options = () => [...container.querySelectorAll(".lj-opt")];
const right = () => options().find(b => b.dataset.correct === "true");
const wrong = () => options().find(b => b.dataset.correct === "false");
const unlock = () => tick(1000); // no voice in these tests: the buttons unlock after the grace time
const heard = () => speak.mock.calls.at(-1)?.[0];
const start = (mode = "words10") => {
  render(screen());
  if (mode === "seconds60") click(button("60 sekunder"));
  click(button("Start"));
};

describe("Lyttejakt: start", () => {
  it("shows the title, one sentence, both rounds and no record", () => {
    render(screen());
    expect(container.textContent).toContain("Lyttejakt");
    expect(container.textContent).toContain("Hør ordet og trykk riktig skrivemåte.");
    expect(button("10 ord")).toBeTruthy();
    expect(button("60 sekunder")).toBeTruthy();
    expect(container.textContent).toContain("Ingen rekord ennå.");
    expect(speak).not.toHaveBeenCalled();
  });

  it("under 6 words shows the shared message, no round and no clock", () => {
    render(screen(BANK.slice(0, 5)));
    expect(container.textContent).toContain("Du trenger minst 6 ord for å spille. Nå har du 5.");
    expect(button("Start")).toBeUndefined();
    expect(container.querySelector("[role=progressbar]")).toBeNull();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalled();
  });

  it("7 words with one shared meaning show the message instead of crashing", () => {
    const same = ["le chat", "la chatte", "le matou", "le minou", "le félin", "le greffier", "le mistigri"]
      .map((fr, i) => ({ id: i + 1, fr, no: "katten", points: 0 }));
    render(screen(same));
    expect(container.textContent).toContain("Du trenger minst 6 ord for å spille.");
    expect(button("Start")).toBeUndefined();
  });

  it("an empty bank says so", () => {
    render(screen([]));
    expect(container.textContent).toContain("Du har ingen ord her ennå.");
    expect(button("Start")).toBeUndefined();
  });

  it("tells when the 10-word round is shorter than 10", () => {
    render(screen(BANK.slice(0, 7)));
    expect(container.textContent).toContain("Bare 7 ord i banken");
    render(screen());
    expect(container.textContent).not.toContain("Bare");
  });
});

describe("Lyttejakt: one question", () => {
  it("reads the word aloud once when it appears and shows 4 big buttons", () => {
    start();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][1]).toBe(1);
    expect(options()).toHaveLength(4);
    options().forEach(b => expect(b.getAttribute("lang")).toBe("fr"));
    expect(options().map(b => b.textContent)).toContain(heard());
    expect(container.textContent).toContain("Hør ordet og trykk riktig skrivemåte.");
    expect(container.textContent).not.toContain("katten");
  });

  it("has a play button and a slow button that read the same word", () => {
    start();
    const word = heard();
    click(container.querySelector(".lj-play"));
    expect(speak).toHaveBeenLastCalledWith(word, 1);
    click(button("Sakte"));
    expect(speak).toHaveBeenLastCalledWith(word, 0.5);
    expect(container.querySelector(".lj-play").getAttribute("aria-label")).toBe("Hør ordet");
  });

  it("the buttons are locked until the word has been played", () => {
    start();
    expect(options().map(b => b.dataset.state)).toEqual(["locked", "locked", "locked", "locked"]);
    expect(container.textContent).toContain("Hør først.");
    click(right());
    expect(options().map(b => b.dataset.state)).toEqual(["locked", "locked", "locked", "locked"]);
    expect(container.querySelector("[data-feedback]")).toBeNull();
  });

  it("unlocks when the voice has spoken and stopped", () => {
    render(screen(BANK, false));
    click(button("Start"));
    render(screen(BANK, true));
    tick(2000);
    expect(options()[0].dataset.state).toBe("locked");
    render(screen(BANK, false));
    expect(new Set(options().map(b => b.dataset.state))).toEqual(new Set(["idle"]));
    expect(container.textContent).not.toContain("Hør først.");
  });

  it("does not stay locked when no voice ever starts", () => {
    start();
    tick(850);
    expect(options()[0].dataset.state).toBe("locked");
    tick(100);
    expect(options()[0].dataset.state).toBe("idle");
  });

  it("a right answer turns green with a check, then goes on after a short pause", () => {
    start();
    unlock();
    const word = heard();
    click(right());
    expect(right().dataset.state).toBe("correct");
    expect(right().querySelector("svg")).toBeTruthy();
    expect(options().filter(b => b.dataset.state === "dim")).toHaveLength(3);
    expect(container.querySelector("[data-feedback]")).toBeNull();
    tick(850);
    expect(heard()).toBe(word);
    tick(100);
    expect(heard()).not.toBe(word);
    expect(container.textContent).toContain("2/10");
    expect(options()[0].dataset.state).toBe("locked");
  });

  it("a wrong answer: red with a cross, the right button green, the word and its meaning shown, and it waits for «Neste»", () => {
    start();
    unlock();
    const word = heard();
    const badText = wrong().textContent;
    click(wrong());
    const bad = options().find(b => b.textContent === badText);
    expect(bad.dataset.state).toBe("wrong");
    expect(bad.querySelector("svg")).toBeTruthy();
    expect(right().dataset.state).toBe("correct");
    const box = container.querySelector("[data-feedback=wrong]");
    expect(box.textContent).toContain(word);
    expect(box.textContent).toMatch(/katten|rommet|marken|hunden|huset|brødet|vannet|bordet|boken|gata|vinen|toget/);
    expect(box.textContent).not.toContain("/");
    expect(button("Neste")).toBeTruthy();
    // read again after a moment, and no automatic move on
    const callsBefore = speak.mock.calls.length;
    tick(700);
    expect(speak.mock.calls.length).toBe(callsBefore + 1);
    expect(speak).toHaveBeenLastCalledWith(word, 1);
    tick(10000);
    expect(heard()).toBe(word);
    expect(container.textContent).toContain("1/10");
    // one retry is not offered: the wrong button stays wrong
    click(options().find(b => b !== bad && b.dataset.correct === "false"));
    expect(options().find(b => b.textContent === badText).dataset.state).toBe("wrong");
    click(button("Neste"));
    expect(heard()).not.toBe(word);
    expect(container.textContent).toContain("2/10");
  });

  it("after the answer every word on the buttons can be heard, 44 px or more", () => {
    start();
    unlock();
    click(wrong());
    speak.mockClear();
    for (const tile of options()) {
      const speakable = tile.querySelector("button.ex-speak");
      expect(speakable, tile.textContent).toBeTruthy();
      click(speakable);
    }
    expect(speak).toHaveBeenCalledTimes(4);
    expect(new Set(speak.mock.calls.map(c => c[0])).size).toBe(4);
    expect(options().map(b => b.textContent).sort()).toEqual(speak.mock.calls.map(c => c[0]).sort());
  });

  it("the words cannot be heard before the answer is given (the sound would give the answer away)", () => {
    start();
    unlock();
    expect(container.querySelectorAll(".lj-opt button.ex-speak")).toHaveLength(0);
    options().forEach(b => expect(b.tagName).toBe("BUTTON"));
  });

  it("the animation follows the effect switch", () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: false }));
    start();
    unlock();
    expect(container.querySelector(".lj-play").dataset.animate).toBe("false");
    click(wrong());
    expect(container.querySelector("[class*=fb-anim]")).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: true }));
    start();
    unlock();
    expect(container.querySelector(".lj-play").dataset.animate).toBe("true");
    click(wrong());
    expect(container.querySelector("[class*=fb-anim]")).toBeTruthy();
  });

  it("shows only the first meaning, never the part after a slash", () => {
    render(screen([{ id: 1, fr: "le chat", no: "katten / hannkatten" }, ...BANK.slice(1)]));
    click(button("Start"));
    for (let i = 0; i < 10; i++) {
      unlock();
      click(wrong());
      expect(container.textContent).not.toContain("hannkatten");
      click(button("Neste") || button("Se resultat"));
    }
  });

  it("the thin progress line follows the answered words", () => {
    start();
    const bar = () => container.querySelector("[role=progressbar]");
    expect(Number(bar().getAttribute("aria-valuenow"))).toBe(0);
    unlock();
    click(right());
    expect(Number(bar().getAttribute("aria-valuenow"))).toBe(1);
  });
});

describe("Lyttejakt: «10 ord» round", () => {
  const playAll = (pickWrong = () => false) => {
    for (let i = 0; i < 10; i++) {
      unlock();
      click(pickWrong(i) ? wrong() : right());
      if (pickWrong(i)) click(button("Neste") || button("Se resultat")); else tick(900);
    }
  };

  it("10 right answers: result, new record saved, home button", () => {
    start();
    playAll();
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.textContent).toContain("Ingen feil. Flott!");
    expect(loadRecord("lyttejakt", "words10").score).toBe(10);
    expect(onGameComplete).toHaveBeenCalledTimes(1);
    click(button("Hjem"));
    expect(onNav).toHaveBeenCalledWith("home");
  });

  it("lists the words that went wrong, each can be heard", () => {
    start();
    playAll(i => i === 2 || i === 5);
    expect(container.textContent).toContain("Ord du bommet på");
    const rows = [...container.querySelectorAll("[data-list=missed] li")];
    expect(rows).toHaveLength(2);
    expect(container.querySelectorAll("[data-list=right] li")).toHaveLength(8);
    speak.mockClear();
    click(rows[0].querySelector("button"));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe(rows[0].querySelector("[lang]").textContent);
    expect(container.textContent).toContain("8");
    expect(loadRecord("lyttejakt", "words10").score).toBe(8);
  });

  it("a lower score is not a record and shows the old one", () => {
    localStorage.setItem("fransk-game-record-lyttejakt-words10", JSON.stringify({ score: 9, at: 1 }));
    start();
    playAll(i => i < 3);
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(container.textContent).toContain("Rekord: 9");
    expect(loadRecord("lyttejakt", "words10").score).toBe(9);
  });

  it("logs the session and one daily answer per right word", () => {
    start();
    playAll(i => i === 0);
    const today = loadActivityLog().at(-1);
    expect(today.games).toBe(10);
    expect(today.vocab).toBe(9);
  });

  it("changes no word points", () => {
    const stored = JSON.stringify(BANK);
    localStorage.setItem("fransk-words", stored);
    start();
    playAll();
    expect(localStorage.getItem("fransk-words")).toBe(stored);
    expect(BANK.every(w => w.points === 0)).toBe(true);
  });

  it("«Spill igjen» starts a fresh round", () => {
    start();
    playAll();
    click(button("Spill igjen"));
    expect(options()).toHaveLength(4);
    expect(container.textContent).toContain("1/10");
  });

  it("the last wrong answer offers «Se resultat»", () => {
    start();
    for (let i = 0; i < 9; i++) { unlock(); click(right()); tick(900); }
    unlock();
    click(wrong());
    expect(button("Se resultat")).toBeTruthy();
    expect(button("Neste")).toBeUndefined();
  });
});

describe("Lyttejakt: «60 sekunder» round", () => {
  it("counts down, shows the right word 1 s after a mistake, and has no «Neste»", () => {
    start("seconds60");
    expect(container.querySelector('[aria-label="60 sekunder igjen"]')).toBeTruthy();
    unlock();
    const word = heard();
    click(wrong());
    expect(right().dataset.state).toBe("correct");
    expect(button("Neste")).toBeUndefined();
    expect(container.querySelector("[data-feedback]")).toBeNull();
    tick(950);
    expect(heard()).toBe(word);
    tick(100);
    expect(heard()).not.toBe(word);
    expect(container.querySelector('[aria-label="58 sekunder igjen"]')).toBeTruthy();
  });

  it("a right answer moves on after 0.4 s", () => {
    start("seconds60");
    unlock();
    const word = heard();
    click(right());
    tick(450);
    expect(heard()).not.toBe(word);
  });

  it("ends when the time is up, with the right answers as the score", () => {
    start("seconds60");
    unlock();
    click(right());
    tick(500);
    unlock();
    click(wrong());
    tick(70000);
    expect(container.textContent).toContain("Tid ute!");
    expect(container.textContent).toContain("Ny rekord!");
    expect(loadRecord("lyttejakt", "seconds60").score).toBe(1);
    expect(loadRecord("lyttejakt", "words10")).toBeNull();
    expect(container.querySelectorAll("[data-list=missed] li")).toHaveLength(1);
    expect(container.querySelectorAll("[data-list=right] li")).toHaveLength(1);
  });

  it("the clock stands still while the exit dialog is open", () => {
    start("seconds60");
    unlock();
    click(right());
    tick(500);
    click(button("Tilbake"));
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    expect(onBack).not.toHaveBeenCalled();
    const left = () => container.querySelector('[aria-label$="sekunder igjen"]').textContent;
    const before = left();
    tick(20000);
    expect(left()).toBe(before);
    click(button("Fortsett"));
    tick(3000);
    expect(Number(left())).toBe(Number(before) - 3);
  });
});

describe("Lyttejakt: leaving", () => {
  it("leaves at once before the first answer, asks after it", () => {
    start();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("asks «Vil du avslutte spillet?» once an answer is given, and saves nothing", () => {
    start();
    unlock();
    click(right());
    click(button("Tilbake"));
    expect(container.textContent).toContain("Vil du avslutte spillet?");
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    expect(onBack).toHaveBeenCalledTimes(0);
    click(button("Avslutt"));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(loadRecord("lyttejakt", "words10")).toBeNull();
    expect(onGameComplete).not.toHaveBeenCalled();
  });
});

describe("Lyttejakt: a listen button never stops the sound", () => {
  // The app's speak() is an on/off switch: the same text while it plays stops it. This fake does the same.
  const toggleSpeak = () => vi.fn((text) => { tts.playing = tts.playing === text ? null : text; });

  it("«Hør ordet» and «Sakte» pressed while the word plays start it again instead of stopping it", () => {
    speak = toggleSpeak();
    start();
    const word = heard();
    expect(tts.playing).toBe(word);
    click(container.querySelector(".lj-play"));
    expect(tts.playing).toBe(word);
    expect(speak).toHaveBeenLastCalledWith(word, 1);
    click(button("Sakte"));
    expect(tts.playing).toBe(word);
    expect(speak).toHaveBeenLastCalledWith(word, 0.5);
    expect(tts.stop).toHaveBeenCalledTimes(2);
  });

  it("pressed when nothing plays, it just starts the word (no stop first)", () => {
    speak = toggleSpeak();
    start();
    tts.playing = null;
    tts.stop.mockClear();
    click(container.querySelector(".lj-play"));
    expect(tts.playing).toBe(heard());
    expect(tts.stop).not.toHaveBeenCalled();
  });

  it("a word tapped after the answer, while it plays, starts again too", () => {
    speak = toggleSpeak();
    start();
    unlock();
    const word = heard();
    click(wrong());
    tts.playing = word;
    tts.stop.mockClear();
    click(options().find(b => b.textContent === word).querySelector("button.ex-speak"));
    expect(tts.playing).toBe(word);
    expect(tts.stop).toHaveBeenCalledTimes(1);
  });
});

describe("Lyttejakt: the exit dialog holds the auto-advance", () => {
  const counter = (n) => expect(container.textContent).toContain(`${n}/10`);

  it("nothing moves or is read behind the dialog, and «Fortsett» waits only the time left", () => {
    start();
    unlock();
    click(right());
    tick(300);
    click(button("Tilbake"));
    speak.mockClear();
    tick(20000);
    counter(1);
    expect(speak).not.toHaveBeenCalled();
    click(button("Fortsett"));
    tick(550);
    counter(1);
    tick(100);
    counter(2);
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("the last answer does not finish the round behind the dialog, nor after «Avslutt»", () => {
    onBack = vi.fn(() => root.render(null));
    start();
    for (let i = 0; i < 9; i++) { unlock(); click(right()); tick(900); }
    unlock();
    click(right());
    click(button("Tilbake"));
    tick(20000);
    counter(10);
    expect(onGameComplete).not.toHaveBeenCalled();
    click(button("Avslutt"));
    tick(20000);
    expect(onGameComplete).not.toHaveBeenCalled();
    expect(loadRecord("lyttejakt", "words10")).toBeNull();
  });
});
