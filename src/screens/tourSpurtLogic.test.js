import { describe, it, expect } from "vitest";
import {
  STAGE_TASKS, TOUR_MIN_WORDS, PENALTY_SECONDS, taskCounts, promptText, pickStageWords, arrangeTypes, choiceQuestion, buildStage,
  missedEntry, stageTime, isRated, validSplits, ghostPosts, gapToRecord,
} from "./tourSpurtLogic.js";
import { lyttejaktPool } from "./lyttejaktLogic.js";
import { getActiveLang } from "../languages/index.js";

const lang = getActiveLang();
const NAMES = [
  ["le chat", "katten"], ["la chambre", "rommet"], ["le champ", "marken"], ["le chien", "hunden"], ["la maison", "huset"],
  ["le pain", "brødet"], ["l'eau", "vannet"], ["la table", "bordet"], ["le livre", "boken"], ["la rue", "gata"],
  ["le vin", "vinen"], ["le train", "toget"], ["le vélo", "sykkelen"], ["la route", "veien"], ["le maillot", "trøya"],
  ["la montagne", "fjellet"], ["l'arrivée", "målgangen"], ["le peloton", "feltet"], ["la chute", "fallet"], ["le sprint", "spurten"],
  ["la côte", "bakken"], ["le casque", "hjelmen"], ["la roue", "hjulet"], ["le coureur", "rytteren"],
];
const bank = (n = 24, tdf = []) => NAMES.slice(0, n).map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0, goal: tdf.includes(i) ? "tdf" : "core" }));
const TOUR = [
  { id: "stage", min: 1, max: 21, say: (n) => `étape ${n}` },
  { id: "rank", min: 1, max: 180, say: (n) => `à la place numéro ${n}` },
  { id: "km", min: 1, max: 250, say: (n) => `à ${n} kilomètre${n > 1 ? "s" : ""} de l'arrivée` },
];
const stage = (words, tour = TOUR) => buildStage(words, lang, { tourNumbers: tour, ranges: lang.numberRanges });
const kinds = (tasks) => tasks.reduce((n, t) => ({ ...n, [t.type]: (n[t.type] || 0) + 1 }), {});

describe("task counts", () => {
  it("with Tour numbers: 6 listen, 6 choice and 3 numbers", () => {
    expect(taskCounts(24, true)).toEqual({ listen: 6, choice: 6, number: 3 });
    expect(taskCounts(12, true)).toEqual({ listen: 6, choice: 6, number: 3 });
  });
  it("a small bank gives a full stage by asking more numbers", () => {
    expect(taskCounts(8, true)).toEqual({ listen: 4, choice: 4, number: 7 });
    expect(taskCounts(9, true)).toEqual({ listen: 5, choice: 4, number: 6 });
  });
  it("without Tour numbers: word tasks only, at most 15", () => {
    expect(taskCounts(40, false)).toEqual({ listen: 8, choice: 7, number: 0 });
    expect(taskCounts(10, false)).toEqual({ listen: 5, choice: 5, number: 0 });
  });
  it("a stage is 15 tasks", () => {
    expect(STAGE_TASKS).toBe(15);
    for (const size of [8, 10, 12, 20]) {
      const c = taskCounts(size, true);
      expect(c.listen + c.choice + c.number).toBe(15);
    }
  });
});

describe("words", () => {
  it("promptText keeps the article and the first alternative", () => {
    expect(promptText("le chat / les chats")).toBe("le chat");
    expect(promptText("der  Mann")).toBe("der Mann");
    expect(promptText(null)).toBe("");
  });

  it("Tour de France words come first, then the rest of the bank, never a word twice", () => {
    for (let run = 0; run < 30; run++) {
      const pool = lyttejaktPool(bank(24, [3, 7, 12, 14, 18]), lang);
      const picked = pickStageWords(pool, 12);
      expect(picked).toHaveLength(12);
      expect(new Set(picked.map(w => w.key)).size).toBe(12);
      for (const w of pool.filter(x => x.goal === "tdf")) expect(picked.map(p => p.key)).toContain(w.key);
    }
  });

  it("with more Tour words than tasks, all picked words are Tour words", () => {
    const pool = lyttejaktPool(bank(24, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]), lang);
    const picked = pickStageWords(pool, 12);
    expect(picked.every(w => w.goal === "tdf")).toBe(true);
  });

  it("under 12 Tour words the rest is filled from other words without a message", () => {
    const pool = lyttejaktPool(bank(24, [0, 1]), lang);
    const picked = pickStageWords(pool, 12);
    expect(picked.filter(w => w.goal === "tdf")).toHaveLength(2);
    expect(picked).toHaveLength(12);
  });
});

