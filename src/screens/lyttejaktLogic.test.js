import { describe, it, expect } from "vitest";
import { LANGUAGES } from "../languages/index.js";
import {
  listenText, isListenText, lyttejaktPool, lyttejaktOptions, buildQuestion, buildQuestions, canPlayLyttejakt, lyttejaktScore,
  LYTTEJAKT_MIN_WORDS, ROUND_WORDS, TIMED_QUEUE, OPTION_COUNT,
} from "./lyttejaktLogic.js";

const FR = LANGUAGES.fr;
const DE = LANGUAGES["de-CH"];

const FR_BANK = [
  ["le chat", "katten / hannkatten", "sha"], ["la chambre", "rommet", "sjangbr"], ["le champ", "marken", "sjang"], ["le chien", "hunden", "sjeng"],
  ["la maison", "huset", "mesong"], ["le pain", "brødet", "peng"], ["l'eau", "vannet", "o"], ["la table", "bordet", "tabl"],
  ["vert / verte", "grønn", "vær"], ["le verre", "glasset", "vær"], ["merci", "takk", "mærsi"], ["à droite", "til høyre", "a drwat"],
].map(([fr, no, phonetic], i) => ({ id: i + 1, fr, no, phonetic, points: 0 }));

const DE_BANK = [
  ["der Mann", "mannen"], ["die Frau", "kvinnen"], ["das Haus", "huset"], ["der Hund", "hunden"], ["die Katze", "katten"],
  ["das Brot", "brødet"], ["gehen", "å gå"], ["der Tisch", "bordet"], ["die Strasse", "gata"], ["schön", "pen"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));

// A fixed «random» so the tests do not depend on chance.
const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

describe("Lyttejakt: heard text", () => {
  it("keeps the first alternative and drops the article, per language file", () => {
    expect(listenText("le chat", FR)).toBe("chat");
    expect(listenText("l'eau", FR)).toBe("eau");
    expect(listenText("ami / amie", FR)).toBe("ami");
    expect(listenText("der Mann", DE)).toBe("Mann");
    expect(listenText("die  Frau", DE)).toBe("Frau");
    expect(listenText("à droite", FR)).toBe("à droite");
  });

  it("accepts words and short phrases, nothing else", () => {
    for (const ok of ["chat", "à droite", "il y a", "aujourd'hui", "Auf Wiedersehen", "grand-père"]) expect(isListenText(ok), ok).toBe(true);
    for (const bad of ["", "à", "Strasse ß", "Fuß", "un deux trois quatre", "chat (m)", "a, b", "20 ans", "quoi ?"]) expect(isListenText(bad), bad).toBe(false);
  });
});

describe("Lyttejakt: word pool", () => {
  it("uses the bank in French and in German, with the shown spelling", () => {
    const fr = lyttejaktPool(FR_BANK, FR);
    expect(fr.map(w => w.shown)).toContain("chat");
    expect(fr.find(w => w.text === "chat").meaning).toBe("katten");
    const de = lyttejaktPool(DE_BANK, DE);
    expect(de.find(w => w.text === "Mann").shown).toBe("Mann");
    expect(de.find(w => w.text === "gehen").shown).toBe("gehen");
    expect(de.every(w => !w.shown.includes("ß"))).toBe(true);
  });

  it("keeps the bank word's own fields so weak words can be picked first", () => {
    const w = lyttejaktPool([{ id: 5, fr: "le chat", no: "katten", points: 3, nextReview: 99 }], FR)[0];
    expect([w.id, w.points, w.nextReview, w.fr]).toEqual([5, 3, 99, "le chat"]);
  });

  it("drops duplicates, empty words and words without meaning", () => {
    const pool = lyttejaktPool([
      { id: 1, fr: "le chat", no: "katten" }, { id: 2, fr: "Chat", no: "katt" }, { id: 3, fr: "", no: "x" },
      { id: 4, fr: "le chien", no: "" }, { id: 5, fr: "la maison", no: "huset" }, null,
    ], FR);
    expect(pool.map(w => w.text)).toEqual(["chat", "maison"]);
  });

  it("needs 6 usable words", () => {
    expect(LYTTEJAKT_MIN_WORDS).toBe(6);
    expect(canPlayLyttejakt(FR_BANK.slice(0, 5), FR)).toBe(false);
    expect(canPlayLyttejakt(FR_BANK.slice(0, 6), FR)).toBe(true);
    expect(canPlayLyttejakt([], FR)).toBe(false);
  });
});

