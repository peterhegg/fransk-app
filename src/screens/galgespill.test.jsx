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

const { default: GalgespillScreen } = await import("./GalgespillScreen.jsx");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { loadActivityLog } = await import("../utils.jsx");
const { LANGUAGES } = await import("../languages/index.js");
const { bareText, guessKey, lettersOf } = await import("./galgespillLogic.js");

const FR = LANGUAGES.fr;
const BANK = [
  ["le chat", "katten / hannkatten"], ["la chambre", "rommet"], ["l'été", "sommeren"], ["le café", "kaffen"], ["merci", "takk"],
  ["à droite", "til høyre"], ["grand-père", "bestefar"], ["le garçon", "gutten"], ["la table", "bordet"], ["le livre", "boken"],
  ["il", "han"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));
const USABLE = BANK.length - 1; // «il» has only two letters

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

const screen = (words = BANK) => <GalgespillScreen words={words} onBack={onBack} speak={speak} onNav={onNav} onGameComplete={onGameComplete} />;
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const keys = () => [...container.querySelectorAll(".gg-key")];
const key = (k) => keys().find(b => b.textContent === k);
const press = (k) => click(key(k));
const start = (words = BANK) => { bank = words; render(screen(words)); click(button("Start")); };

// The bank word that is being asked, found from the Norwegian hint on the screen.
let bank = BANK;
const current = () => {
  const hint = container.querySelector(".gg-hint").textContent;
  return bank.find(w => w.no.split(" / ")[0] === hint);
};
const target = () => bareText(current().fr, FR);
const wordKeys = (text) => [...new Set(lettersOf(text).map(ch => guessKey(ch, FR)))];
const solve = () => wordKeys(target()).forEach(press);
const missKeys = (n) => keys().filter(b => !b.disabled).map(b => b.textContent).filter(k => !wordKeys(target()).includes(k)).slice(0, n);
const lose = () => missKeys(7).forEach(press);
const shownWord = () => [...container.querySelectorAll(".gg-slot")].map(s => s.textContent || "_").join("");
const progress = () => container.querySelector("[role=progressbar]");
const streak = () => container.textContent.match(/Ord på rad: (\d+)/)?.[1];

describe("Galgespill: start", () => {
  it("shows the title, the sentence, the cyclist, no record and Start", () => {
    render(screen());
    expect(container.textContent).toContain("Galgespill");
    expect(container.textContent).toContain("Gjett ordet, én bokstav av gangen.");
    expect(container.textContent).toContain("Ingen rekord ennå.");
    expect(container.querySelector("svg.gg-cyclist")).toBeTruthy();
    expect(button("Start")).toBeTruthy();
    expect(speak).not.toHaveBeenCalled();
  });

  it("under 5 usable words shows the shared message and no round", () => {
    render(screen(BANK.slice(0, 4)));
    expect(container.textContent).toContain("Du trenger minst 5 ord for å spille. Nå har du 4.");
    expect(button("Start")).toBeUndefined();
    expect(container.querySelector("[role=progressbar]")).toBeNull();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalled();
  });

  it("words that cannot be played do not count", () => {
    render(screen([...BANK.slice(0, 4), BANK.at(-1)]));
    expect(container.textContent).toContain("Nå har du 4.");
  });

  it("an empty bank says so", () => {
    render(screen([]));
    expect(container.textContent).toContain("Du har ingen ord her ennå.");
    expect(button("Start")).toBeUndefined();
  });
});

