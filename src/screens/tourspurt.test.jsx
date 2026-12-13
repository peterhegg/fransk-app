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

const { default: TourSpurtScreen } = await import("./TourSpurtScreen.jsx");
const { loadRecord } = await import("../components/frame/gameRecord.js");
const { loadActivityLog } = await import("../utils.jsx");

const NAMES = [
  ["le chat", "katten"], ["la chambre", "rommet"], ["le champ", "marken"], ["le chien", "hunden"], ["la maison", "huset"],
  ["le pain", "brødet"], ["l'eau", "vannet"], ["la table", "bordet"], ["le livre", "boken"], ["la rue", "gata"],
  ["le vin", "vinen"], ["le train", "toget"], ["le vélo", "sykkelen"], ["la route", "veien"], ["le maillot", "trøya"],
  ["la montagne", "fjellet"], ["l'arrivée", "målgangen"], ["le peloton", "feltet"], ["la chute", "fallet"], ["le sprint", "spurten"],
];
const makeBank = (n = 20, tdf = []) => NAMES.slice(0, n).map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0, goal: tdf.includes(i) ? "tdf" : "core" }));
const BANK = makeBank();
const TOUR = [
  { id: "stage", min: 1, max: 21, say: (n) => `étape ${n}` },
  { id: "rank", min: 1, max: 180, say: (n) => `à la place numéro ${n}` },
  { id: "km", min: 1, max: 250, say: (n) => `à ${n} kilomètre${n > 1 ? "s" : ""} de l'arrivée` },
];
const SPLITS = Array.from({ length: 15 }, (_, i) => (i + 1) * 2);   // a very fast ghost: one post every 2 seconds
const GAME = "tourspurt";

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
  <TourSpurtScreen words={BANK} tourNumbers={TOUR} onBack={onBack} speak={speak} speaking={speaking} onNav={onNav} onGameComplete={onGameComplete} {...props} />
);
const render = (el) => act(() => root.render(el));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (el) => act(() => el.click());
const key = (k) => container.querySelector(`[data-key="${k}"]`);
const heard = () => speak.mock.calls.at(-1)?.[0];
const rightOpt = () => container.querySelector('.lj-opt[data-correct="true"]');
const wrongOpt = () => container.querySelector('.lj-opt[data-correct="false"]');
const clock = () => container.querySelector("[data-clock]")?.textContent;
const seconds = (text) => { const [m, s] = text.split(":").map(Number); return m * 60 + s; };
const taskType = () => (container.querySelector(".ht-keys") || container.querySelector(".ht-answer") ? "number"
  : container.querySelector(".lj-play") ? "listen" : container.querySelector(".ts-prompt") ? "choice" : null);
const start = ({ mode = "stage", props } = {}) => {
  render(screen(props));
  if (mode === "easy") click(button("Rolig etappe"));
  click(button("Start"));
};

// Answers the task on screen, right or wrong, and waits for the next one (or «Neste» in the easy stage).
function answerTask(ok, mode = "stage") {
  const type = taskType();
  if (type === "choice") click(ok ? rightOpt() : wrongOpt());
  else if (type === "listen") { tick(1000); click(ok ? rightOpt() : wrongOpt()); }
  else {
    tick(1000);
    const value = Number(heard().match(/\d+/)[0]);
    for (const d of String(ok ? value : (value === 1 ? 2 : 1))) click(key(d));
    click(key("ok"));
  }
  if (mode === "easy") { if (ok) tick(900); else click(button("Neste") || button("Se resultat")); }
  else tick(ok ? 500 : 1500);
  return type;
}
function playStage({ wrongAt = () => false, mode = "stage", count = 15 } = {}) {
  const types = [];
  for (let i = 0; i < count; i++) types.push(answerTask(!wrongAt(i), mode));
  return types;
}

