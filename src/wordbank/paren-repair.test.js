import { describe, it, expect, beforeEach } from "vitest";
import { repairCutParens, runParenRepair, PAREN_REPAIR_KEY } from "./paren-repair.js";

const KEY = "fransk-laering-ord-v2";
const base = { level: 2, nextReview: 5, added: 1, points: 7, goal: "tdf", cat: "Min egen", catLocked: true };

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}

describe("repairCutParens", () => {
  it("puts the built-in text back only on an exact cut match, and touches nothing else", () => {
    const words = [
      { ...base, id: 1, fr: "connaître", no: "å kjenne", phonetic: "egen" },   // cut
      { ...base, id: 2, fr: "connaître", no: "å kjenne godt", phonetic: "" },  // Peter's own edit
      { ...base, id: 3, fr: "mon mot", no: "mitt ord", phonetic: "" },         // not built in
      { ...base, id: 4, fr: "connaître", no: "å kjenne (noen/noe)" },          // already right
      { ...base, id: 5, fr: "chat", no: "å kjenne" },                          // other word, same text
      null, { fr: 5 },
    ];
    const out = repairCutParens(words, "fr");
    expect(out[0]).toEqual({ ...words[0], no: "å kjenne (noen/noe)" });
    expect(out.slice(1)).toEqual(words.slice(1));
    for (let i = 1; i < words.length; i++) expect(out[i]).toBe(words[i]);
  });

  it("returns the same array when there is nothing to repair", () => {
    const words = [{ ...base, id: 1, fr: "mon mot", no: "mitt ord" }];
    expect(repairCutParens(words, "fr")).toBe(words);
  });

  it("repairs Swiss German words from the German built-in list only", () => {
    const words = [
      { ...base, id: 1, fr: "kennen", no: "å kjenne" },
      { ...base, id: 2, fr: "connaître", no: "å kjenne" },
    ];
    const out = repairCutParens(words, "de-CH");
    expect(out[0].no).toBe("å kjenne (noen/noe)");
    expect(out[1]).toBe(words[1]);
    expect(repairCutParens(words, "xx")).toBe(words);
    expect(repairCutParens(words, "constructor")).toBe(words);
  });
});

describe("runParenRepair", () => {
  let storage;
  beforeEach(() => { storage = memoryStorage(); });

  it("backs up the stored text, repairs once and then never again", () => {
    const words = [{ ...base, id: 1, fr: "connaître", no: "å kjenne" }];
    const raw = JSON.stringify(words);
    const out = runParenRepair(words, { storage, langId: "fr", wordsKey: KEY, raw });
    expect(out[0].no).toBe("å kjenne (noen/noe)");
    expect(storage.getItem(KEY + "-paren-repair-backup")).toBe(raw);
    expect(storage.getItem(PAREN_REPAIR_KEY)).toBe("1");
    // Peter later shortens it himself: the repair must not undo that.
    const later = [{ ...out[0], no: "å kjenne" }];
    expect(runParenRepair(later, { storage, langId: "fr", wordsKey: KEY, raw: "x" })).toBe(later);
    expect(storage.getItem(KEY + "-paren-repair-backup")).toBe(raw);
  });

  it("marks itself done without a backup when nothing needed repair", () => {
    const words = [{ ...base, id: 1, fr: "mon mot", no: "mitt ord" }];
    expect(runParenRepair(words, { storage, langId: "fr", wordsKey: KEY, raw: "[]" })).toBe(words);
    expect(storage.getItem(KEY + "-paren-repair-backup")).toBe(null);
    expect(storage.getItem(PAREN_REPAIR_KEY)).toBe("1");
  });

  it("never throws when storage fails", () => {
    const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    const words = [{ ...base, id: 1, fr: "connaître", no: "å kjenne" }];
    expect(runParenRepair(words, { storage: broken, langId: "fr" })).toBe(words);
  });
});
