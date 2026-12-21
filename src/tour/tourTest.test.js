import { describe, it, expect, beforeEach } from "vitest";
import { TOUR_TEST_SETS } from "./testSets.js";
import { TOUR_COMMENTARY } from "./commentary.js";
import { loadTourTests, saveTourTest, lastTest, daysUntilTest, testDue, nextSetIndex, testedIds, buildTest, testSentence, TOUR_TEST_KEY, TEST_SIZE, TEST_INTERVAL_DAYS, TEST_AI_MAX } from "./tourTest.js";
import { loadHeard, markHeard, knownByEar, wordId, loadTourNumbers, logTourNumber, HEARD_KEY, TOUR_NUMBERS_KEY, HEARD_ENOUGH } from "./heard.js";
import { SKILL_ROWS, exerciseImage } from "../exercises.jsx";
import { LANGUAGES } from "../languages/index.js";

// Same character guard as tour.test.js: Latin + IPA + general punctuation only.
const ALLOWED = /^[ -ʯ‐-‧‰-⁞€]*$/;
const DAY = 86400000;
const ALL = TOUR_TEST_SETS.flat();

describe("Tour-prøven content", () => {
  it("has ten sets of ten unreviewed level 3 clips with unique ids", () => {
    expect(TOUR_TEST_SETS).toHaveLength(10);
    for (const set of TOUR_TEST_SETS) expect(set).toHaveLength(TEST_SIZE);
    expect(new Set(ALL.map(i => i.id)).size).toBe(ALL.length);
    expect(ALL.every(i => i.level === 3 && i.reviewed === false)).toBe(true);
  });
  it("every clip has text, translation, a question and four distinct options", () => {
    for (const i of ALL) {
      for (const k of ["fr", "no", "q", "correct"]) expect(typeof i[k] === "string" && i[k].trim().length > 0, `${i.id}.${k}`).toBe(true);
      expect(Array.isArray(i.wrong) && i.wrong.length === 3, i.id).toBe(true);
      expect(new Set([i.correct, ...i.wrong]).size, i.id).toBe(4);
      for (const s of [i.fr, i.no, i.q, i.correct, ...i.wrong]) expect(ALLOWED.test(s), `${i.id}: ${s}`).toBe(true);
    }
  });
  it("never repeats a training line or another test clip", () => {
    const norm = (s) => s.toLowerCase().replace(/[^a-zà-ÿœæ]/g, "");
    const training = new Set(TOUR_COMMENTARY.map(i => norm(i.fr)));
    const seen = new Set();
    for (const i of ALL) {
      expect(training.has(norm(i.fr)), `${i.id} is a training line`).toBe(false);
      expect(seen.has(norm(i.fr)), `${i.id} is a duplicate`).toBe(false);
      seen.add(norm(i.fr));
    }
    expect(ALL.some(i => TOUR_COMMENTARY.some(t => t.id === i.id))).toBe(false);
  });
  it("is the French test set and sits on the Øv page in «Uttale og lytting» with an image", () => {
    expect(LANGUAGES.fr.tourCommentary.testSets).toBe(TOUR_TEST_SETS);
    const card = SKILL_ROWS.find(r => r.id === "speak").items.find(e => e.id === "tour-prove");
    expect(card.label).toBe("Tour-prøven");
    expect(card.langs).toEqual(["fr"]);
    expect(exerciseImage("tour-prove")).toBeTruthy();
  });
});

describe("Tour-prøven log and schedule", () => {
  beforeEach(() => localStorage.clear());
  it("stores score, set and items, newest last", () => {
    expect(loadTourTests()).toEqual([]);
    saveTourTest({ set: 0, items: [{ id: "p0101", ok: true, n: 4 }, { id: "p0102", ok: false, n: 4 }] }, 1000);
    const tests = saveTourTest({ set: 1, items: [{ id: "p0201", ok: 1 }] }, 2000);
    expect(tests).toHaveLength(2);
    expect(tests[0]).toEqual({ t: 1000, set: 0, score: 1, total: 2, items: [{ id: "p0101", ok: true, n: 4 }, { id: "p0102", ok: false, n: 4 }] });
    expect(lastTest(loadTourTests())).toMatchObject({ t: 2000, set: 1, score: 1, total: 1, items: [{ id: "p0201", ok: true }] });
    expect([...testedIds(tests)].sort()).toEqual(["p0101", "p0102", "p0201"]);
  });
  it("survives a corrupt store", () => {
    localStorage.setItem(TOUR_TEST_KEY, "{not json");
    expect(loadTourTests()).toEqual([]);
    localStorage.setItem(TOUR_TEST_KEY, JSON.stringify({ tests: [null, { t: 1, score: 2, total: 0 }, { t: 5, score: 3, total: 10 }] }));
    expect(loadTourTests()).toEqual([{ t: 5, score: 3, total: 10 }]);
  });
  it("is due at once, then again after 14 days", () => {
    expect(TEST_INTERVAL_DAYS).toBe(14);
    expect(testDue([], 0)).toBe(true);
    const tests = [{ t: 0, set: 0, score: 5, total: 10 }];
    expect(daysUntilTest(tests, DAY / 2)).toBe(14);
    expect(daysUntilTest(tests, 13.2 * DAY)).toBe(1);
    expect(testDue(tests, 13.9 * DAY)).toBe(false);
    expect(testDue(tests, 14 * DAY)).toBe(true);
    expect(daysUntilTest(tests, 40 * DAY)).toBe(0);
  });
  it("takes the sets in order, then the one used longest ago", () => {
    expect(nextSetIndex(3, [])).toBe(0);
    expect(nextSetIndex(3, [{ set: 0, t: 1 }])).toBe(1);
    expect(nextSetIndex(3, [{ set: 0, t: 1 }, { set: 2, t: 2 }])).toBe(1);
    expect(nextSetIndex(3, [{ set: 0, t: 5 }, { set: 1, t: 2 }, { set: 2, t: 3 }])).toBe(1);
    expect(nextSetIndex(3, [{ set: 0, t: 1 }, { set: 1, t: 2 }, { set: 2, t: 3 }, { set: 0, t: 9 }])).toBe(1);
  });
  it("says the result in a plain sentence", () => {
    expect(testSentence({ score: 6, total: 10 })).toBe("Du forsto 6 av 10 nye klipp i TV-tempo.");
    expect(testSentence(null)).toBe("");
  });
});