describe("Tour-spurt: start", () => {
  it("shows the title, one sentence, both stages and no record", () => {
    render(screen());
    expect(container.textContent).toContain("Tour-spurt");
    expect(container.textContent).toContain("Svar riktig for å komme fram til mål.");
    expect(button("Etappe")).toBeTruthy();
    expect(button("Rolig etappe")).toBeTruthy();
    expect(container.textContent).toContain("På tid, +5 s per feil");
    expect(container.textContent).toContain("Uten klokke");
    expect(container.textContent).toContain("Ingen rekord ennå.");
    expect(speak).not.toHaveBeenCalled();
  });

  it("shows the title once, in the top bar, not again in the body", () => {
    render(screen());
    const titles = [...container.querySelectorAll("h1, h2, h3")].filter(h => h.textContent.includes("Tour-spurt"));
    expect(titles).toHaveLength(1);
    expect(titles[0].tagName).toBe("H1");
  });

  it("shows the best stage time as m:ss", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 125, at: 1 }));
    render(screen());
    expect(container.textContent).toContain("Rekord: 2:05");
    click(button("Rolig etappe"));
    expect(container.textContent).toContain("Rekord: 2:05");
  });

  it("under 8 words shows the shared message, no stage and no clock", () => {
    render(screen({ words: BANK.slice(0, 7) }));
    expect(container.textContent).toContain("Du trenger minst 8 ord for å spille. Nå har du 7.");
    expect(button("Start")).toBeUndefined();
    expect(container.querySelector("[role=progressbar]")).toBeNull();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalled();
  });

  it("an empty bank says so", () => {
    render(screen({ words: [] }));
    expect(container.textContent).toContain("Du har ingen ord her ennå.");
    expect(button("Start")).toBeUndefined();
  });

  it("8 words start a full stage, and no message about Tour words is shown", () => {
    start({ props: { words: BANK.slice(0, 8) } });
    expect(container.textContent).not.toContain("Du trenger");
    expect(taskType()).not.toBeNull();
    expect(container.textContent).toContain("0:00");
  });
});

