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

const { default: HorTalletScreen } = await import("./HorTalletScreen.jsx");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { loadActivityLog } = await import("../utils.jsx");
const { getActiveLang } = await import("../languages/index.js");

const RANGES = getActiveLang().numberRanges;
const TOUR = [
  { id: "stage", min: 1, max: 21, say: (n) => `étape ${n}` },
  { id: "rank", min: 1, max: 180, say: (n) => `à la place numéro ${n}` },
  { id: "km", min: 1, max: 250, say: (n) => `à ${n} kilomètre${n > 1 ? "s" : ""} de l'arrivée` },
];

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

const screen = (props = {}, speaking = false) => (
  <HorTalletScreen tourNumbers={TOUR} onBack={onBack} speak={speak} speaking={speaking} onNav={onNav} onGameComplete={onGameComplete} {...props} />
);
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const key = (k) => container.querySelector(`[data-key="${k}"]`);
const typeNumber = (digits) => { for (const d of String(digits)) click(key(d)); };
const ok = () => click(key("ok"));
const shown = () => container.querySelector("[data-digits]").textContent;
const unlock = () => tick(1000);                       // no voice in these tests: the keypad unlocks after the grace time
const heard = () => speak.mock.calls.at(-1)?.[0];
const heardValue = () => Number(heard());              // the text of a range question is the digits
const level = (id) => container.querySelector(`[data-level="${id}"]`);
const answer = (value) => { unlock(); typeNumber(value); ok(); };
const start = ({ levelId = "1-9", mode = "numbers10", props } = {}) => {
  render(screen(props));
  click(level(levelId));
  if (mode === "seconds60") click(button("60 sekunder"));
  click(button("Start"));
};

describe("Hør tallet: start", () => {
  it("shows the title, one sentence, both rounds, every level and no record", () => {
    render(screen());
    expect(container.textContent).toContain("Hør tallet");
    expect(container.textContent).toContain("Hør tallet og tast det inn.");
    expect(button("10 tall")).toBeTruthy();
    expect(button("60 sekunder")).toBeTruthy();
    expect(container.querySelectorAll(".ht-level")).toHaveLength(RANGES.length + 1);
    expect(level("tdf").textContent).toBe("TdF-tall");
    expect(container.textContent).toContain("Ingen rekord ennå.");
    expect(speak).not.toHaveBeenCalled();
  });

  it("has no Tour level when the language file has no Tour numbers", () => {
    render(screen({ tourNumbers: [] }));
    expect(container.querySelectorAll(".ht-level")).toHaveLength(RANGES.length);
    expect(level("tdf")).toBeNull();
    render(screen({ tourNumbers: [{ id: "broken", min: 1 }] }));
    expect(level("tdf")).toBeNull();
  });

  it("the chosen level is marked and has its own record per round", () => {
    localStorage.setItem("fransk-game-record-hortallet-11-19-numbers10", JSON.stringify({ score: 8, at: 1 }));
    localStorage.setItem("fransk-game-record-hortallet-11-19-seconds60", JSON.stringify({ score: 14, at: 1 }));
    render(screen());
    expect(level("1-9").getAttribute("aria-checked")).toBe("true");
    expect(container.textContent).toContain("Ingen rekord ennå.");
    click(level("11-19"));
    expect(level("11-19").getAttribute("aria-checked")).toBe("true");
    expect(level("1-9").getAttribute("aria-checked")).toBe("false");
    expect(container.textContent).toContain("8");
    click(button("60 sekunder"));
    expect(level("11-19").getAttribute("aria-checked")).toBe("true");
    expect(container.textContent).toContain("14");
    click(level("21-29"));
    expect(container.textContent).toContain("Ingen rekord ennå.");
  });
});

