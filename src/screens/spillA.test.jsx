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

const { default: MemoryMatchScreen } = await import("./MemoryMatchScreen.jsx");
const { default: TidspressScreen } = await import("./TidspressScreen.jsx");
const { loadRecord } = await import("../components/frame/gameRecord.js");

const BANK = [
  ["le chat", "katten / hannkatten"], ["la maison", "huset"], ["le pain", "brødet"], ["l'eau", "vannet"],
  ["le livre", "boken"], ["la table", "bordet"], ["la rue", "gata"], ["le vin", "vinen"], ["la clé", "nøkkelen"], ["le train", "toget"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));
const noOf = (text) => BANK.find(w => w.no.split("/")[0].trim() === text);

let root, container, onBack, onNav, speak;
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  onBack = vi.fn(); onNav = vi.fn(); speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const cards = () => [...container.querySelectorAll("button[data-pair]")];
const states = () => cards().map(c => c.dataset.state);
const memory = (words) => render(<MemoryMatchScreen words={words} onBack={onBack} speak={speak} onNav={onNav} />);
const tidspress = (words) => render(<TidspressScreen words={words} onBack={onBack} speak={speak} onNav={onNav} />);

describe("Memory", () => {
  it("under 4 pairs shows the message, no board and no clock", () => {
    memory(BANK.slice(0, 3));
    expect(container.textContent).toContain("Du trenger minst 4 ord for å spille. Nå har du 3.");
    expect(cards()).toHaveLength(0);
    expect(container.querySelector("[role=progressbar]")).toBeNull();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalled();
  });

  it("empty bank says so", () => {
    memory([]);
    expect(container.textContent).toContain("Du har ingen ord her ennå.");
    expect(cards()).toHaveLength(0);
  });

  it("makes 16 face-down cards for 8 pairs, with the standard instruction", () => {
    memory(BANK);
    expect(cards()).toHaveLength(16);
    expect(new Set(states())).toEqual(new Set(["back"]));
    expect(container.textContent).toContain("Finn ordene som hører sammen.");
  });

  it("a wrong pair turns red with a cross, then flips back after 0.9 s", () => {
    memory(BANK);
    const [a, b] = [cards()[0], cards().find(c => c.dataset.pair !== cards()[0].dataset.pair)];
    click(a); click(b);
    expect(a.dataset.state).toBe("wrong");
    expect(b.dataset.state).toBe("wrong");
    expect(a.querySelector("svg")).toBeTruthy();
    tick(850);
    expect(a.dataset.state).toBe("wrong");
    tick(100);
    expect(a.dataset.state).toBe("back");
    expect(b.dataset.state).toBe("back");
  });

  it("cards are locked while a wrong pair is shown", () => {
    memory(BANK);
    const pair0 = cards().filter(c => c.dataset.pair === "0");
    const pair1 = cards().filter(c => c.dataset.pair === "1");
    click(pair0[0]); click(pair1[0]);
    click(pair0[1]);
    expect(pair0[1].dataset.state).toBe("back");
  });

  it("a right pair turns green with a check and stays", () => {
    memory(BANK);
    const pair = cards().filter(c => c.dataset.pair === "3");
    click(pair[0]); click(pair[1]);
    expect(pair.map(c => c.dataset.state)).toEqual(["correct", "correct"]);
    expect(pair[0].querySelector("svg")).toBeTruthy();
    tick(2000);
    expect(pair.map(c => c.dataset.state)).toEqual(["correct", "correct"]);
    // matched cards ignore more taps
    click(pair[0]);
    expect(pair[0].dataset.state).toBe("correct");
  });

  it("shows the first meaning only", () => {
    memory([{ id: 1, fr: "porter", no: "å bære / å ha på seg" }, ...BANK.slice(1, 8)]);
    const text = [...Array(8).keys()].flatMap(p => cards().filter(c => c.dataset.pair === String(p)).map(c => (click(c), c.getAttribute("aria-label")))).join("|");
    expect(text).toContain("å bære");
    expect(text).not.toContain("å ha på seg");
    expect(text).not.toContain("/");
  });

  it("speaks only foreign cards", () => {
    memory(BANK);
    const toggles = cards().filter(c => c.dataset.pair === "0");
    const seen = [];
    for (const c of toggles) { click(c); seen.push(c.querySelector("[lang]").getAttribute("lang")); }
    expect(seen.sort()).toEqual(["fr", "nb"]);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][1]).toBe(0.8);
  });

  it("finishing all pairs shows the result and saves the time as record", () => {
    memory(BANK);
    tick(3000);
    for (let p = 0; p < 8; p++) {
      const pair = cards().filter(c => c.dataset.pair === String(p));
      click(pair[0]); click(pair[1]);
    }
    tick(1000);
    expect(container.textContent).toContain("Fullført!");
    expect(container.textContent).toContain("Ny rekord!");
    const rec = loadRecord("memory");
    expect(rec.score).toBeGreaterThanOrEqual(3);
    expect(rec.score).toBeLessThanOrEqual(4);
    click(button("Hjem"));
    expect(onNav).toHaveBeenCalledWith("home");
  });

  it("a slower second round is not a record and shows the old one", () => {
    localStorage.setItem("fransk-game-record-memory", JSON.stringify({ score: 1, at: 1 }));
    memory(BANK);
    tick(5000);
    for (let p = 0; p < 8; p++) {
      const pair = cards().filter(c => c.dataset.pair === String(p));
      click(pair[0]); click(pair[1]);
    }
    tick(1000);
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(container.textContent).toContain("Rekord: 0:01");
    expect(loadRecord("memory").score).toBe(1);
  });

  it("phone back or Tilbake asks once the round has begun", () => {
    memory(BANK);
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
    onBack.mockClear();
    click(cards()[0]);
    click(button("Tilbake"));
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    expect(onBack).not.toHaveBeenCalled();
  });
});

