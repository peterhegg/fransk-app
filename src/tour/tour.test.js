import { describe, it, expect, beforeEach } from "vitest";
import { TOUR_COMMENTARY } from "./commentary.js";
import { buildRound, suggestedLevel, logTourAnswer, loadTourLog, rateFor, wordsInSentence, isLearning, LEVELS, ROUND_SIZE, OKT_ROUND_SIZE, TOUR_LOG_KEY } from "./progress.js";
import { parseGenerated, pickPromptWords, needsGeneration, loadGenerated, TOUR_GEN_KEY } from "./generate.js";
import { SKILL_ROWS, exerciseImage } from "../exercises.jsx";

// Same character guard as vocab-data.test.js: Latin + IPA + general punctuation only.
const ALLOWED = /^[ -ʯ‐-‧‰-⁞€]*$/;

describe("Tour-kommentar content", () => {
  it("has about 40 hand-made, unreviewed items with unique ids", () => {
    expect(TOUR_COMMENTARY.length).toBeGreaterThanOrEqual(40);
    expect(new Set(TOUR_COMMENTARY.map(i => i.id)).size).toBe(TOUR_COMMENTARY.length);
    expect(TOUR_COMMENTARY.every(i => i.reviewed === false)).toBe(true);
  });
  it("every item has text, translation, phonetics, a question and distinct options", () => {
    for (const i of TOUR_COMMENTARY) {
      expect(LEVELS, i.id).toContain(i.level);
      for (const k of ["fr", "no", "p", "q", "correct"]) expect(typeof i[k] === "string" && i[k].trim().length > 0, `${i.id}.${k}`).toBe(true);
      expect(Array.isArray(i.wrong) && i.wrong.length >= 2 && i.wrong.length <= 3, i.id).toBe(true);
      expect(new Set([i.correct, ...i.wrong]).size, i.id).toBe(i.wrong.length + 1);
      for (const s of [i.fr, i.no, i.p, i.q, i.correct, ...i.wrong]) expect(ALLOWED.test(s), `${i.id}: ${s}`).toBe(true);
    }
  });
  it("phonetics follow the house style (lowercase, no c/q/x/h, no 'sh')", () => {
    for (const i of TOUR_COMMENTARY) {
      expect(i.p, i.id).toBe(i.p.toLowerCase());
      expect(/[cqxh]/.test(i.p), `${i.id}: ${i.p}`).toBe(false);
    }
  });
  it("has enough items on every level for a full round", () => {
    for (const l of LEVELS) expect(TOUR_COMMENTARY.filter(i => i.level === l).length).toBeGreaterThanOrEqual(ROUND_SIZE);
  });
  it("is on the Øv page in «Uttale og lytting» with an image", () => {
    const row = SKILL_ROWS.find(r => r.id === "speak");
    expect(row.items.map(e => e.id)).toContain("tour-kommentar");
    expect(exerciseImage("tour-kommentar")).toBeTruthy();
  });
});

describe("Tour-kommentar progress", () => {
  beforeEach(() => localStorage.clear());
  it("builds rounds on one level with the right answer among shuffled options", () => {
    const r = buildRound(TOUR_COMMENTARY, 2, OKT_ROUND_SIZE);
    expect(r).toHaveLength(OKT_ROUND_SIZE);
    for (const i of r) {
      expect(i.level).toBe(2);
      expect(i.options).toContain(i.correct);
      expect(i.options).toHaveLength(i.wrong.length + 1);
    }
  });
  it("prefers items not heard recently", () => {
    const lvl1 = TOUR_COMMENTARY.filter(i => i.level === 1);
    const answers = lvl1.slice(0, 6).map((i, n) => ({ id: i.id, level: 1, ok: true, t: 1000 + n }));
    const ids = buildRound(TOUR_COMMENTARY, 1, 4, answers).map(i => i.id);
    expect(ids.some(id => answers.some(a => a.id === id))).toBe(false);
  });
  it("logs answers and unlocks the next level after 6 of 8 right", () => {
    expect(suggestedLevel([])).toBe(1);
    for (let n = 0; n < 8; n++) logTourAnswer({ id: "t01", level: 1, ok: n < 6 }, n);
    expect(loadTourLog().answers).toHaveLength(8);
    expect(JSON.parse(localStorage.getItem(TOUR_LOG_KEY)).answers[0]).toMatchObject({ id: "t01", level: 1, ok: true, peek: false });
    expect(suggestedLevel(loadTourLog().answers)).toBe(2);
    expect(suggestedLevel(Array.from({ length: 8 }, () => ({ level: 1, ok: true, peek: true })))).toBe(1);
  });
  it("speeds up per level within sane limits", () => {
    expect(rateFor(1, 1)).toBeLessThan(rateFor(2, 1));
    expect(rateFor(2, 1)).toBeLessThan(rateFor(3, 1));
    expect(rateFor(3, 5)).toBeLessThanOrEqual(1.6);
    expect(rateFor(1, 0.1)).toBeGreaterThanOrEqual(0.5);
  });
});

