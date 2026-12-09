import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { QUESTIONS, QUESTION_GROUPS, QUESTION_BY_ID, questionsByGroup } from "./questions.js";

describe("question bank integrity", () => {
  it("has 30–40 items with unique ids", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(30);
    expect(QUESTIONS.length).toBeLessThanOrEqual(40);
    expect(new Set(QUESTIONS.map(q => q.id)).size).toBe(QUESTIONS.length);
    expect(Object.keys(QUESTION_BY_ID)).toHaveLength(QUESTIONS.length);
  });

  it("every item has French, Norwegian gloss and a phonetic hint", () => {
    for (const q of QUESTIONS) {
      expect(q.fr.trim().length, q.id).toBeGreaterThan(5);
      expect(q.no.trim().length, q.id).toBeGreaterThan(5);
      expect(q.phon.trim().length, q.id).toBeGreaterThan(5);
      expect(["A2", "B1"], q.id).toContain(q.level);
      expect([1, 2, 3], q.id).toContain(q.difficulty);
      expect(typeof q.reviewed, q.id).toBe("boolean");
    }
  });

  it("phonetic hints use only letters, spaces and light punctuation", () => {
    for (const q of QUESTIONS) expect(q.phon, q.id).toMatch(/^[a-zæøåə' ,.-]+$/);
  });

  it("uses all groups, in order, and every item belongs to a known group", () => {
    const ids = QUESTION_GROUPS.map(g => g.id);
    for (const q of QUESTIONS) expect(ids, q.id).toContain(q.group);
    for (const g of ids) expect(questionsByGroup(g).length, g).toBeGreaterThan(0);
    // Items appear in group order.
    const seen = QUESTIONS.map(q => ids.indexOf(q.group));
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it("is ordered easy to hard inside each group", () => {
    for (const g of QUESTION_GROUPS) {
      const d = questionsByGroup(g.id).map(q => q.difficulty);
      expect(d, g.id).toEqual([...d].sort((a, b) => a - b));
    }
  });

  it("mostly real questions; statements are only polite openers/closers", () => {
    const statements = QUESTIONS.filter(q => q.kind === "statement");
    expect(statements.length).toBeLessThanOrEqual(4);
    for (const q of QUESTIONS.filter(x => x.kind === "question")) expect(q.fr, q.id).toMatch(/\?$/);
  });

  it("items naming a real work carry a factCheck flag", () => {
    for (const q of QUESTIONS.filter(x => /«/.test(x.fr))) {
      expect(typeof q.factCheck, q.id).toBe("string");
      expect(q.factCheck.length, q.id).toBeGreaterThan(10);
    }
  });

  it("French uses typographic spacing before ? and no stray double spaces", () => {
    for (const q of QUESTIONS) {
      expect(q.fr, q.id).not.toMatch(/ {2}/);
      expect(q.fr, q.id).not.toMatch(/\S\?/); // " ?" with a space, French style
    }
  });
});

describe("review document", () => {
  const doc = readFileSync("docs/intervju-sporsmal.md", "utf8");
  it("lists every question id and its French text, so doc and data stay in sync", () => {
    for (const q of QUESTIONS) {
      expect(doc, q.id).toContain(q.id);
      expect(doc, q.id).toContain(q.fr);
    }
  });
});