describe("Galgespill: one word", () => {
  it("shows the Norwegian hint (first meaning only), empty slots and 26 lowercase keys, and says nothing aloud", () => {
    start();
    expect(container.querySelector(".gg-hint").textContent).not.toContain("/");
    const slots = [...container.querySelectorAll(".gg-slot")].filter(s => s.dataset.sep === "false");
    expect(slots).toHaveLength(lettersOf(target()).length);
    expect(slots.every(s => s.textContent === "")).toBe(true);
    expect(keys()).toHaveLength(26);
    keys().forEach(b => { expect(b.textContent).toBe(b.textContent.toLowerCase()); expect(b.getAttribute("lang")).toBe("fr"); expect(b.disabled).toBe(false); });
    expect(streak()).toBe("0");
    expect(speak).not.toHaveBeenCalled();
    expect(container.querySelector(".gg-word-speak")).toBeNull();
  });

  it("does not show the word as a sound button before the end (the sound would give it away)", () => {
    start();
    press(wordKeys(target())[0]);
    expect(container.querySelectorAll("button.ex-speak")).toHaveLength(0);
  });

  it("a right letter turns green with a check, is shown in the word and cannot be pressed again", () => {
    start();
    const first = wordKeys(target())[0];
    press(first);
    expect(key(first).dataset.state).toBe("hit");
    expect(key(first).disabled).toBe(true);
    expect(key(first).querySelector("svg")).toBeTruthy();
    expect(container.querySelector(".gg-cyclist").dataset.stage).toBe("0");
    expect(shownWord().toLowerCase().replace(/[^a-zçàâäéèêëîïôöùûü]/g, "")).not.toBe("");
  });

  it("a wrong letter turns red with a cross, costs one step of energy and moves the thin line", () => {
    start();
    const [miss] = missKeys(1);
    expect(Number(progress().getAttribute("aria-valuenow"))).toBe(0);
    press(miss);
    expect(key(miss).dataset.state).toBe("miss");
    expect(key(miss).disabled).toBe(true);
    expect(key(miss).querySelector("svg")).toBeTruthy();
    expect(container.querySelector(".gg-cyclist").dataset.stage).toBe("1");
    expect(container.querySelector(".gg-cyclist").getAttribute("aria-label")).toBe("Syklisten har 6 av 7 krefter igjen");
    expect(progress().getAttribute("aria-valuenow")).toBe("1");
    expect(progress().getAttribute("aria-valuemax")).toBe("7");
  });

  it("two quick taps in the same moment are both counted", () => {
    start();
    const [a, b] = missKeys(2);
    act(() => { key(a).click(); key(b).click(); });
    expect(key(a).dataset.state).toBe("miss");
    expect(key(b).dataset.state).toBe("miss");
    expect(container.querySelector(".gg-cyclist").dataset.stage).toBe("2");
  });

  it("«Hør ordet» comes after 3 wrong letters, reads the word and costs no life", () => {
    start();
    expect(button("Hør ordet")).toBeUndefined();
    missKeys(2).forEach(press);
    expect(button("Hør ordet")).toBeUndefined();
    press(missKeys(1)[0]);
    const hear = button("Hør ordet");
    expect(hear).toBeTruthy();
    click(hear);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(target(), 1);
    expect(container.querySelector(".gg-cyclist").dataset.stage).toBe("3");
  });

  it("when the word is found it turns green, is read after a short wait and Neste gives the next word", () => {
    start();
    const first = current().id;
    solve();
    expect(container.querySelector(".gg-word").dataset.status).toBe("won");
    expect(container.textContent).toContain("Riktig!");
    expect(keys()).toHaveLength(0); // the keyboard makes room for Neste
    expect(speak).not.toHaveBeenCalled();
    tick(600);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(target(), 1);
    expect(streak()).toBe("1");
    click(button("Neste"));
    expect(current().id).not.toBe(first);
    expect(keys()).toHaveLength(26);
    expect(streak()).toBe("1");
    expect(container.querySelector(".gg-cyclist").dataset.stage).toBe("0");
  });

  it("when the word is found the whole word can be tapped for sound", () => {
    start();
    solve();
    const word = container.querySelector("button.gg-word-speak");
    expect(word).toBeTruthy();
    expect(word.getAttribute("aria-label")).toBe(`Hør: ${target()}`);
    click(word);
    expect(speak).toHaveBeenLastCalledWith(target(), 1);
  });

  it("French accents: «e» opens é, è and ê too, the true spelling shows and there is no key for é", () => {
    const accents = [["l'été", "sommeren"], ["l'élève", "eleven"], ["le père", "faren"], ["la mère", "moren"], ["préféré", "foretrukket"]]
      .map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));
    start(accents);
    expect(keys().map(b => b.textContent)).not.toContain("é");
    press("e");
    expect(shownWord()).toMatch(/[éèê]/);
    expect(shownWord()).toBe([...target()].map(ch => (/[eéèêë]/.test(ch) ? ch : "_")).join(""));
    expect(container.querySelector(".gg-cyclist").dataset.stage).toBe("0");
    expect(key("e").dataset.state).toBe("hit");
  });

  it("after the 7th wrong letter the whole word shows, the missing letters are marked, it is read and Se resultat follows", () => {
    start();
    lose();
    expect(container.querySelector(".gg-word").dataset.status).toBe("lost");
    expect(container.querySelector(".gg-cyclist").dataset.stage).toBe("7");
    expect(container.querySelector(".gg-cyclist").getAttribute("aria-label")).toBe("Syklisten har 0 av 7 krefter igjen");
    expect(shownWord()).toBe(target().replace(/ /g, ""));
    expect(container.querySelectorAll('.gg-slot[data-missed="true"]').length).toBeGreaterThan(0);
    expect(container.textContent).toContain("Feil.");
    expect(button("Se resultat")).toBeTruthy();
    expect(button("Neste")).toBeUndefined();
    tick(600);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(target(), 1);
  });

  it("the finished word is read only once", () => {
    start();
    solve();
    tick(5000);
    expect(speak).toHaveBeenCalledTimes(1);
  });
});