describe("Tour-spurt: the stage", () => {
  it("15 tasks, mixed: 6 listen, 6 choice, 3 numbers, then the result", () => {
    start();
    const types = playStage();
    expect(types.filter(t => t === "listen")).toHaveLength(6);
    expect(types.filter(t => t === "choice")).toHaveLength(6);
    expect(types.filter(t => t === "number")).toHaveLength(3);
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    expect(onGameComplete).toHaveBeenCalledTimes(1);
  });

  it("every task uses the same sentence for its kind", () => {
    start();
    const seen = new Set();
    for (let i = 0; i < 15; i++) {
      const type = taskType();
      const text = container.textContent;
      if (type === "listen") expect(text).toContain("Hør ordet og trykk riktig skrivemåte.");
      if (type === "number") expect(text).toContain("Hør tallet og tast det inn.");
      if (type === "choice") expect(text).toContain("Oversett til norsk.");
      seen.add(type);
      answerTask(true);
    }
    expect(seen.size).toBe(3);
  });

  it("without Tour numbers there is no number task", () => {
    start({ props: { tourNumbers: [] } });
    const types = playStage();
    expect(types).not.toContain("number");
    expect(types).toHaveLength(15);
  });

  it("a Tour word of the bank always comes in the stage", () => {
    const tdfBank = makeBank(20, [4, 8, 15]);
    start({ props: { words: tdfBank } });
    const shownWords = [];
    for (let i = 0; i < 15; i++) {
      const type = taskType();
      if (type === "choice") shownWords.push(container.querySelector(".ts-prompt-word").textContent);
      if (type === "listen") shownWords.push(heard());
      answerTask(true);
    }
    const bare = (t) => t.replace(/^(le|la|l') ?/, "");
    for (const i of [4, 8, 15]) expect(shownWords.map(bare)).toContain(bare(NAMES[i][0]));
  });

  it("no word comes twice in one stage", () => {
    start();
    const seen = [];
    for (let i = 0; i < 15; i++) {
      const type = taskType();
      if (type === "choice") seen.push(container.querySelector(".ts-prompt-word").textContent.replace(/^(le|la|l') ?/, ""));
      if (type === "listen") seen.push(heard());
      answerTask(true);
    }
    expect(new Set(seen).size).toBe(seen.length);
  });

  it("the rider moves one post for every answered task and the thin line follows", () => {
    start();
    const posts = () => Number(container.querySelector(".ts-rider").dataset.posts);
    const bar = () => Number(container.querySelector("[role=progressbar]").getAttribute("aria-valuenow"));
    expect(posts()).toBe(0);
    expect(bar()).toBe(0);
    answerTask(true);
    expect(posts()).toBe(1);
    expect(bar()).toBe(1);
    answerTask(false);
    expect(posts()).toBe(2);
    expect(container.querySelector(".ts-strip").getAttribute("aria-label")).toContain("2 av 15");
  });

  it("the route strip has words for the rider, not only colours", () => {
    start();
    expect(container.querySelector('[data-lane="you"] .ts-lane-name').textContent).toBe("Du");
    expect(container.querySelector(".ts-rider svg").getAttribute("aria-label")).toBe("Du");
    expect(container.querySelector(".ts-rider svg").getAttribute("data-bare")).toBe("true");
  });
});

describe("Tour-spurt: the bottom menu", () => {
  it("steps aside during a stage (the strip and the keypad need the room) and is back on the start and result screens", () => {
    render(screen());
    expect(button("Banken")).toBeTruthy();
    click(button("Start"));
    expect(button("Banken")).toBeUndefined();
    expect(button("Hjem")).toBeUndefined();
    for (let i = 0; i < 15; i++) answerTask(true);
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    expect(button("Banken")).toBeTruthy();
  });

  it("is back when the stage is left with «Tilbake»", () => {
    render(screen());
    click(button("Start"));
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalled();
  });
});

describe("Tour-spurt: the choice task", () => {
  const startOnChoice = () => {
    start();
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) answerTask(true);
    expect(taskType()).toBe("choice");
  };

  it("reads the word when it appears, shows it with its article and four Norwegian meanings", () => {
    startOnChoice();
    const word = container.querySelector(".ts-prompt-word");
    expect(heard()).toBe(word.textContent);
    expect(speak.mock.calls.at(-1)[1]).toBe(1);
    expect(word.querySelector("[lang]").getAttribute("lang")).toBe("fr");
    const options = [...container.querySelectorAll(".lj-opt")];
    expect(options).toHaveLength(4);
    options.forEach(o => expect(o.getAttribute("lang")).toBe("nb"));
    expect(new Set(options.map(o => o.textContent)).size).toBe(4);
  });

  it("the word can be heard again by tapping it", () => {
    startOnChoice();
    const text = heard();
    speak.mockClear();
    click(container.querySelector(".ts-prompt-word"));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe(text);
  });

  it("is not locked: the first tap answers", () => {
    startOnChoice();
    click(rightOpt());
    expect(container.querySelector('.lj-opt[data-state="correct"]')).toBeTruthy();
  });

  it("right: green with a check, the others dimmed, on after 0.5 s", () => {
    startOnChoice();
    const prompt = container.querySelector(".ts-prompt-word").textContent;
    click(rightOpt());
    const ok = container.querySelector('.lj-opt[data-state="correct"]');
    expect(ok.querySelector("svg")).toBeTruthy();
    expect(container.querySelectorAll('.lj-opt[data-state="dim"]')).toHaveLength(3);
    tick(450);
    expect(container.querySelector(".ts-prompt-word")?.textContent).toBe(prompt);
    tick(100);
    expect(container.querySelector(".ts-prompt-word")?.textContent).not.toBe(prompt);
  });

  it("wrong: red with a cross, the right one green, no «Neste» on the clock, on after 1.5 s", () => {
    startOnChoice();
    const prompt = container.querySelector(".ts-prompt-word").textContent;
    click(wrongOpt());
    expect(container.querySelector('.lj-opt[data-state="wrong"] svg')).toBeTruthy();
    expect(container.querySelector('.lj-opt[data-state="correct"] svg')).toBeTruthy();
    expect(button("Neste")).toBeUndefined();
    expect(container.querySelectorAll("button.lj-opt")).toHaveLength(0);
    tick(1450);
    expect(container.querySelector(".ts-prompt-word")?.textContent).toBe(prompt);
    tick(100);
    expect(container.querySelector(".ts-prompt-word")?.textContent).not.toBe(prompt);
  });
});

describe("Tour-spurt: the clock, the penalty and the ghost", () => {
  it("the clock runs from 0:00", () => {
    start();
    expect(clock()).toBe("0:00");
    tick(4000);
    expect(clock()).toBe("0:04");
    expect(container.querySelector("[data-clock]").getAttribute("aria-label")).toBe("Tid 0:04");
  });

  it("a wrong answer is +5 s on the clock, shown for a moment", () => {
    start();
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) answerTask(true);
    const before = seconds(clock());
    click(wrongOpt());
    expect(seconds(clock())).toBe(before + 5);
    expect(container.querySelector("[data-penalty]").textContent).toBe("+5 s");
    tick(1600);
    expect(container.querySelector("[data-penalty]")).toBeNull();
  });

  it("a right answer costs nothing", () => {
    start();
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) answerTask(true);
    const before = seconds(clock());
    click(rightOpt());
    expect(seconds(clock())).toBe(before);
    expect(container.querySelector("[data-penalty]")).toBeNull();
  });

  it("the clock stops with the last answer", () => {
    start();
    playStage({ count: 14 });
    for (let i = 0; i < 1; i++) {
      const type = taskType();
      if (type === "choice") click(rightOpt());
      else { tick(1000); if (type === "listen") click(rightOpt()); else { const v = heard().match(/\d+/)[0]; for (const d of v) click(key(d)); click(key("ok")); } }
    }
    const at = clock();
    tick(300);
    expect(clock()).toBe(at);
    tick(600);
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    expect(container.textContent).toContain(at);
  });

  it("without a record there is no ghost", () => {
    start();
    expect(container.querySelector('[data-lane="ghost"]')).toBeNull();
  });

  it("the ghost of the record run stands where that run was at the same time", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 30, at: 1, splits: SPLITS }));
    start();
    const ghost = () => Number(container.querySelector('[data-lane="ghost"] .ts-ghost').dataset.posts);
    expect(container.querySelector('[data-lane="ghost"] .ts-lane-name').textContent).toBe("Rekord");
    expect(ghost()).toBe(0);
    tick(6000);
    expect(ghost()).toBe(3);
    tick(10000);
    expect(ghost()).toBe(8);
    tick(30000);
    expect(ghost()).toBe(15);
    expect(container.querySelector(".ts-strip").getAttribute("aria-label")).toContain("Rekorden var på post 15");
  });

  it("a penalty also moves the ghost on (the same clock)", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 30, at: 1, splits: SPLITS }));
    start();
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) { answerTask(true); }
    const before = Number(container.querySelector(".ts-ghost").dataset.posts);
    click(wrongOpt());
    expect(Number(container.querySelector(".ts-ghost").dataset.posts)).toBeGreaterThanOrEqual(before + 2);
  });

  it("a broken ghost list is ignored", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 30, at: 1, splits: [5, 3, 2] }));
    start();
    expect(container.querySelector('[data-lane="ghost"]')).toBeNull();
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 30, at: 1 }));
    act(() => root.unmount());
    root = createRoot(container);
    start();
    expect(container.querySelector('[data-lane="ghost"]')).toBeNull();
  });
});

