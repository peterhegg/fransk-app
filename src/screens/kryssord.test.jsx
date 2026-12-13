import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [],
}));

const here = dirname(fileURLToPath(import.meta.url));
const { default: KryssordScreen } = await import("./KryssordScreen.jsx");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { MIN_WORDS } = await import("./kryssordLogic.js");

const BANK = [
  ["le chat", "katten"], ["la maison", "huset"], ["le pain", "brødet"], ["la table", "bordet"], ["le livre", "boken"],
  ["porter", "å bære / å ha på seg"], ["le train", "toget"], ["la fenêtre", "vinduet"], ["le jardin", "hagen"],
  ["la voiture", "bilen"], ["le matin", "morgenen"], ["la rivière", "elva"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));
const answerOf = (hint) => BANK.find(w => w.no.split("/")[0].trim() === hint).fr.replace(/^(le |la |l')/, "");

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let root, container, onBack, onNav, onGameComplete;
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockImplementation(seeded(11));
  window.scrollTo = vi.fn();
  onBack = vi.fn(); onNav = vi.fn(); onGameComplete = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); vi.restoreAllMocks(); });

const render = (words = BANK) => act(() => root.render(<KryssordScreen words={words} onBack={onBack} onNav={onNav} onGameComplete={onGameComplete} isOnline />));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const click = (el) => act(() => el.click());
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const rows = () => [...container.querySelectorAll(".kw-hint")];
const hintOf = (row) => row.querySelector("span").textContent.replace(/^\d+\.\s*/, "").trim();
const input = () => container.querySelector(".kw-entry input");
const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
const typeInto = (value) => act(() => { setter.call(input(), value); input().dispatchEvent(new Event("input", { bubbles: true })); });
const progress = () => container.querySelector("[data-progress]").textContent;
const clue = () => container.querySelector("[data-clue]").textContent;
const text = () => container.textContent;

function fill(answer = answerOf) {
  for (const row of rows()) { click(row); typeInto(answer(hintOf(row))); }
}

