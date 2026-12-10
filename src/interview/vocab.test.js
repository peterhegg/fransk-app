import { describe, it, expect } from "vitest";
import { INTERVIEW_VOCAB, INTERVIEW_GOAL, INTERVIEW_GOAL_ID } from "./vocab.js";
import { STATIC_VOCAB } from "../static_vocab.js";
import { VOCAB_GOALS, VOCAB_LIST } from "../constants.js";
import fr, { goalsWithInterview } from "../languages/fr.js";

const norm = s => s.toLowerCase().replace(/^(le |la |les |l')/, "").trim();

describe("interview vocabulary", () => {
  it("has a sensible size", () => {
    expect(INTERVIEW_VOCAB.length).toBeGreaterThanOrEqual(80);
    expect(INTERVIEW_VOCAB.length).toBeLessThanOrEqual(INTERVIEW_GOAL.target + 30);
  });
  it("entries have the static-vocab shape", () => {
    for (const e of INTERVIEW_VOCAB) {
      expect(typeof e.fr).toBe("string");
      expect(e.fr.trim()).toBe(e.fr);
      expect(e.no.trim().length).toBeGreaterThan(0);
      expect(e.p).toMatch(/^[a-zæøåəɛʒ' ,.-]+$/);
      expect(Array.isArray(e.forms)).toBe(true);
      for (const f of e.forms) {
        expect(f).toHaveLength(3);
        expect(["n", "np"]).toContain(f[1]);
      }
    }
  });
  it("fr values are unique and have no article prefix on base forms", () => {
    const seen = new Set();
    for (const e of INTERVIEW_VOCAB) {
      expect(seen.has(e.fr)).toBe(false);
      seen.add(e.fr);
      expect(e.fr).not.toMatch(/^(le |la |les |l')/i);
    }
  });
  it("noun forms start with the right article form for the base word", () => {
    for (const e of INTERVIEW_VOCAB.filter(x => x.forms.length)) {
      const sing = e.forms[0][0];
      expect(sing).toMatch(/^(le |la |l')/);
      expect(norm(sing)).toBe(e.fr);
      if (e.forms[1]) expect(e.forms[1][0]).toMatch(/^les /);
    }
  });
  it("does not duplicate words already in the existing vocabulary", () => {
    const existing = new Set([...VOCAB_LIST, ...Object.values(STATIC_VOCAB).flat()].map(e => norm(e.fr)));
    expect(INTERVIEW_VOCAB.filter(e => existing.has(norm(e.fr))).map(e => e.fr)).toEqual([]);
  });
});

describe("interview goal wiring", () => {
  it("is in the French goals exactly once, directly after tdf and before houellebecq", () => {
    const ids = fr.goals.map(g => g.id);
    expect(ids.filter(id => id === INTERVIEW_GOAL_ID)).toHaveLength(1);
    expect(ids[ids.indexOf("tdf") + 1]).toBe(INTERVIEW_GOAL_ID);
    expect(ids.indexOf("houellebecq")).toBeGreaterThan(ids.indexOf("tdf"));
    expect(fr.goals).toHaveLength(VOCAB_GOALS.length + 1);
  });
  it("static vocab is wired to the goal and the base vocab is untouched", () => {
    expect(fr.staticVocab[INTERVIEW_GOAL_ID]).toBe(INTERVIEW_VOCAB);
    expect(fr.staticVocab.core).toBe(STATIC_VOCAB.core);
    expect(STATIC_VOCAB[INTERVIEW_GOAL_ID]).toBeUndefined();
  });
  it("tolerates different goal orders (matched by id, not index)", () => {
    const base = [{ id: "core" }, { id: "identity" }, { id: "core2" }, { id: "abstract" }];
    const out = goalsWithInterview(base);
    expect(out.map(g => g.id)).toEqual(["core", "identity", "core2", INTERVIEW_GOAL_ID, "abstract"]);
    expect(goalsWithInterview([{ id: "core" }, { id: "x" }]).map(g => g.id)).toEqual(["core", INTERVIEW_GOAL_ID, "x"]);
    expect(goalsWithInterview([{ id: "x" }]).map(g => g.id)).toEqual(["x", INTERVIEW_GOAL_ID]);
    expect(goalsWithInterview([{ id: "core" }, { id: "core2" }, { id: "tdf" }, { id: "houellebecq" }]).map(g => g.id))
      .toEqual(["core", "core2", "tdf", INTERVIEW_GOAL_ID, "houellebecq"]);
    expect(goalsWithInterview(out)).toBe(out);
    expect(base).toHaveLength(4);
  });
  it("goal has label, desc and a target the list can reach", () => {
    expect(INTERVIEW_GOAL.label).toBeTruthy();
    expect(INTERVIEW_GOAL.desc).toBeTruthy();
    expect(INTERVIEW_GOAL.target).toBeLessThanOrEqual(INTERVIEW_VOCAB.length);
  });
});