describe("arranging", () => {
  it("never the same kind of task three times in a row", () => {
    for (let run = 0; run < 100; run++) {
      const out = arrangeTypes([...Array(6).fill("listen"), ...Array(6).fill("choice"), ...Array(3).fill("number")]);
      expect(out).toHaveLength(15);
      out.forEach((t, i) => { if (i > 1) expect(t === out[i - 1] && t === out[i - 2]).toBe(false); });
    }
  });
});

describe("choice question", () => {
  const pool = lyttejaktPool(bank(), lang);

  it("the foreign word with the article, the right meaning and three other meanings", () => {
    const entry = pool.find(w => w.key === "chat");
    const q = choiceQuestion(entry, pool);
    expect(q.prompt).toBe("le chat");
    expect(q.options).toHaveLength(4);
    expect(q.options.filter(o => o.correct)).toHaveLength(1);
    expect(q.options.find(o => o.correct).text).toBe("katten");
    expect(new Set(q.options.map(o => o.text.toLowerCase())).size).toBe(4);
  });

  it("never two equal meanings, also when the bank has synonyms", () => {
    const words = [...bank(10), { id: 99, fr: "le matou", no: "katten", points: 0 }];
    const p = lyttejaktPool(words, lang);
    for (let run = 0; run < 30; run++) {
      const q = choiceQuestion(p.find(w => w.key === "chat"), p);
      expect(new Set(q.options.map(o => o.text.toLowerCase())).size).toBe(q.options.length);
    }
  });

  it("no question when there is nothing to choose between", () => {
    const one = lyttejaktPool(bank(1), lang);
    expect(choiceQuestion(one[0], one)).toBeNull();
  });
});

describe("the stage", () => {
  it("15 tasks: 6 listen, 6 choice, 3 numbers, no word twice", () => {
    for (let run = 0; run < 30; run++) {
      const s = stage(bank());
      expect(s.enough).toBe(true);
      expect(s.tasks).toHaveLength(15);
      expect(kinds(s.tasks)).toEqual({ listen: 6, choice: 6, number: 3 });
      const words = s.tasks.filter(t => t.type !== "number").map(t => t.q.entry.key);
      expect(new Set(words).size).toBe(12);
      expect(new Set(s.tasks.map(t => t.id)).size).toBe(15);
    }
  });

  it("the Tour words of the bank are all in the stage", () => {
    const tdf = [2, 5, 9, 13, 20];
    const s = stage(bank(24, tdf));
    const inStage = s.tasks.filter(t => t.type !== "number").map(t => t.q.entry.id);
    for (const i of tdf) expect(inStage).toContain(i + 1);
  });

  it("listen tasks are Lyttejakt questions and number tasks are Hør tallet questions", () => {
    const s = stage(bank());
    for (const t of s.tasks.filter(x => x.type === "listen")) {
      expect(t.q.options).toHaveLength(4);
      expect(t.q.options.map(o => o.shown)).toContain(t.q.shown);
    }
    for (const t of s.tasks.filter(x => x.type === "number")) {
      expect(t.q.text).toContain(String(t.q.value));
      expect(TOUR.some(x => x.say(t.q.value) === t.q.text)).toBe(true);
    }
    expect(s.digits).toBe(3);
  });

  it("without Tour numbers: no number task, more word tasks", () => {
    const s = stage(bank(24), null);
    expect(s.tasks).toHaveLength(15);
    expect(kinds(s.tasks).number).toBeUndefined();
    expect(new Set(s.tasks.map(t => t.q.entry.key)).size).toBe(15);
    expect(s.digits).toBe(0);
  });

  it("a small bank without Tour numbers gives a shorter stage, not a broken one", () => {
    const s = stage(bank(9), []);
    expect(s.enough).toBe(true);
    expect(s.tasks).toHaveLength(9);
    expect(isRated("stage", s.tasks.length)).toBe(false);
  });

  it("8 words is enough, 7 is not", () => {
    expect(TOUR_MIN_WORDS).toBe(8);
    const small = stage(bank(8));
    expect(small.enough).toBe(true);
    expect(small.tasks).toHaveLength(15);
    expect(kinds(small.tasks)).toEqual({ listen: 4, choice: 4, number: 7 });
    const tiny = stage(bank(7));
    expect(tiny.enough).toBe(false);
    expect(tiny.available).toBe(7);
    expect(tiny.tasks).toEqual([]);
    expect(stage([]).available).toBe(0);
  });

  it("words that cannot be listened to (long sentences) do not count", () => {
    const words = [...bank(7), { id: 50, fr: "je ne sais pas où il est allé hier soir", no: "jeg vet ikke", points: 0 }];
    expect(stage(words).enough).toBe(false);
  });
});