describe("Memory: red only means wrong", () => {
  const colorOf = (label) => [...container.querySelectorAll("div")].find(d => d.children.length === 0 && d.textContent === label)?.previousElementSibling?.style.color;

  it("the result time is neutral and the mistakes are red", () => {
    memory(BANK);
    click(cards().find(c => c.dataset.pair === "0"));
    click(cards().find(c => c.dataset.pair === "1"));
    tick(1000);
    for (let p = 0; p < 8; p++) {
      const pair = cards().filter(c => c.dataset.pair === String(p) && c.dataset.state !== "correct");
      pair.forEach(click);
      tick(1000);
    }
    expect(container.textContent).toContain("Fullført!");
    expect(colorOf("Tid")).toBe("var(--text)");
    expect(colorOf("Feil")).toBe("var(--fb-wrong)");
  });

  it("an open Norwegian card is a neutral tint, never the accent colour that is red in light French mode", () => {
    memory(BANK);
    let open = null;
    for (let p = 0; p < 8 && !open; p++) {
      const [a, b] = cards().filter(c => c.dataset.pair === String(p));
      click(a);
      if (a.dataset.state === "no") open = a; else click(b);
    }
    expect(open?.dataset.state).toBe("no");
    expect(open.getAttribute("style")).not.toMatch(/--cream|--accent|--fb-wrong/);
    expect(open.getAttribute("style")).toMatch(/--text/);
  });
});

describe("Memory: clock and long words", () => {
  const clock = () => container.querySelector('[aria-label^="Tid "]').textContent;

  it("the clock stands still while the exit dialog is open and goes on after «Fortsett»", () => {
    memory(BANK);
    click(cards()[0]);
    tick(3000);
    expect(clock()).toBe("0:03");
    click(button("Tilbake"));
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    tick(10000);
    expect(clock()).toBe("0:03");
    click(button("Fortsett"));
    tick(2000);
    expect(clock()).toBe("0:05");
  });

  it("uses fewer columns and lower cards when a word is too wide for a 4-column card", () => {
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function () {
      const width = this.hasAttribute("data-probe") ? this.textContent.length * 7 : this.hasAttribute("data-cols") ? 351 : 0;
      return { width, height: 0, top: 0, left: 0, right: width, bottom: 0, x: 0, y: 0, toJSON() {} };
    });
    try {
      memory(BANK);
      const grid = () => container.querySelector("[data-cols]");
      expect(grid().dataset.cols).toBe("4");
      expect(grid().style.gridTemplateColumns).toContain("repeat(4");
      act(() => root.unmount());
      root = createRoot(container);
      memory([{ id: 99, fr: "le vélo", no: "sykkeldatamaskinen" }, ...BANK.slice(0, 7)]);
      expect(grid().dataset.cols).toBe("2");
      expect(grid().style.gridTemplateColumns).toContain("repeat(2");
      expect(cards()[0].style.height).toBe("60px");
    } finally { rect.mockRestore(); }
  });

  it("never lowers the card text below the exercise text size", () => {
    memory(BANK);
    click(cards()[0]);
    const text = cards()[0].querySelector("[lang]");
    expect(text.style.fontSize).toBe("var(--ex-small-size)");
  });
});