describe("Lyttejakt: the four buttons", () => {
  const frPool = lyttejaktPool(FR_BANK, FR);
  const dePool = lyttejaktPool(DE_BANK, DE);

  it.each([["fr", frPool], ["de-CH", dePool]])("%s: the right word and 3 other words, all different", (_id, pool) => {
    for (const entry of pool) {
      const options = lyttejaktOptions(entry, pool, seeded(entry.id));
      expect(options).toHaveLength(OPTION_COUNT);
      expect(options.filter(o => o.correct)).toHaveLength(1);
      expect(options.find(o => o.correct).shown).toBe(entry.shown);
      expect(new Set(options.map(o => o.shown.toLowerCase())).size).toBe(OPTION_COUNT);
    }
  });

  it("never offers a word with the same Norwegian meaning", () => {
    const pool = lyttejaktPool([
      { id: 1, fr: "la voiture", no: "bilen" }, { id: 2, fr: "l'auto", no: "bilen" }, { id: 3, fr: "le vélo", no: "sykkelen" },
      { id: 4, fr: "le train", no: "toget" }, { id: 5, fr: "le bus", no: "bussen" }, { id: 6, fr: "l'avion", no: "flyet" },
    ], FR);
    const entry = pool.find(w => w.text === "voiture");
    for (let s = 1; s <= 20; s++) expect(lyttejaktOptions(entry, pool, seeded(s)).map(o => o.shown)).not.toContain("auto");
  });

  it("never offers a word that sounds the same (equal phonetic spelling)", () => {
    const entry = frPool.find(w => w.text === "verre");
    for (let s = 1; s <= 20; s++) expect(lyttejaktOptions(entry, frPool, seeded(s)).map(o => o.shown)).not.toContain("vert");
  });

  it("prefers words that start alike", () => {
    const entry = frPool.find(w => w.text === "chat");
    const shown = lyttejaktOptions(entry, frPool, seeded(3)).map(o => o.shown).sort();
    expect(shown).toEqual(["chambre", "champ", "chat", "chien"]);
  });

  it("gives fewer buttons, never empty ones, when the bank has few alike words", () => {
    const pool = lyttejaktPool([{ id: 1, fr: "le chat", no: "katten" }, { id: 2, fr: "le chien", no: "hunden" }, { id: 3, fr: "le pain", no: "brødet" }], FR);
    const options = lyttejaktOptions(pool[0], pool, seeded(1));
    expect(options).toHaveLength(3);
    expect(options.every(o => o.shown)).toBe(true);
  });

  it("makes no question when there is nothing to choose between", () => {
    const pool = lyttejaktPool([{ id: 1, fr: "le chat", no: "katten" }, { id: 2, fr: "la chatte", no: "katten" }], FR);
    expect(buildQuestion(pool[0], pool)).toBeNull();
  });

  it("German nouns are written with a capital on every button", () => {
    const entry = dePool.find(w => w.text === "Mann");
    const shown = lyttejaktOptions(entry, dePool, seeded(2)).map(o => o.shown);
    expect(shown).toContain("Mann");
    expect(shown.filter(s => /^[a-zäöü]/.test(s)).every(s => ["gehen", "schön"].includes(s))).toBe(true);
  });
});

describe("Lyttejakt: rounds", () => {
  const bigBank = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, fr: `mot${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}x`, no: `ord ${i}`, points: i < 40 ? 0 : 30 }));

  it("10 words: 10 different words, each with 4 buttons", () => {
    const { questions, enough } = buildQuestions(lyttejaktPool(bigBank, FR), "words10", seeded(4));
    expect(enough).toBe(true);
    expect(questions).toHaveLength(ROUND_WORDS);
    expect(new Set(questions.map(q => q.id)).size).toBe(ROUND_WORDS);
    expect(questions.every(q => q.options.length === OPTION_COUNT)).toBe(true);
  });

  it("weak words come first: a bank with 40 weak and 20 strong words gives mostly weak ones", () => {
    const pool = lyttejaktPool(bigBank, FR);
    for (let run = 0; run < 15; run++) {
      const { questions } = buildQuestions(pool, "words10", seeded(run + 1));
      expect(questions.filter(q => q.entry.points === 0).length).toBeGreaterThanOrEqual(8);
    }
  });

  it("a small bank gives a shorter «10 ord» round without repeats", () => {
    const { questions } = buildQuestions(lyttejaktPool(FR_BANK.slice(0, 7), FR), "words10", seeded(5));
    expect(questions).toHaveLength(7);
    expect(new Set(questions.map(q => q.id)).size).toBe(7);
  });

  it("60 seconds: a long queue of different words", () => {
    const { questions } = buildQuestions(lyttejaktPool(bigBank, FR), "seconds60", seeded(6));
    expect(questions).toHaveLength(TIMED_QUEUE);
    expect(new Set(questions.map(q => q.id)).size).toBe(TIMED_QUEUE);
  });

  it("too few words give no round", () => {
    const res = buildQuestions(lyttejaktPool(FR_BANK.slice(0, 5), FR), "words10");
    expect(res.enough).toBe(false);
    expect(res.questions).toEqual([]);
    expect(res.available).toBe(5);
  });

  it("the score is the number of right answers, in both rounds", () => {
    expect(lyttejaktScore(7)).toBe(7);
  });
});