describe("Tour-spurt: the result and the record", () => {
  it("a clean stage: result with the time, new record, and the passing times saved with the record", () => {
    start();
    playStage();
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.textContent).toContain("Ingen feil. Flott!");
    const record = loadRecord(GAME, "stage");
    expect(record.score).toBeGreaterThan(0);
    expect(record.splits).toHaveLength(15);
    expect(record.splits.every((t, i) => i === 0 || t >= record.splits[i - 1])).toBe(true);
    expect(record.splits.at(-1)).toBe(record.score);
    expect(container.textContent).toContain(`${Math.floor(record.score / 60)}:${String(record.score % 60).padStart(2, "0")}`);
    click(button("Hjem"));
    expect(onNav).toHaveBeenCalledWith("home");
  });

  it("the result numbers are neutral, right or wrong: never the accent colour (red in light French mode)", () => {
    start();
    playStage({ wrongAt: i => i === 2 });
    const colorOf = (label) => [...container.querySelectorAll("div")].find(d => d.children.length === 0 && d.textContent === label)?.previousElementSibling?.style.color;
    expect(colorOf("Tid")).toBe("var(--text)");
    expect(colorOf("Riktige")).toBe("var(--fb-correct)");
    expect(colorOf("Feil")).toBe("var(--fb-wrong)");
  });

  it("the time includes 5 seconds for every mistake, and the result says so", () => {
    start();
    playStage({ wrongAt: i => i === 2 || i === 9 });
    const record = loadRecord(GAME, "stage");
    expect(record.splits.at(-1)).toBe(record.score);
    expect(container.textContent).toContain("2 feil gir +10 s");
    expect(record.score).toBeGreaterThanOrEqual(10);
  });

  it("lists the words and numbers that went wrong, each can be heard", () => {
    start();
    playStage({ wrongAt: i => i < 4 });
    expect(container.textContent).toContain("Ord og tall du bommet på");
    const rows = [...container.querySelectorAll("[data-list=missed] li")];
    expect(rows).toHaveLength(4);
    for (const row of rows) expect(row.querySelector("button.ex-speak")).toBeTruthy();
    speak.mockClear();
    click(rows[0].querySelector("button"));
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("a number that went wrong shows the number, the phrase and the help in Norwegian", () => {
    start();
    playStage({ wrongAt: i => true });
    const numberRows = [...container.querySelectorAll("[data-list=missed] li")].filter(li => li.querySelector(".ht-miss-n"));
    expect(numberRows).toHaveLength(3);
    for (const row of numberRows) {
      const n = row.querySelector(".ht-miss-n").textContent;
      expect(row.querySelector("button").textContent).toContain(n);
      expect(row.querySelector("[lang=nb]").textContent).toMatch(/etappe|plass|km igjen/);
    }
  });

  it("the buttons of the result come before the list", () => {
    start();
    playStage({ wrongAt: i => i === 0 });
    const actions = container.querySelector(".sn-actions");
    const list = container.querySelector("[data-list=missed]");
    expect(actions.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a slower stage is not a record: the old time and the old ghost stay", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 3, at: 1, splits: SPLITS }));
    start();
    playStage();
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(container.textContent).toContain("Rekord: 0:03");
    expect(loadRecord(GAME, "stage").score).toBe(3);
    expect(loadRecord(GAME, "stage").splits).toEqual(SPLITS);
  });

  it("a faster stage is a record: new time, new passing times, and it says what the old record was", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 5000, at: 1, splits: SPLITS.map(t => t * 100) }));
    start();
    playStage();
    expect(container.textContent).toContain("Ny rekord!");
    expect(container.textContent).toContain("Forrige rekord: 83:20");
    const record = loadRecord(GAME, "stage");
    expect(record.score).toBeLessThan(5000);
    expect(record.splits).toHaveLength(15);
    expect(record.splits.at(-1)).toBe(record.score);
  });

  it("«Spill igjen» starts a fresh stage, now with the new ghost", () => {
    start();
    playStage();
    click(button("Spill igjen"));
    expect(container.textContent).toContain("0:00");
    expect(container.querySelector('[data-lane="ghost"]')).toBeTruthy();
    expect(Number(container.querySelector(".ts-rider").dataset.posts)).toBe(0);
  });

  it("logs the session and one daily answer per right task", () => {
    start();
    playStage({ wrongAt: i => i === 0 || i === 1 });
    const today = loadActivityLog().at(-1);
    expect(today.games).toBe(15);
    expect(today.vocab).toBe(13);
  });

  it("changes no word points", () => {
    const stored = JSON.stringify(BANK);
    localStorage.setItem("fransk-words", stored);
    start();
    playStage();
    expect(localStorage.getItem("fransk-words")).toBe(stored);
    expect(BANK.every(w => w.points === 0)).toBe(true);
  });

  it("a short stage (small bank, no Tour numbers) has no record and no ghost", () => {
    start({ props: { words: BANK.slice(0, 10), tourNumbers: [] } });
    expect(container.querySelectorAll(".ts-post")).toHaveLength(11);
    playStage({ count: 10 });
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    expect(container.textContent).not.toContain("Ny rekord!");
    expect(loadRecord(GAME, "stage")).toBeNull();
  });
});

