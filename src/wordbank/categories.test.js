import { describe, it, expect } from "vitest";
import { VOCAB_CAT_ORDER, VOCAB_CAT_MAP } from "../content.js";
import { FALLBACK_CAT, getCatForWord, isValidCategoryName, listCategories, moveCategory, withCategory, withImportedCategory } from "./categories.js";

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

  it("shows stored data without catLocked as before", () => {
    const unknown = "zzz-not-mapped";
    expect([
      { fr },
      { fr, cat: "Tid" },
      { fr, cat: "Own category" },
      { fr: unknown },
      { fr: unknown, cat: "Hilsener" },
      { fr: unknown, cat: "Own category" },
    ].map(getCatForWord)).toEqual([builtIn, builtIn, "Own category", FALLBACK_CAT, FALLBACK_CAT, "Own category"]);
  });

  it("respects a legacy name the user picked", () => {
    expect(getCatForWord(withCategory({ fr }, "Tid"))).toBe("Tid");
  });

  it("has no duplicate entries", () => {
    const all = listCategories([{ fr }], VOCAB_CAT_ORDER);
    expect(new Set(all).size).toBe(all.length);
  });

  it("keeps an exported category through export and import", () => {
    const placed = [moveCategory([{ fr }], builtIn, FALLBACK_CAT)[0], withCategory({ fr: "zzz-own" }, "My own")];
    const reimported = placed.map(w => withImportedCategory({ fr: w.fr }, getCatForWord(w)));
    expect(reimported.map(getCatForWord)).toEqual([FALLBACK_CAT, "My own"]);
  });

  it("does not lock a word's built-in category on import", () => {
    expect(withImportedCategory({ fr }, builtIn)).toEqual({ fr, cat: builtIn });
    expect(withImportedCategory({ fr }, null)).toEqual({ fr });
  });

  it("rejects brackets in category names, which would break the text export", () => {
    expect(isValidCategoryName("Mine ord")).toBe(true);
    expect(isValidCategoryName("Ord [ny]")).toBe(false);
  });
});