describe("Memory: hear an open card again", () => {
  const sideOf = (card) => card.dataset.state;          // "fr" or "no" while the card is open and not yet paired
  const openPair = (n) => { const pair = cards().filter(c => c.dataset.pair === String(n)); pair.forEach(click); return pair; };
  const frOf = (pair) => pair.find(c => c.querySelector("[lang]").getAttribute("lang") === "fr");
  const noOf2 = (pair) => pair.find(c => c.querySelector("[lang]").getAttribute("lang") === "nb");

  it("a found foreign card can be tapped to hear it again, with a small speaker icon", () => {
    memory(BANK);
    const pair = openPair(3);
    const fr = frOf(pair);
    expect(fr.querySelector("[data-speaker] svg")).toBeTruthy();
    expect(fr.getAttribute("aria-label")).toBe(`Hør: ${fr.querySelector("[lang]").textContent}`);
    speak.mockClear();
    click(fr);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(fr.querySelector("[lang]").textContent, 0.8);
    click(fr);
    expect(speak).toHaveBeenCalledTimes(2);
    expect(pair.map(c => c.dataset.state)).toEqual(["correct", "correct"]);
  });

  it("the Norwegian card has no speaker and makes no sound when tapped", () => {
    memory(BANK);
    const pair = openPair(3);
    const no = noOf2(pair);
    expect(no.querySelector("[data-speaker]")).toBeNull();
    expect(no.hasAttribute("data-hearable")).toBe(false);
    speak.mockClear();
    click(no);
    expect(speak).not.toHaveBeenCalled();
  });

  it("an open foreign card that waits for its partner is heard again and stays open, nothing else changes", () => {
    memory(BANK);
    const card = cards().find(c => c.dataset.pair === "0");
    click(card);
    const side = sideOf(card);
    speak.mockClear();
    click(card);
    expect(speak).toHaveBeenCalledTimes(side === "fr" ? 1 : 0);
    expect(card.dataset.state).toBe(side);
    expect(states().filter(s => s !== "back")).toHaveLength(1);
    expect(container.querySelector("[aria-label^='Tid ']").textContent).toBe("0:00");
  });

  it("closed cards have no speaker", () => {
    memory(BANK);
    expect(container.querySelectorAll("[data-speaker]")).toHaveLength(0);
    expect(cards().every(c => c.getAttribute("aria-label") === "Skjult kort")).toBe(true);
  });

  it("a found foreign card can be heard even while a wrong pair is shown", () => {
    memory(BANK);
    const fr = frOf(openPair(0));
    const a = cards().find(c => c.dataset.pair === "1");
    const b = cards().find(c => c.dataset.pair === "2");
    click(a); click(b);
    expect(states().filter(s => s === "wrong")).toHaveLength(2);
    speak.mockClear();
    click(fr);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(states().filter(s => s === "wrong")).toHaveLength(2);
  });

  it("the whole card is the tap target: 44 px or more in every column setup", () => {
    memory(BANK);
    for (const c of cards()) expect(parseInt(c.style.height, 10), c.style.height).toBeGreaterThanOrEqual(44);
  });

  it("card text has line height 1.4 or more and no word is cut anywhere (hyphens by the language instead)", () => {
    memory(BANK);
    openPair(3);
    const texts = [...container.querySelectorAll("button[data-pair] [lang]")];
    expect(texts.length).toBe(2);
    for (const t of texts) {
      expect(parseFloat(t.style.lineHeight)).toBeGreaterThanOrEqual(1.4);
      expect(t.style.overflowWrap).not.toBe("anywhere");
      expect(t.style.hyphens).toBe("auto");
      expect(t.getAttribute("lang")).toBeTruthy();
    }
  });
});