describe("Tour-spurt: the easy stage", () => {
  it("has no clock, no ghost and no penalty, and shows «n/15»", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 30, at: 1, splits: SPLITS }));
    start({ mode: "easy" });
    expect(clock()).toBeUndefined();
    expect(container.querySelector('[data-lane="ghost"]')).toBeNull();
    expect(container.textContent).toContain("1/15");
    tick(60000);
    expect(container.textContent).toContain("1/15");
  });

  it("a wrong answer waits for «Neste» and shows the right answer, without penalty", () => {
    start({ mode: "easy" });
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) answerTask(true, "easy");
    const prompt = container.querySelector(".ts-prompt-word").textContent;
    click(wrongOpt());
    expect(container.querySelector('.lj-opt[data-state="correct"] svg')).toBeTruthy();
    tick(10000);
    expect(container.querySelector(".ts-prompt-word").textContent).toBe(prompt);
    expect(container.querySelector("[data-penalty]")).toBeNull();
    click(button("Neste"));
    expect(container.querySelector(".ts-prompt-word")?.textContent).not.toBe(prompt);
  });

  it("the result has no time and no record, and the record of the stage is not touched", () => {
    localStorage.setItem(`fransk-game-record-${GAME}-stage`, JSON.stringify({ score: 30, at: 1, splits: SPLITS }));
    start({ mode: "easy" });
    playStage({ mode: "easy", wrongAt: i => i === 3 });
    expect(container.textContent).toContain("Mål! Etappen er ferdig");
    expect(container.querySelector("[data-record]")).toBeNull();
    expect(container.textContent).not.toContain("Tid");
    expect(container.textContent).not.toContain("gir +");
    expect(loadRecord(GAME, "stage")).toEqual({ score: 30, at: 1, splits: SPLITS });
    expect(loadRecord(GAME, "easy")).toBeNull();
    expect(container.querySelectorAll("[data-list=missed] li")).toHaveLength(1);
  });

  it("still logs the session and the right answers", () => {
    start({ mode: "easy" });
    playStage({ mode: "easy", wrongAt: i => i === 0 });
    const today = loadActivityLog().at(-1);
    expect(today.games).toBe(15);
    expect(today.vocab).toBe(14);
  });
});