describe("Kryssord on the game shell", () => {
  it("too few usable words: the shared message with the minimum the game really uses, and no clock", () => {
    render(BANK.slice(0, MIN_WORDS - 1));
    expect(text()).toContain(`Du trenger minst ${MIN_WORDS} ord for å spille. Nå har du ${MIN_WORDS - 1}.`);
    expect(container.querySelector(".kw-sticky")).toBeNull();
    expect(container.querySelector("[role=progressbar]")).toBeNull();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalled();
  });

  it("empty bank says so", () => {
    render([]);
    expect(text()).toContain("Du har ingen ord her ennå.");
    expect(container.querySelector(".kw-sticky")).toBeNull();
  });

  it("words that cannot be used (one word, œ, too long) do not count towards the minimum", () => {
    render([{ id: 1, fr: "la sœur", no: "søsteren" }, { id: 2, fr: "très bien", no: "veldig bra" }, { id: 3, fr: "boulangerie", no: "bakeri" }, ...BANK.slice(0, 2)]);
    expect(text()).toContain(`Nå har du 2.`);
  });

  it("starts straight on the board with the instruction, progress line and filled count", () => {
    render();
    expect(text()).toContain("Trykk et hint og skriv ordet.");
    expect(progress()).toMatch(/^0 av \d+ ord fylt ut$/);
    expect(container.querySelector("[role=progressbar]")).not.toBeNull();
    expect(button("Start")).toBeUndefined();
    expect(container.querySelectorAll(".kw-cell").length).toBeGreaterThan(10);
    expect(container.querySelector(".kw-blocked")).not.toBeNull();
  });

  it("the hint is the first meaning only and the first word is already selected", () => {
    render();
    expect(rows().every(r => !hintOf(r).includes("/"))).toBe(true);
    expect(text()).not.toContain("ha på seg");
    expect(rows()[0].getAttribute("aria-pressed")).toBe("true");
    expect(clue()).toContain(hintOf(rows()[0]));
  });

  it("grid, answer field and clue sit in the pinned block; the hint list is outside it", () => {
    render();
    const block = container.querySelector(".kw-sticky");
    expect(block.querySelector(".kw-board")).not.toBeNull();
    expect(block.querySelector(".ex-input")).not.toBeNull();
    expect(block.querySelector("[data-clue]")).not.toBeNull();
    expect(block.querySelector(".kw-hint")).toBeNull();
    expect(container.querySelectorAll(".kw-hint").length).toBe(rows().length);
  });

  it("the answer field only takes letters of the language, lower case, up to the word length", () => {
    render();
    const len = Number(container.querySelector(".kw-clue-len").textContent.match(/\d+/)[0]);
    typeInto("ÉTAPE12-!zzzzzzzzzz");
    expect(input().value).toBe("étapezzzzzzzzzz".slice(0, len));
    expect(input().value).toMatch(/^[a-zé]+$/);
  });

  it("Enter goes on to the next word that is not filled; the arrow button steps one word", () => {
    render();
    const first = hintOf(rows()[0]);
    typeInto(answerOf(first));
    const before = clue();
    act(() => input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(clue()).not.toBe(before);
    expect(rows()[0].getAttribute("aria-pressed")).toBe("false");
    const now = clue();
    click(container.querySelector(".kw-next"));
    expect(clue()).not.toBe(now);
  });

  it("tapping a hint picks that word; the count follows what is filled", () => {
    render();
    const target = rows()[2];
    click(target);
    expect(target.getAttribute("aria-pressed")).toBe("true");
    expect(clue()).toContain(hintOf(target));
    typeInto(answerOf(hintOf(target)));
    expect(progress()).toMatch(/^1 av \d+ ord fylt ut$/);
    expect(target.textContent.toLowerCase()).toContain(answerOf(hintOf(target)));
  });

  it("the check button waits until something is written", () => {
    render();
    expect(button("Sjekk svar")).toBeUndefined();
    typeInto("a");
    expect(button("Sjekk svar")).toBeDefined();
  });

  it("all right: «Perfekt!», time as record in m:ss, and the record is saved", () => {
    render();
    tick(75_000);
    fill();
    click(button("Sjekk svar"));
    expect(text()).toContain("Perfekt!");
    expect(text()).toContain("1:15");
    expect(text()).toContain("Ny rekord!");
    expect(container.querySelector("[data-wrong-words]")).toBeNull();
    expect(loadRecord("kryssord")?.score).toBe(75);
    expect(onGameComplete).toHaveBeenCalledTimes(1);
  });

  it("some wrong: no record, no retry, the wrong words are shown with «Du svarte» and «Riktig svar»", () => {
    render();
    tick(40_000);
    const all = rows();
    const [h0, h1] = [hintOf(all[0]), hintOf(all[1])];
    fill((hint) => (hint === h0 ? "xxx" : hint === h1 ? "" : answerOf(hint)));
    click(button("Sjekk svar"));
    expect(text()).toContain("Runden er ferdig!");
    expect(text()).toContain("Tiden blir rekord bare når alle ordene er riktige.");
    expect(text()).toContain("Ingen rekord ennå.");
    expect(button("Prøv igjen")).toBeUndefined();
    expect(loadRecord("kryssord")).toBeNull();
    const wrong = [...container.querySelectorAll("[data-wrong]")];
    expect(wrong).toHaveLength(2);
    const card = (hint) => wrong.find(w => w.querySelector(".kw-wrong-hint").textContent === hint);
    expect(card(h0).textContent).toContain("Du svarte: xxx");
    expect(card(h1).textContent).toContain("Du svarte: –");
    expect(wrong.every(w => w.textContent.includes("Riktig svar:"))).toBe(true);
    expect(container.querySelectorAll("[data-wrong] button.ex-speak")).toHaveLength(2);
    expect(button("Få tilbakemelding")).toBeDefined();
  });

  it("the result shows right, wrong and time", () => {
    render();
    tick(65_000);
    fill((hint) => (hint === hintOf(rows()[0]) ? "" : answerOf(hint)));
    click(button("Sjekk svar"));
    const stats = container.textContent;
    expect(stats).toMatch(/RIKTIGE|Riktige/i);
    expect(stats).toContain("1:05");
    expect(container.querySelectorAll("[data-wrong]")).toHaveLength(1);
  });

  it("a worse time never replaces the record; a better one does", () => {
    const play = (seconds) => {
      render();
      tick(seconds * 1000);
      fill();
      click(button("Sjekk svar"));
    };
    play(75);
    expect(loadRecord("kryssord").score).toBe(75);
    click(button("Spill igjen"));
    tick(100_000);
    fill();
    click(button("Sjekk svar"));
    expect(loadRecord("kryssord").score).toBe(75);
    expect(text()).toContain("Rekord: 1:15");
    expect(text()).not.toContain("Ny rekord!");
    click(button("Spill igjen"));
    tick(50_000);
    fill();
    click(button("Sjekk svar"));
    expect(loadRecord("kryssord").score).toBe(50);
    expect(text()).toContain("Ny rekord!");
    expect(text()).toContain("Forrige rekord: 1:15 → 0:50");
  });

  it("a round with wrong words does not touch an existing record", () => {
    localStorage.setItem("fransk-game-record-kryssord", JSON.stringify({ score: 90, at: 1 }));
    render();
    tick(20_000);
    fill((hint) => (hint === hintOf(rows()[0]) ? "" : answerOf(hint)));
    click(button("Sjekk svar"));
    expect(loadRecord("kryssord").score).toBe(90);
    expect(text()).toContain("Rekord: 1:30");
  });

  it("«Spill igjen» gives a new empty board", () => {
    render();
    fill((hint) => (hint === hintOf(rows()[0]) ? "" : answerOf(hint)));
    click(button("Sjekk svar"));
    click(button("Spill igjen"));
    expect(progress()).toMatch(/^0 av \d+ ord fylt ut$/);
    expect(container.querySelector(".kw-sticky")).not.toBeNull();
  });

  it("«Hjem» on the result goes to Hjem", () => {
    render();
    typeInto("a");
    click(button("Sjekk svar"));
    click(button("Hjem"));
    expect(onNav).toHaveBeenCalledWith("home");
  });

  it("leaving with nothing written goes straight out; with something written it asks first", () => {
    render();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
    typeInto("ab");
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(text()).toContain("Vil du avslutte spillet?");
    expect(text()).toContain("Runden blir ikke lagret.");
    click(button("Fortsett"));
    expect(text()).not.toContain("Vil du avslutte spillet?");
    expect(input().value).toBe("ab");
    click(button("Tilbake"));
    click(button("Avslutt"));
    expect(onBack).toHaveBeenCalledTimes(2);
    expect(loadRecord("kryssord")).toBeNull();
  });

  it("«Nytt» starts at once on an empty board, and asks when something is written", () => {
    render();
    click(button("Nytt"));
    expect(text()).not.toContain("Vil du lage et nytt kryssord?");
    typeInto("ab");
    click(button("Nytt"));
    expect(text()).toContain("Vil du lage et nytt kryssord?");
    expect(text()).toContain("Det du har skrevet blir ikke lagret.");
    click(button("Fortsett"));
    expect(input().value).toBe("ab");
    click(button("Nytt"));
    click(button("Nytt kryssord"));
    expect(progress()).toMatch(/^0 av/);
    expect(input().value).toBe("");
  });

  it("the clock stands still while a dialog is open", () => {
    render();
    tick(5000);
    expect(text()).toContain("0:05");
    typeInto("a");
    click(button("Tilbake"));
    tick(30_000);
    click(button("Fortsett"));
    tick(1000);
    expect(text()).toContain("0:06");
  });

  it("«Nytt» is a real button, at least 44 px tall by its style", () => {
    render();
    const css = readFileSync(join(here, "../styles/spill-b.css"), "utf8");
    expect(css).toMatch(/\.kw-new\s*\{[^}]*min-height:\s*44px/);
    expect(css).toMatch(/\.kw-hint\s*\{[^}]*min-height:\s*var\(--ex-touch\)/);
    expect(css).toMatch(/\.kw-next\s*\{[^}]*min-height:\s*var\(--ex-touch\)/);
  });
});

describe("Kryssord: dyslexia rules", () => {
  const css = readFileSync(join(here, "../styles/spill-b.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

  it("scrolls softly only when the animation switch is on", () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: false }));
      render();
      click(rows()[0]);
      expect(scroll).toHaveBeenLastCalledWith({ block: "start", behavior: "auto" });
      localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: true }));
      click(rows()[1]);
      expect(scroll).toHaveBeenLastCalledWith({ block: "start", behavior: "smooth" });
    } finally { delete Element.prototype.scrollIntoView; }
  });

  it("hints and the active hint use the shared line height", () => {
    expect(rule(".kw-hint")).toMatch(/line-height:\s*var\(--ex-line\)/);
    expect(rule(".kw-clue")).toMatch(/line-height:\s*var\(--ex-line\)/);
  });

  it("the square numbers are 13 px, and a numbered square keeps its letter clear of the number", () => {
    expect(rule(".kw-num")).toMatch(/font-size:\s*13px/);
    expect(rule('.kw-cell[data-numbered="true"]')).toMatch(/align-items:\s*flex-end/);
    render();
    const numbered = [...container.querySelectorAll(".kw-cell")].filter(c => c.querySelector(".kw-num"));
    expect(numbered.length).toBeGreaterThan(0);
    for (const c of numbered) expect(c.dataset.numbered).toBe("true");
    for (const c of [...container.querySelectorAll(".kw-cell")].filter(c => !c.querySelector(".kw-num"))) expect(c.hasAttribute("data-numbered")).toBe(false);
  });

  it("a typed word in the hint list is not capitals-only and not letter-spaced", () => {
    expect(rule('.kw-hint-state[data-typed="true"]')).not.toMatch(/text-transform|letter-spacing/);
    expect(rule('.kw-hint-state[data-typed="true"]')).toMatch(/font-weight/);
  });

  it("the grid keeps one capital letter per square (a letter, not a word)", () => {
    expect(rule(".kw-cell")).toMatch(/text-transform:\s*uppercase/);
  });
});