describe("Tidspress", () => {
  const options = () => [...container.querySelectorAll("button[data-state]")];
  const question = () => container.querySelector("[data-prompt]").textContent;
  const right = () => options().find(o => noOf(question()).fr === o.textContent.trim());
  const wrong = () => options().find(o => noOf(question()).fr !== o.textContent.trim());

  it("under 8 words shows the message, no clock", () => {
    tidspress(BANK.slice(0, 7));
    expect(container.textContent).toContain("Du trenger minst 8 ord for å spille. Nå har du 7.");
    expect(button("Start")).toBeUndefined();
    expect(container.querySelector("[role=progressbar]")).toBeNull();
  });

  it("start screen: instruction, bonus rule, and the old record moved from the old key", () => {
    localStorage.setItem("fransk-tidspress-highscore", "350");
    tidspress(BANK);
    expect(container.textContent).toContain("Velg riktig ord på fransk før tiden går ut.");
    expect(container.textContent).toContain("5 riktige på rad gir 1,5× poeng.");
    expect(container.textContent).toContain("Rekord: 350");
    expect(localStorage.getItem("fransk-tidspress-highscore")).toBe("350");
  });

  it("a wrong answer: picked is red with a cross, the right one green for 1 s", () => {
    tidspress(BANK);
    click(button("Start"));
    const q = question();
    const w = wrong(), r = right();
    click(w);
    expect(w.dataset.state).toBe("wrong");
    expect(r.dataset.state).toBe("correct");
    expect(w.querySelector("svg")).toBeTruthy();
    expect(r.querySelector("svg")).toBeTruthy();
    expect(speak).not.toHaveBeenCalled();
    tick(900);
    expect(question()).toBe(q);
    tick(150);
    expect(question()).not.toBe(q);
  });

  it("a right answer moves on after 0.4 s and scores 10", () => {
    tidspress(BANK);
    click(button("Start"));
    const q = question();
    const r = right();
    click(r);
    expect(r.dataset.state).toBe("correct");
    tick(450);
    expect(question()).not.toBe(q);
    expect(container.textContent).toContain("10");
    expect(container.textContent).toContain("1 svar");
  });

  it("ignores taps while the answer is shown", () => {
    tidspress(BANK);
    click(button("Start"));
    click(wrong());
    click(right());
    expect(container.textContent).toContain("1 svar");
  });

  it("time is up: result, record saved, then «Forrige rekord» only for a real record", () => {
    localStorage.setItem("fransk-game-record-tidspress", JSON.stringify({ score: 10, at: 1 }));
    tidspress(BANK);
    click(button("Start"));
    for (let i = 0; i < 3; i++) { click(right()); tick(450); }
    tick(60000);
    expect(container.textContent).toContain("Tid ute!");
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.textContent).toContain("Forrige rekord: 10 → 30");
    expect(loadRecord("tidspress").score).toBe(30);
  });

  it("the result points are neutral, right is green and wrong is red: never the accent colour (red in light French mode)", () => {
    tidspress(BANK);
    click(button("Start"));
    click(right()); tick(450);
    click(wrong()); tick(1100);
    tick(60000);
    const colorOf = (label) => [...container.querySelectorAll("div")].find(d => d.children.length === 0 && d.textContent === label)?.previousElementSibling?.style.color;
    expect(colorOf("Poeng")).toBe("var(--text)");
    expect(colorOf("Riktige")).toBe("var(--fb-correct)");
    expect(colorOf("Feil")).toBe("var(--fb-wrong)");
  });

  it("the same score is no record and has no old → new line", () => {
    localStorage.setItem("fransk-tidspress-highscore", "20");
    tidspress(BANK);
    click(button("Start"));
    for (let i = 0; i < 2; i++) { click(right()); tick(450); }
    tick(60000);
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(container.textContent).not.toContain("→");
    expect(container.textContent).toContain("Rekord: 20");
  });

  it("the clock turns red for the last 10 seconds", () => {
    tidspress(BANK);
    click(button("Start"));
    const clock = () => container.querySelector('[aria-label$="sekunder igjen"]');
    tick(49000);
    expect(clock().textContent).toBe("11");
    expect(clock().style.color).toBe("var(--text)");
    tick(1000);
    expect(clock().textContent).toBe("10");
    expect(clock().style.color).toBe("var(--fb-wrong)");
  });

  it("5 right in a row score 15 for the fifth", () => {
    tidspress(BANK);
    click(button("Start"));
    for (let i = 0; i < 5; i++) { click(right()); tick(450); }
    expect(container.textContent).toContain("×1,5");
    expect(container.textContent).toContain("5 svar");
    tick(60000);
    expect(loadRecord("tidspress").score).toBe(55);
  });

  it("leaving mid-round asks first", () => {
    tidspress(BANK);
    click(button("Start"));
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
    onBack.mockClear();
    click(right()); tick(450);
    click(button("Tilbake"));
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    expect(onBack).not.toHaveBeenCalled();
  });

  it("the countdown stands still while the exit dialog is open", () => {
    tidspress(BANK);
    click(button("Start"));
    click(right()); tick(450);
    const left = () => container.querySelector('[aria-label$="sekunder igjen"]').textContent;
    tick(4550);
    expect(left()).toBe("55");
    click(button("Tilbake"));
    tick(20000);
    expect(left()).toBe("55");
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    click(button("Fortsett"));
    tick(5000);
    expect(left()).toBe("50");
  });

  it("the round ends after «Fortsett», and no dialog is left open on the result", () => {
    tidspress(BANK);
    click(button("Start"));
    click(right()); tick(450);
    click(button("Tilbake"));
    expect(container.textContent).toContain("Runden blir ikke lagret.");
    tick(60000);
    expect(container.textContent).not.toContain("Tid ute!");
    click(button("Fortsett"));
    tick(60000);
    expect(container.textContent).toContain("Tid ute!");
    expect(container.textContent).not.toContain("Runden blir ikke lagret.");
  });
});