describe("Galgespill: a row of words", () => {
  const playRow = (won) => {
    for (let i = 0; i < won; i++) { solve(); tick(600); click(button("Neste") || button("Se resultat")); }
  };

  it("counts words in a row and ends at the first lost word", () => {
    start();
    playRow(3);
    expect(streak()).toBe("3");
    lose();
    expect(streak()).toBe("3");
    click(button("Se resultat"));
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(container.textContent).toContain("Ord på rad");
  });

  it("never asks the same word twice in a row", () => {
    start();
    const seen = [];
    for (let i = 0; i < USABLE; i++) {
      seen.push(current().id);
      solve(); tick(600);
      click(button("Neste") || button("Se resultat"));
    }
    expect(new Set(seen).size).toBe(USABLE);
  });

  it("when every word is solved the row ends with Se resultat and a happy title", () => {
    start();
    playRow(USABLE - 1);
    solve();
    expect(button("Neste")).toBeUndefined();
    click(button("Se resultat"));
    expect(container.textContent).toContain("Alle ordene er løst!");
    expect(container.textContent).toContain("Ny rekord!");
    expect(loadRecord("galgespill").score).toBe(USABLE);
  });

  it("saves the row as the record and says «Ny rekord!»; a shorter row later does not beat it", () => {
    start();
    playRow(3);
    lose();
    click(button("Se resultat"));
    expect(container.textContent).toContain("Ny rekord!");
    expect(loadRecord("galgespill").score).toBe(3);
    click(button("Spill igjen"));
    expect(streak()).toBe("0");
    playRow(1);
    lose();
    click(button("Se resultat"));
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(loadRecord("galgespill").score).toBe(3);
  });

  it("a row of 0 words is no record", () => {
    start();
    lose();
    click(button("Se resultat"));
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(loadRecord("galgespill")).toBeNull();
  });
});

describe("Galgespill: result", () => {
  it("lists the words of the row and the lost word, each one tappable for sound", () => {
    start();
    const solved = [];
    for (let i = 0; i < 2; i++) { solved.push(target()); solve(); tick(600); click(button("Neste")); }
    const lostWord = target();
    lose();
    click(button("Se resultat"));
    const solvedList = container.querySelector('[data-list="solved"]');
    const lostList = container.querySelector('[data-list="lost"]');
    expect([...solvedList.querySelectorAll("button.ex-speak")].map(b => b.getAttribute("aria-label")).sort()).toEqual(solved.map(w => `Hør: ${w}`).sort());
    expect(lostList.querySelector("button.ex-speak").getAttribute("aria-label")).toBe(`Hør: ${lostWord}`);
    expect(container.textContent).toContain("Ord du bommet på");
    speak.mockClear();
    click(lostList.querySelector("button.ex-speak"));
    expect(speak).toHaveBeenCalledWith(lostWord, 0.85);
  });

  it("shows each word with its Norwegian meaning (first meaning only)", () => {
    start();
    solve(); tick(600); click(button("Neste"));
    lose();
    click(button("Se resultat"));
    container.querySelectorAll("[data-list] li > span").forEach(s => expect(s.textContent).not.toContain("/"));
  });

  it("«Hjem» goes home and «Spill igjen» starts a fresh round at 0", () => {
    start();
    lose();
    click(button("Se resultat"));
    click(button("Hjem"));
    expect(onNav).toHaveBeenCalledWith("home");
    click(button("Spill igjen"));
    expect(streak()).toBe("0");
    expect(keys()).toHaveLength(26);
  });

  it("logs the session and one daily answer per solved word, and tells the app a game was played", () => {
    start();
    for (let i = 0; i < 2; i++) { solve(); tick(600); click(button("Neste")); }
    lose();
    click(button("Se resultat"));
    const today = loadActivityLog().at(-1);
    expect(today.games).toBe(3);
    expect(today.vocab).toBe(2);
    expect(onGameComplete).toHaveBeenCalledTimes(1);
  });

  it("changes no word points", () => {
    const stored = JSON.stringify(BANK);
    localStorage.setItem("fransk-words", stored);
    start();
    solve(); tick(600); click(button("Neste"));
    lose();
    click(button("Se resultat"));
    expect(localStorage.getItem("fransk-words")).toBe(stored);
    expect(BANK.every(w => w.points === 0)).toBe(true);
  });
});

