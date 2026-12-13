import { describe, it, expect } from "vitest";
import { sanitizeImportedWord } from "./import.js";

describe("sanitizeImportedWord", () => {
  it("skips entries without a usable word", () => {
    for (const w of [null, 5, "x", [], { fr: 5 }, { fr: "  " }, { no: "hei" }]) {
      expect(sanitizeImportedWord(w)).toBe(null);
    }
  });
  it("drops wrongly typed fields instead of storing them", () => {
    const w = sanitizeImportedWord({
      fr: "chat", no: ["katt"], phonetic: 3, forms: "abc", level: "2",
      nextReview: NaN, points: Infinity, goal: {}, cat: { a: 1 },
    });
    expect(w).toEqual({
      fr: "chat", no: undefined, phonetic: undefined, forms: undefined, level: undefined,
      nextReview: undefined, added: undefined, points: undefined, goal: undefined, cat: undefined,
    });
  });
  it("keeps valid fields and only well-formed forms", () => {
    const w = sanitizeImportedWord({
      fr: "être", no: "å være", phonetic: "ætr", points: 4, level: 2,
      forms: [["je suis", "pr", "jeg er"], ["bad"], [1, 2], "x"], cat: "Verb", goal: "core",
    });
    expect(w).toMatchObject({ fr: "être", no: "å være", points: 4, level: 2, cat: "Verb", goal: "core" });
    expect(w.forms).toEqual([["je suis", "pr", "jeg er"]]);
  });
});