describe("Hør tallet: one question", () => {
  it("reads the number as digits when it appears, and shows a keypad, no number and no answer", () => {
    start();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][1]).toBe(1);
    expect(heardValue()).toBeGreaterThanOrEqual(1);
    expect(heardValue()).toBeLessThanOrEqual(9);
    expect(container.textContent).toContain("Hør tallet og tast det inn.");
    expect(container.querySelectorAll(".ht-key")).toHaveLength(12);
    expect(shown()).toBe("?");
    expect(container.querySelector("[data-reveal]")).toBeNull();
  });

  it("has a play button and a slow button that read the same number", () => {
    start();
    const text = heard();
    click(container.querySelector(".lj-play"));
    expect(speak).toHaveBeenLastCalledWith(text, 1);
    click(button("Sakte"));
    expect(speak).toHaveBeenLastCalledWith(text, 0.5);
    expect(container.querySelector(".lj-play").getAttribute("aria-label")).toBe("Hør tallet");
  });

  it("the keypad is locked until the number has been played", () => {
    start();
    expect(key("5").dataset.state).toBe("locked");
    expect(container.textContent).toContain("Lytt først.");
    click(key("5"));
    expect(shown()).toBe("?");
    ok();
    expect(container.querySelector("[data-reveal]")).toBeNull();
    unlock();
    expect(key("5").dataset.state).toBeUndefined();
    expect(container.textContent).not.toContain("Lytt først.");
  });

  it("unlocks when the voice has spoken and stopped", () => {
    render(screen({}, false));
    click(level("1-9"));
    click(button("Start"));
    render(screen({}, true));
    tick(2000);
    expect(key("5").dataset.state).toBe("locked");
    render(screen({}, false));
    expect(key("5").dataset.state).toBeUndefined();
  });

  it("does not stay locked when no voice ever starts", () => {
    start();
    tick(850);
    expect(key("5").dataset.state).toBe("locked");
    tick(100);
    expect(key("5").dataset.state).toBeUndefined();
  });

  it("types digits, deletes one, ignores a leading zero and stops at the length of the level", () => {
    start({ levelId: "10-90" });
    unlock();
    click(key("0"));
    expect(shown()).toBe("?");
    typeNumber("4");
    expect(shown()).toBe("4");
    click(key("0"));
    expect(shown()).toBe("40");
    click(key("7"));
    expect(shown()).toBe("40");
    click(key("delete"));
    expect(shown()).toBe("4");
    click(key("delete"));
    click(key("delete"));
    expect(shown()).toBe("?");
  });

  it("«OK» does nothing before a digit is typed", () => {
    start();
    unlock();
    ok();
    expect(container.querySelector("[data-reveal]")).toBeNull();
    expect(key("ok").getAttribute("aria-disabled")).toBe("true");
    typeNumber("3");
    expect(key("ok").getAttribute("aria-disabled")).toBe("false");
  });

  it("a physical keyboard works too", () => {
    start();
    unlock();
    const value = heardValue();
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "9" })); });
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace" })); });
    expect(shown()).toBe("?");
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: String(value) })); });
    expect(shown()).toBe(String(value));
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" })); });
    expect(container.querySelector(".ht-answer").dataset.state).toBe("correct");
  });

  it("a right answer turns green with a check, shows how the number is written, then goes on", () => {
    start();
    const value = (unlock(), heardValue());
    const text = heard();
    typeNumber(value); ok();
    const box = container.querySelector(".ht-answer");
    expect(box.dataset.state).toBe("correct");
    expect(box.querySelector("svg")).toBeTruthy();
    expect(container.querySelector("[data-right-number]")).toBeNull();
    const word = box.querySelector("button.ex-speak");
    expect(word.textContent).toBe(RANGES[0].words[value - 1]);
    expect(word.querySelector("[lang]").getAttribute("lang")).toBe("fr");
    tick(850);
    expect(heard()).toBe(text);
    tick(100);
    expect(container.textContent).toContain("2/10");
    expect(key("5").dataset.state).toBe("locked");
    expect(container.querySelector("[data-reveal]")).toBeNull();
  });

  it("a wrong answer: red with a cross, the right number and its word shown, and it waits for «Neste»", () => {
    start();
    unlock();
    const value = heardValue();
    const text = heard();
    typeNumber(value === 1 ? 2 : 1); ok();
    const box = container.querySelector(".ht-answer");
    expect(box.dataset.state).toBe("wrong");
    expect(box.querySelector("svg")).toBeTruthy();
    expect(container.querySelector("[data-right-number]").textContent).toBe(String(value));
    expect(box.querySelector("button.ex-speak").textContent).toBe(RANGES[0].words[value - 1]);
    expect(button("Neste")).toBeTruthy();
    // read again after a moment, and no automatic move on
    const calls = speak.mock.calls.length;
    tick(700);
    expect(speak.mock.calls.length).toBe(calls + 1);
    expect(speak).toHaveBeenLastCalledWith(text, 1);
    tick(10000);
    expect(heard()).toBe(text);
    expect(container.textContent).toContain("1/10");
    // no second try: the keypad steps aside so «Neste» sits at the bottom, above the bottom menu
    expect(container.querySelectorAll(".ht-key")).toHaveLength(0);
    expect(container.querySelector(".ht-answer").dataset.state).toBe("wrong");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: String(value) }));
    expect(container.querySelector("[data-digits]").textContent).toBe(value === 1 ? "2" : "1");
    click(button("Neste"));
    expect(container.textContent).toContain("2/10");
  });

  it("the number word can be heard", () => {
    start();
    unlock();
    typeNumber(heardValue()); ok();
    speak.mockClear();
    const word = container.querySelector(".ht-answer button.ex-speak");
    click(word);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe(String(heardValue()));
  });

  it("the animation follows the effect switch", () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: false }));
    start();
    unlock();
    expect(container.querySelector(".lj-play").dataset.animate).toBe("false");
    typeNumber(heardValue()); ok();
    expect(container.querySelector("[class*=fb-anim]")).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: true }));
    start();
    unlock();
    typeNumber(heardValue()); ok();
    expect(container.querySelector("[class*=fb-anim]")).toBeTruthy();
  });

  it("the thin progress line follows the answered numbers", () => {
    start();
    const bar = () => container.querySelector("[role=progressbar]");
    expect(Number(bar().getAttribute("aria-valuenow"))).toBe(0);
    answer(heardValue());
    expect(Number(bar().getAttribute("aria-valuenow"))).toBe(1);
  });
});