describe("Galgespill: leaving", () => {
  it("leaves at once before the first letter, asks after it", () => {
    start();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("asks «Vil du avslutte spillet?» once a letter is pressed, and saves nothing", () => {
    start();
    solve(); tick(600); click(button("Neste"));
    press(missKeys(1)[0]);
    click(button("Tilbake"));
    expect(container.textContent).toContain("Vil du avslutte spillet?");
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    expect(onBack).toHaveBeenCalledTimes(0);
    click(button("Fortsett"));
    expect(container.textContent).not.toContain("Vil du avslutte spillet?");
    click(button("Tilbake"));
    click(button("Avslutt"));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(loadRecord("galgespill")).toBeNull();
    expect(onGameComplete).not.toHaveBeenCalled();
  });
});

describe("Galgespill: effects and reading", () => {
  it("the cyclist and the boxes follow the animation switch", () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: false }));
    start();
    expect(container.querySelector(".gg-cyclist").dataset.animate).toBe("false");
    solve();
    expect(container.querySelector("[class*=fb-anim]")).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: true }));
    start();
    expect(container.querySelector(".gg-cyclist").dataset.animate).toBe("true");
    solve();
    expect(container.querySelector("[class*=fb-anim]")).toBeTruthy();
  });

  it("works without a speak prop (no voice) without errors", () => {
    render(<GalgespillScreen words={BANK} onBack={onBack} onNav={onNav} />);
    click(button("Start"));
    missKeys(3).forEach(press);
    click(button("Hør ordet"));
    solve();
    tick(600);
    expect(container.textContent).toContain("Galgespill");
  });

  it("uses no italics, capitals-only or letter-spacing in the game itself (inline styles)", () => {
    start();
    const styled = [...container.querySelectorAll(".gg-play [style]")].map(e => e.getAttribute("style")).join(";");
    expect(styled).not.toMatch(/italic|uppercase|letter-spacing/);
  });
});

describe("Galgespill: a listen button never stops the sound", () => {
  // The app's speak() is an on/off switch: the same text while it plays stops it. This fake does the same.
  const toggleSpeak = () => vi.fn((text) => { tts.playing = tts.playing === text ? null : text; });

  it("«Hør ordet» pressed while the word plays starts it again instead of stopping it", () => {
    speak = toggleSpeak();
    start();
    missKeys(3).forEach(press);
    const word = target();
    click(button("Hør ordet"));
    expect(tts.playing).toBe(word);
    click(button("Hør ordet"));
    expect(tts.playing).toBe(word);
    click(button("Hør ordet"));
    expect(tts.playing).toBe(word);
    expect(tts.stop).toHaveBeenCalledTimes(2);
  });

  it("the finished word, tapped while it is read, is read again from the start", () => {
    speak = toggleSpeak();
    start();
    solve();
    tick(600);
    const word = target();
    expect(tts.playing).toBe(word);
    click(container.querySelector(".gg-word-speak"));
    expect(tts.playing).toBe(word);
    expect(tts.stop).toHaveBeenCalledTimes(1);
  });
});
