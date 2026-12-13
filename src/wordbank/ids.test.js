import { describe, it, expect } from "vitest";
import { nextWordId } from "./ids.js";

describe("nextWordId", () => {
  it("is unique for many words created at once", () => {
    const ids = Array.from({ length: 5000 }, nextWordId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