describe("Hør tallet: levels", () => {
  it("«10–90» reads tens and the keypad takes two digits", () => {
    start({ levelId: "10-90" });
    unlock();
    expect(heardValue() % 10).toBe(0);
    typeNumber(heardValue()); ok();
    expect(container.querySelector(".ht-answer").dataset.state).toBe("correct");
    expect(container.querySelector(".ht-answer button.ex-speak").textContent).toMatch(/dix|vingt|trente|quarante|cinquante|soixante/);
  });

  it("«100–900» takes three digits", () => {
    start({ levelId: "100-900" });
    unlock();
    typeNumber(heardValue()); ok();
    expect(container.querySelector(".ht-answer").dataset.state).toBe("correct");
    expect(container.querySelector("[data-digits]").textContent).toBe(String(heardValue()));
  });

  it("«TdF-tall» reads a phrase with the number as digits, and shows the phrase, the number word and help in Norwegian", () => {
    start({ levelId: "tdf" });
    unlock();
    const text = heard();
    const value = Number(text.match(/\d+/)[0]);
    expect(TOUR.some(t => t.say(value) === text)).toBe(true);
    typeNumber(value); ok();
    expect(container.querySelector(".ht-answer").dataset.state).toBe("correct");
    const speakables = [...container.querySelectorAll(".ht-answer button.ex-speak")];
    expect(speakables[0].textContent).toBe(text);
    expect(container.querySelector(".ht-help").textContent).toMatch(/etappe|plass|km igjen/);
    expect(container.querySelector(".ht-help").getAttribute("lang")).toBe("nb");
    speak.mockClear();
    click(speakables[0]);
    expect(speak.mock.calls[0][0]).toBe(text);
  });
});