describe("Tour-spurt: leaving", () => {
  it("leaves at once before the first answer, asks after it", () => {
    start();
    click(button("Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("asks «Vil du avslutte spillet?» once a task is answered, and saves nothing", () => {
    start();
    answerTask(true);
    click(button("Tilbake"));
    expect(container.textContent).toContain("Vil du avslutte spillet?");
    expect(onBack).not.toHaveBeenCalled();
    click(button("Avslutt"));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(loadRecord(GAME, "stage")).toBeNull();
    expect(onGameComplete).not.toHaveBeenCalled();
  });

  it("the clock stands still while the exit dialog is open", () => {
    start();
    answerTask(true);
    click(button("Tilbake"));
    const before = clock();
    tick(20000);
    expect(clock()).toBe(before);
    click(button("Fortsett"));
    tick(3000);
    expect(seconds(clock())).toBe(seconds(before) + 3);
  });
});

describe("Tour-spurt: a listen button never stops the sound", () => {
  // The app's speak() is an on/off switch: the same text while it plays stops it. This fake does the same.
  const toggleSpeak = () => vi.fn((text) => { tts.playing = tts.playing === text ? null : text; });

  it("the word of a choice task, tapped while it plays, starts again instead of stopping", () => {
    speak = toggleSpeak();
    start();
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) answerTask(true);
    const text = heard();
    expect(tts.playing).toBe(text);
    click(container.querySelector(".ts-prompt-word"));
    expect(tts.playing).toBe(text);
    expect(tts.stop).toHaveBeenCalled();
  });

  it("the play and slow buttons of a listen task restart too", () => {
    speak = toggleSpeak();
    start();
    for (let i = 0; i < 15 && taskType() !== "listen"; i++) answerTask(true);
    const text = heard();
    click(container.querySelector(".lj-play"));
    expect(tts.playing).toBe(text);
    click(button("Sakte"));
    expect(tts.playing).toBe(text);
    expect(speak).toHaveBeenLastCalledWith(text, 0.5);
  });

  it("the words on the result screen restart too", () => {
    speak = toggleSpeak();
    start();
    playStage({ wrongAt: i => i === 0 });
    const word = container.querySelector("[data-list=missed] li button");
    tts.playing = null;
    click(word);
    const playing = tts.playing;
    expect(playing).not.toBeNull();
    click(word);
    expect(tts.playing).toBe(playing);
  });
});

describe("Tour-spurt: the effect switch", () => {
  it("the rider and the ghost stand still when animation is off", () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: false }));
    start();
    expect(container.querySelector(".ts-strip").dataset.animate).toBe("false");
    for (let i = 0; i < 15 && taskType() !== "choice"; i++) answerTask(true);
    click(wrongOpt());
    expect(container.querySelector("[class*=fb-anim]")).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: true }));
    start();
    expect(container.querySelector(".ts-strip").dataset.animate).toBe("true");
  });
});