describe("Memory records per board size", () => {
  const playBoard = (pairs, ms = 5000) => {
    memory(BANK.slice(0, pairs));
    tick(ms);
    for (let p = 0; p < pairs; p++) cards().filter(c => c.dataset.pair === String(p)).forEach(click);
    tick(1000);
  };
  const stored = (suffix) => localStorage.getItem(`fransk-game-record-memory${suffix}`);
  const OLD = JSON.stringify({ score: 1, at: 1 });

  it("a smaller board gets its own record and leaves the old one as it was", () => {
    localStorage.setItem("fransk-game-record-memory", OLD);
    playBoard(5);
    expect(stored("")).toBe(OLD);
    expect(JSON.parse(stored("-5")).score).toBeGreaterThan(1);
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.textContent).toContain("Rekorden gjelder brett med 5 par.");
  });

  it("shows the record for the size just played", () => {
    localStorage.setItem("fransk-game-record-memory", JSON.stringify({ score: 100, at: 1 }));
    localStorage.setItem("fransk-game-record-memory-5", OLD);
    playBoard(5);
    expect(container.textContent).toContain("Rekord: 0:01");
    expect(container.textContent).not.toContain("Rekord: 1:40");
  });

  it("8 pairs keeps using the old key", () => {
    localStorage.setItem("fransk-game-record-memory", OLD);
    playBoard(8);
    expect(container.textContent).toContain("Rekord: 0:01");
    expect(container.textContent).toContain("Rekorden gjelder brett med 8 par.");
    expect(stored("-8")).toBeNull();
  });

  it.each(["{{", "null", "7", '{"score":"fort"}', '{"score":-3}'])("treats the broken value %s as no record", (broken) => {
    localStorage.setItem("fransk-game-record-memory", OLD);
    localStorage.setItem("fransk-game-record-memory-5", broken);
    playBoard(5);
    expect(container.textContent).toContain("Ny rekord!");
    expect(JSON.parse(stored("-5")).score).toBeGreaterThan(0);
    expect(stored("")).toBe(OLD);
  });
});