describe("Hør tallet: «10 tall» round", () => {
  const playAll = (wrongAt = () => false, levelId) => {
    for (let i = 0; i < 10; i++) {
      unlock();
      const value = levelId === "tdf" ? Number(heard().match(/\d+/)[0]) : heardValue();
      if (wrongAt(i)) { typeNumber(value === 1 ? 2 : 1); ok(); click(button("Neste") || button("Se resultat")); }
      else { typeNumber(value); ok(); tick(900); }
    }
  };

  it("10 right answers: result, new record saved under the level, home button", () => {
    start();
    playAll();
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.textContent).toContain("Ingen feil. Flott!");
    expect(loadRecord("hortallet", "1-9-numbers10").score).toBe(10);
    expect(loadRecord("hortallet", "11-19-numbers10")).toBeNull();
    expect(onGameComplete).toHaveBeenCalledTimes(1);
    click(button("Hjem"));
    expect(onNav).toHaveBeenCalledWith("home");
  });

  it("lists the numbers that went wrong, each can be heard", () => {
    start();
    playAll(i => i === 2 || i === 5);
    expect(container.textContent).toContain("Tall du bommet på");
    const rows = [...container.querySelectorAll("[data-list=missed] li")];
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.length).toBeLessThanOrEqual(2);
    speak.mockClear();
    click(rows[0].querySelector("button"));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe(rows[0].querySelector(".ht-miss-n").textContent);
    expect(rows[0].querySelector("button").textContent).toBe(RANGES[0].words[Number(rows[0].querySelector(".ht-miss-n").textContent) - 1]);
    expect(loadRecord("hortallet", "1-9-numbers10").score).toBe(8);
  });

  it("the buttons of the result come before the list", () => {
    start();
    playAll(i => i === 0);
    const actions = container.querySelector(".sn-actions");
    const list = container.querySelector("[data-list=missed]");
    expect(actions.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a lower score is not a record and shows the old one", () => {
    localStorage.setItem("fransk-game-record-hortallet-1-9-numbers10", JSON.stringify({ score: 9, at: 1 }));
    start();
    playAll(i => i < 3);
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(container.textContent).toContain("Rekord: 9");
    expect(loadRecord("hortallet", "1-9-numbers10").score).toBe(9);
  });

  it("logs the session and one daily answer per right number", () => {
    start();
    playAll(i => i === 0);
    const today = loadActivityLog().at(-1);
    expect(today.games).toBe(10);
    expect(today.vocab).toBe(9);
  });

  it("changes no word points", () => {
    const stored = JSON.stringify([{ id: 1, fr: "le chat", no: "katten", points: 0 }]);
    localStorage.setItem("fransk-words", stored);
    start();
    playAll();
    expect(localStorage.getItem("fransk-words")).toBe(stored);
  });

  it("«Spill igjen» starts a fresh round on the same level", () => {
    start({ levelId: "21-29" });
    playAll();
    click(button("Spill igjen"));
    expect(container.textContent).toContain("1/10");
    expect(heardValue()).toBeGreaterThanOrEqual(21);
  });

  it("the Tour level saves its own record", () => {
    start({ levelId: "tdf" });
    playAll(i => i === 0, "tdf");
    expect(loadRecord("hortallet", "tdf-numbers10").score).toBe(9);
    expect(container.querySelectorAll("[data-list=missed] li")).toHaveLength(1);
  });

  it("the last wrong answer offers «Se resultat»", () => {
    start();
    for (let i = 0; i < 9; i++) { answer(heardValue()); tick(900); }
    unlock();
    typeNumber(heardValue() === 1 ? 2 : 1); ok();
    expect(button("Se resultat")).toBeTruthy();
    expect(button("Neste")).toBeUndefined();
  });
});

describe("Hør tallet: «60 sekunder» round", () => {
  it("counts down, keeps the right number 1 s after a mistake, and has no «Neste»", () => {
    start({ mode: "seconds60" });
    expect(container.querySelector('[aria-label="60 sekunder igjen"]')).toBeTruthy();
    unlock();
    const text = heard();
    const value = heardValue();
    typeNumber(value === 1 ? 2 : 1); ok();
    expect(container.querySelector("[data-right-number]").textContent).toBe(String(value));
    expect(button("Neste")).toBeUndefined();
    tick(950);
    expect(heard()).toBe(text);
    tick(100);
    expect(container.querySelector("[data-reveal]")).toBeNull();
    expect(container.querySelector('[aria-label="58 sekunder igjen"]')).toBeTruthy();
  });

  it("after a wrong answer the keypad steps aside until the next number, after a right one the keys stay shut", () => {
    start({ mode: "seconds60" });
    unlock();
    typeNumber(heardValue() === 1 ? 2 : 1); ok();
    expect(container.querySelectorAll(".ht-key")).toHaveLength(0);
    expect(container.querySelector("[data-reveal]")).toBeTruthy();
    tick(1100);
    expect(container.querySelectorAll(".ht-key")).toHaveLength(12);
    unlock();
    typeNumber(heardValue()); ok();
    expect(key("5").dataset.state).toBe("done");
    click(key("5"));
    expect(container.querySelector("[data-digits]").textContent).toBe(String(heardValue()));
  });

  it("a right answer moves on after 0.4 s", () => {
    start({ mode: "seconds60" });
    unlock();
    typeNumber(heardValue()); ok();
    tick(450);
    expect(container.querySelector("[data-reveal]")).toBeNull();
  });

  it("ends when the time is up, with the right answers as the score", () => {
    start({ mode: "seconds60" });
    unlock();
    typeNumber(heardValue()); ok();
    tick(500);
    unlock();
    typeNumber(heardValue() === 1 ? 2 : 1); ok();
    tick(70000);
    expect(container.textContent).toContain("Tid ute!");
    expect(container.textContent).toContain("Ny rekord!");
    expect(loadRecord("hortallet", "1-9-seconds60").score).toBe(1);
    expect(loadRecord("hortallet", "1-9-numbers10")).toBeNull();
    expect(container.querySelectorAll("[data-list=missed] li")).toHaveLength(1);
  });

  it("the clock stands still while the exit dialog is open", () => {
    start({ mode: "seconds60" });
    answer(heardValue());
    tick(500);
    click(button("Tilbake"));
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    const left = () => container.querySelector('[aria-label$="sekunder igjen"]').textContent;
    const before = left();
    tick(20000);
    expect(left()).toBe(before);
    click(button("Fortsett"));
    tick(3000);
    expect(Number(left())).toBe(Number(before) - 3);
  });
});