describe("Tour-spurt: the exit dialog holds the auto-advance", () => {
  const prompt = () => container.querySelector(".ts-prompt-word")?.textContent;
  const startOnChoice = () => {
    start();
    answerTask(true);                                  // «Tilbake» asks only after an answer
    for (let i = 1; i < 15 && taskType() !== "choice"; i++) answerTask(true);
    expect(taskType()).toBe("choice");
  };

  it("nothing moves or is read behind the dialog, and «Fortsett» waits only the time left", () => {
    startOnChoice();
    const shownWord = prompt();
    click(rightOpt());
    tick(200);
    click(button("Tilbake"));
    speak.mockClear();
    tick(20000);
    expect(prompt()).toBe(shownWord);
    expect(speak).not.toHaveBeenCalled();
    click(button("Fortsett"));
    tick(250);
    expect(prompt()).toBe(shownWord);
    tick(100);
    expect(prompt()).not.toBe(shownWord);
  });

  it("the last answer does not finish the stage behind the dialog, nor after «Avslutt»", () => {
    onBack = vi.fn(() => root.render(null));
    start();
    playStage({ count: 14 });
    const type = taskType();
    if (type !== "choice") tick(1000);
    if (type === "number") {
      for (const d of heard().match(/\d+/)[0]) click(key(d));
      click(key("ok"));
    } else click(rightOpt());
    click(button("Tilbake"));
    tick(20000);
    expect(container.textContent).not.toContain("Mål! Etappen er ferdig");
    expect(onGameComplete).not.toHaveBeenCalled();
    click(button("Avslutt"));
    tick(20000);
    expect(onGameComplete).not.toHaveBeenCalled();
    expect(loadRecord(GAME, "stage")).toBeNull();
  });
});