// Word-bank entries shaped like the app's words (static vocab + points).
const W = (fr, points = 0, forms = [], goal = "tdf") => ({ id: `w-${fr}`, fr, no: fr, points, forms, goal });
const BANK = [
  W("échappée", 3, [["l'échappée", "n"], ["les échappées", "np"]]),
  W("attaquer", 5, [["il attaque", "pr"], ["ils attaquent", "pr"]]),
  W("peloton", 20, [["le peloton", "n"]]),
  W("et", 0, [], "core"),
];

describe("Tour-kommentar and the word bank", () => {
  beforeEach(() => localStorage.clear());
  it("finds bank words in a line by base form or listed form, whole words only", () => {
    const hit = (fr) => wordsInSentence(fr, BANK).map(w => w.fr).sort();
    expect(hit("L'échappée compte deux minutes d'avance.")).toEqual(["échappée"]);
    expect(hit("Le Norvégien attaque !")).toEqual(["attaquer"]);
    expect(hit("Le peloton roule vite.")).toEqual(["peloton"]);
    expect(hit("Le maillot jaune contre-attaque, et le Danois ne peut pas suivre !")).toEqual([]); // no partial match, "et" too short
  });
  it("treats words below mastery as being learned", () => {
    expect(isLearning(BANK[0])).toBe(true);
    expect(isLearning(BANK[2])).toBe(false);
  });
  it("puts lines with words being learned first, then other bank words", () => {
    const items = [
      { id: "a", level: 1, fr: "Il fait chaud.", correct: "x", wrong: ["y", "z"] },
      { id: "b", level: 1, fr: "Le peloton roule.", correct: "x", wrong: ["y", "z"] },
      { id: "c", level: 1, fr: "L'échappée roule, il attaque.", correct: "x", wrong: ["y", "z"] },
      { id: "d", level: 1, fr: "Il attaque.", correct: "x", wrong: ["y", "z"] },
    ];
    for (let n = 0; n < 5; n++) {
      const r = buildRound(items, 1, 4, [], BANK);
      expect(r.map(i => i.id)).toEqual(["c", "d", "b", "a"]);
      expect(r[0].bankWords.sort()).toEqual(["w-attaquer", "w-échappée"]);
    }
  });
  it("still avoids lines heard in the last answers, even with bank words", () => {
    const items = [
      { id: "c", level: 1, fr: "Il attaque.", correct: "x", wrong: ["y", "z"] },
      { id: "a", level: 1, fr: "Il fait chaud.", correct: "x", wrong: ["y", "z"] },
    ];
    expect(buildRound(items, 1, 1, [{ id: "c", t: 5 }], BANK)[0].id).toBe("a");
  });
  it("prioritises bank words in the real content", () => {
    const r = buildRound(TOUR_COMMENTARY, 2, 4, [], [W("écart", 2, [["l'écart", "n"]])]);
    expect(r[0].fr).toMatch(/écart/i);
  });
  it("lets AI lines fill at most half a round", () => {
    const ai = Array.from({ length: 6 }, (_, n) => ({ id: `g${n}`, level: 1, fr: "Il attaque.", correct: "x", wrong: ["y", "z"], source: "ai" }));
    const r = buildRound([...ai, ...TOUR_COMMENTARY], 1, 4, [], BANK);
    expect(r.filter(i => i.source === "ai")).toHaveLength(2);
  });
  it("works without a word bank", () => {
    expect(buildRound(TOUR_COMMENTARY, 1, 4, [], []).every(i => Array.isArray(i.bankWords) && i.bankWords.length === 0)).toBe(true);
  });
  it("picks prompt words that are still being learned, Tour de France words first", () => {
    const words = pickPromptWords(BANK, 8).map(w => w.fr);
    expect(words).not.toContain("peloton");
    expect(words.indexOf("et")).toBe(words.length - 1);
  });
  it("parses and cleans the model answer, dropping broken items", () => {
    const text = 'Her: [{"fr":"Le Danois attaque !","no":"Dansken angriper!","p":"Lə danwa atak","q":"Hvem angriper?","correct":"Dansken","wrong":["Nordmannen","Dansken","Belgieren"],"words":["attaquer"]},{"fr":"x"}]';
    const out = parseGenerated(text, 2, 7);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: "g7-0", level: 2, p: "lə danwa atak", wrong: ["Nordmannen", "Belgieren"], source: "ai", reviewed: false });
    expect(parseGenerated("no json", 1)).toEqual([]);
    expect(parseGenerated("[not json]", 1)).toEqual([]);
  });
  it("asks for a new batch only when unheard cached lines run low", () => {
    expect(needsGeneration(1)).toBe(true);
    const cached = parseGenerated(JSON.stringify(Array.from({ length: 4 }, () => ({ fr: "a", no: "b", p: "c", q: "d", correct: "e", wrong: ["f", "g"] }))), 1, 1);
    localStorage.setItem(TOUR_GEN_KEY, JSON.stringify(cached));
    expect(loadGenerated()).toHaveLength(4);
    expect(needsGeneration(1)).toBe(false);
    expect(needsGeneration(1, [{ id: cached[0].id }])).toBe(true);
    expect(needsGeneration(2)).toBe(true);
  });
});