const W = (fr, forms = []) => ({ id: `w-${fr}`, fr, no: fr, points: 0, forms, goal: "tdf" });
const AI = (id, level = 3) => ({ id, level, fr: "Le peloton accélère dans la montée.", no: "x", q: "y", correct: "a", wrong: ["b", "c"], source: "ai" });

describe("Tour-prøven: building a test", () => {
  it("uses the next reserved set, ten clips, shuffled options, a voice slot each", () => {
    const { set, items } = buildTest(TOUR_TEST_SETS, []);
    expect(set).toBe(0);
    expect(items.map(i => i.id).sort()).toEqual(TOUR_TEST_SETS[0].map(i => i.id).sort());
    for (const i of items) {
      expect(i.options).toHaveLength(4);
      expect(i.options).toContain(i.correct);
      expect(i.bankWords).toEqual([]);
    }
    expect(items.map(i => i.voice)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(buildTest(TOUR_TEST_SETS, [{ t: 1, set: 0, score: 1, total: 10, items: [] }]).set).toBe(1);
  });
  it("finds the learner's bank words in the clips", () => {
    const { items } = buildTest(TOUR_TEST_SETS, [], { words: [W("échappée", [["l'échappée", "n"]])] });
    const hit = items.find(i => /échappée/i.test(i.fr));
    expect(hit.bankWords).toEqual(["w-échappée"]);
  });
  it("lets at most three never-heard level 3 AI lines from the word bank join", () => {
    const generated = [AI("g1"), AI("g2", 2), AI("g3"), AI("g4"), AI("g5"), AI("g6"), { id: "bad", level: 3, fr: "x", wrong: ["a"] }];
    const tests = [{ t: 1, set: 4, score: 1, total: 1, items: [{ id: "g6", ok: true }] }];
    const { items } = buildTest(TOUR_TEST_SETS, tests, { generated, heardIds: new Set(["g5"]) });
    expect(items).toHaveLength(TEST_SIZE);
    const ai = items.filter(i => i.source === "ai").map(i => i.id).sort();
    expect(ai).toEqual(["g1", "g3", "g4"]);
    expect(ai.length).toBe(TEST_AI_MAX);
    expect(items.filter(i => i.source !== "ai")).toHaveLength(TEST_SIZE - TEST_AI_MAX);
  });
});

describe("ear logs", () => {
  beforeEach(() => localStorage.clear());
  it("counts right listening answers per bank word", () => {
    expect(loadHeard()).toEqual({});
    markHeard(["w1", "w2"]);
    markHeard(["w1", undefined, ""]);
    markHeard([]);
    expect(loadHeard()).toEqual({ w1: 2, w2: 1 });
    expect(HEARD_ENOUGH).toBe(2);
    expect(knownByEar({ id: "w1" }, loadHeard())).toBe(true);
    expect(knownByEar({ id: "w2" }, loadHeard())).toBe(false);
    expect(knownByEar({ fr: "col" }, { col: 3 })).toBe(true);
    expect(wordId({ id: 7, fr: "col" })).toBe(7);
    expect(wordId({ fr: "col" })).toBe("col");
  });
  it("keeps the latest Tour number answers with a time", () => {
    expect(loadTourNumbers()).toEqual([]);
    logTourNumber(true, 10);
    logTourNumber(0, 20);
    expect(loadTourNumbers()).toEqual([{ ok: true, t: 10 }, { ok: false, t: 20 }]);
    for (let n = 0; n < 250; n++) logTourNumber(true, 100 + n);
    expect(loadTourNumbers()).toHaveLength(200);
  });
  it("survives corrupt stores", () => {
    localStorage.setItem(HEARD_KEY, "[1,2]");
    localStorage.setItem(TOUR_NUMBERS_KEY, "nope");
    expect(loadHeard()).toEqual({});
    expect(loadTourNumbers()).toEqual([]);
  });
});
