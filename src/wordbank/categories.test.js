import { describe, it, expect } from "vitest";
import { VOCAB_CAT_ORDER, VOCAB_CAT_MAP } from "../content.js";
import { FALLBACK_CAT, getCatForWord, listCategories, moveCategory, withCategory } from "./categories.js";

const [fr, builtIn] = Object.entries(VOCAB_CAT_MAP).find(([, cat]) => cat !== FALLBACK_CAT);

describe("word categories", () => {
  it("lists a renamed built-in category so its words stay visible", () => {
    const words = moveCategory([{ fr }], builtIn, "My own name");
    expect(getCatForWord(words[0])).toBe("My own name");
    expect(listCategories(words, [])).toContain("My own name");
  });

  it("shows words hidden by an earlier rename", () => {
    expect(listCategories([{ fr, cat: "Lost name" }], [])).toContain("Lost name");
  });

  it("keeps words in the fallback after a category is deleted", () => {
    const words = moveCategory([{ fr }], builtIn, FALLBACK_CAT);
    expect(getCatForWord(words[0])).toBe(FALLBACK_CAT);
  });

  it("keeps mapping stored words that were never moved by the user", () => {
    expect(getCatForWord({ fr, cat: FALLBACK_CAT })).toBe(builtIn);
  });

  it("respects a legacy name the user picked", () => {
    expect(getCatForWord(withCategory({ fr }, "Tid"))).toBe("Tid");
  });

  it("has no duplicate entries", () => {
    const all = listCategories([{ fr }], VOCAB_CAT_ORDER);
    expect(new Set(all).size).toBe(all.length);
  });
});