describe("mistakes", () => {
  const s = stage(bank());
  it("a missed word can be heard and has its meaning", () => {
    const listen = s.tasks.find(t => t.type === "listen");
    expect(missedEntry(listen)).toMatchObject({ kind: "word", text: listen.q.text, shown: listen.q.shown, meaning: listen.q.meaning });
    const choice = s.tasks.find(t => t.type === "choice");
    expect(missedEntry(choice)).toMatchObject({ kind: "word", text: choice.q.prompt, meaning: choice.q.meaning });
  });
  it("a missed number can be heard, shows the number and Norwegian help", () => {
    const number = s.tasks.find(t => t.type === "number");
    expect(missedEntry(number)).toMatchObject({ kind: "number", value: number.q.value, text: number.q.text });
  });
});

describe("time and the ghost", () => {
  it("the stage time is the clock plus 5 seconds per mistake", () => {
    expect(PENALTY_SECONDS).toBe(5);
    expect(stageTime(100, 0)).toBe(100);
    expect(stageTime(100, 3)).toBe(115);
    expect(stageTime(-4, 0)).toBe(0);
  });

  it("only a full stage on the clock is rated", () => {
    expect(isRated("stage", 15)).toBe(true);
    expect(isRated("stage", 9)).toBe(false);
    expect(isRated("easy", 15)).toBe(false);
  });

  it("validSplits: one finite, non-decreasing time per task", () => {
    const good = Array.from({ length: 15 }, (_, i) => 10 + i * 8);
    expect(validSplits(good)).toBe(true);
    expect(validSplits(good.slice(1))).toBe(false);
    expect(validSplits([...good.slice(0, 5), 3, ...good.slice(6)])).toBe(false);
    expect(validSplits(good.map((t, i) => (i === 4 ? "x" : t)))).toBe(false);
    expect(validSplits(null)).toBe(false);
    expect(validSplits(undefined)).toBe(false);
  });

  it("the ghost has passed the posts whose times are over", () => {
    const splits = Array.from({ length: 15 }, (_, i) => 10 * (i + 1));
    expect(ghostPosts(splits, 0)).toBe(0);
    expect(ghostPosts(splits, 9)).toBe(0);
    expect(ghostPosts(splits, 10)).toBe(1);
    expect(ghostPosts(splits, 95)).toBe(9);
    expect(ghostPosts(splits, 9999)).toBe(15);
    expect(ghostPosts(null, 50)).toBe(0);
  });

  it("the gap to the record", () => {
    expect(gapToRecord(100, 130)).toBe(30);
    expect(gapToRecord(150, 130)).toBe(-20);
    expect(gapToRecord(100, null)).toBeNull();
  });
});
