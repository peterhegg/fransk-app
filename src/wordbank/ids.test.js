import { describe, it, expect } from "vitest";
import { nextWordId, repairDuplicateIds } from "./ids.js";

describe("nextWordId", () => {
  it("is unique for many words created at once", () => {
    const ids = Array.from({ length: 5000 }, nextWordId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("repairDuplicateIds", () => {
  it("gives later duplicates a fresh id and keeps everything else", () => {
    const words = [
      { id: 5, fr: "a", points: 3 }, { id: 5, fr: "b", points: 7 },
      { id: 6, fr: "c", points: 1 }, { id: 5, fr: "d", points: 0 },
    ];
    const out = repairDuplicateIds(words);
    expect(out.map(w => w.fr)).toEqual(["a", "b", "c", "d"]);
    expect(out.map(w => w.points)).toEqual([3, 7, 1, 0]);
    expect(new Set(out.map(w => w.id)).size).toBe(4);
    expect(out[0].id).toBe(5);
    expect(out[2].id).toBe(6);
    expect(words[1].id).toBe(5); // input untouched
  });
  it("returns the same array when ids are already unique", () => {
    const words = [{ id: 1 }, { id: 2 }];
    expect(repairDuplicateIds(words)).toBe(words);
  });
});