describe("Hør tallet: leaving", () => {
  it("leaves at once before the first answer", () => {
    start();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("asks «Vil du avslutte spillet?» once an answer is given, and saves nothing", () => {
    start();
    answer(heardValue());
    click(button("Tilbake"));
    expect(container.textContent).toContain("Vil du avslutte spillet?");
    expect(onBack).toHaveBeenCalledTimes(0);
    click(button("Avslutt"));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(loadRecord("hortallet", "1-9-numbers10")).toBeNull();
    expect(onGameComplete).not.toHaveBeenCalled();
  });
});

describe("Hør tallet: a listen button never stops the sound", () => {
  // The app's speak() is an on/off switch: the same text while it plays stops it. This fake does the same.
  const toggleSpeak = () => vi.fn((text) => { tts.playing = tts.playing === text ? null : text; });

  it("«Hør tallet» and «Sakte» pressed while the number plays start it again instead of stopping it", () => {
    speak = toggleSpeak();
    start();
    const text = heard();
    expect(tts.playing).toBe(text);
    click(container.querySelector(".lj-play"));
    expect(tts.playing).toBe(text);
    expect(speak).toHaveBeenLastCalledWith(text, 1);
    click(button("Sakte"));
    expect(tts.playing).toBe(text);
    expect(speak).toHaveBeenLastCalledWith(text, 0.5);
    expect(tts.stop).toHaveBeenCalled();
  });

  it("the numbers on the result screen restart too", () => {
    speak = toggleSpeak();
    start();
    for (let i = 0; i < 10; i++) {
      unlock();
      const value = heardValue();
      typeNumber(value === 1 ? 2 : 1); ok(); click(button("Neste") || button("Se resultat"));
    }
    const word = container.querySelector("[data-list=missed] li button");
    tts.playing = null;
    click(word);
    const playing = tts.playing;
    expect(playing).not.toBeNull();
    click(word);
    expect(tts.playing).toBe(playing);
  });

  it("the number word on the result screen also restarts", () => {
    speak = toggleSpeak();
    start();
    unlock();
    typeNumber(heardValue() === 1 ? 2 : 1); ok();
    const word = container.querySelector(".ht-answer button.ex-speak");
    tts.playing = null;
    click(word);
    const playing = tts.playing;
    expect(playing).not.toBeNull();
    click(word);
    expect(tts.playing).toBe(playing);
  });
});

describe("Hør tallet: the exit dialog holds the auto-advance", () => {
  const counter = (n) => expect(container.textContent).toContain(`${n}/10`);

  it("nothing moves or is read behind the dialog, and «Fortsett» waits only the time left", () => {
    start();
    answer(heardValue());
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
    for (let i = 0; i < 9; i++) { answer(heardValue()); tick(900); }
    answer(heardValue());
    click(button("Tilbake"));
    tick(20000);
    counter(10);
    expect(onGameComplete).not.toHaveBeenCalled();
    click(button("Avslutt"));
    tick(20000);
    expect(onGameComplete).not.toHaveBeenCalled();
    expect(loadRecord("hortallet", "1-9-numbers10")).toBeNull();
  });

  it("the number is not read again behind the dialog after a wrong answer", () => {
    start();
    answer(heardValue() === 1 ? 2 : 1);
    click(button("Tilbake"));
    speak.mockClear();
    tick(20000);
    expect(speak).not.toHaveBeenCalled();
    click(button("Fortsett"));
    tick(600);
    expect(speak).toHaveBeenCalledTimes(1);
    click(button("Tilbake"));
    click(button("Fortsett"));
    tick(5000);
    expect(speak).toHaveBeenCalledTimes(1);
  });
});