describe("source rules", () => {
  const read = (name) => readFileSync(join(here, name), "utf8");
  const files = { screen: read("./KryssordScreen.jsx"), css: read("../styles/spill-b.css"), logic: read("./kryssordLogic.js") };

  it("uses tokens only: no hex or rgba colours, and --cream is not used for «selected»", () => {
    for (const [name, src] of Object.entries(files)) {
      expect(src, name).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(src, name).not.toMatch(/rgba?\(/);
    }
    expect(files.css).not.toContain("var(--cream)");
    expect(files.screen).not.toContain("--cream");
  });

  it("no text below 11 px", () => {
    for (const [name, src] of Object.entries(files)) {
      for (const m of src.matchAll(/font-size:\s*(\d+)px/g)) expect(Number(m[1]), name).toBeGreaterThanOrEqual(11);
      for (const m of src.matchAll(/fontSize:\s*(\d+)\b/g)) expect(Number(m[1]), name).toBeGreaterThanOrEqual(11);
    }
  });

  it("no hard-coded language name in the screen", () => {
    const code = files.screen.replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/fransk|tysk|french|german/i);
  });
});

describe("Kryssord records per board size", () => {
  const OLD = JSON.stringify({ score: 90, at: 1 });
  const solve = () => {
    render(BANK.slice(0, 5));
    const words = rows().length;
    expect(words).toBeLessThan(8);
    tick(20_000);
    fill();
    click(button("Sjekk svar"));
    return words;
  };

  it("a smaller crossword gets its own record and leaves the old one as it was", () => {
    localStorage.setItem("fransk-game-record-kryssord", OLD);
    const words = solve();
    expect(localStorage.getItem("fransk-game-record-kryssord")).toBe(OLD);
    expect(loadRecord("kryssord", String(words)).score).toBe(20);
    expect(text()).toContain("Ny rekord!");
    expect(text()).toContain(`Rekorden gjelder kryssord med ${words} ord.`);
  });

  it("a round with wrong words shows the record for its own size", () => {
    localStorage.setItem("fransk-game-record-kryssord", OLD);
    render(BANK.slice(0, 5));
    const words = rows().length;
    localStorage.setItem(`fransk-game-record-kryssord-${words}`, JSON.stringify({ score: 42, at: 1 }));
    fill((hint) => (hint === hintOf(rows()[0]) ? "" : answerOf(hint)));
    click(button("Sjekk svar"));
    expect(text()).toContain("Rekord: 0:42");
    expect(text()).not.toContain("Rekord: 1:30");
  });
});
