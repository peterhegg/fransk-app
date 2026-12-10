import { describe, it, expect, beforeEach } from "vitest";
import { TOUR_COMMENTARY } from "./commentary.js";
import { buildRound, suggestedLevel, logTourAnswer, loadTourLog, rateFor, LEVELS, ROUND_SIZE, OKT_ROUND_SIZE, TOUR_LOG_KEY } from "./progress.js";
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
