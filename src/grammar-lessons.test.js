// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import fr from "./languages/fr.js";
import deCH from "./languages/de-ch.js";

describe("grammar theory lessons", () => {
  it("keeps the French lessons exactly as they were on the screen", () => {
    // Update this hash only when a French lesson is edited on purpose.
    const hash = createHash("sha256").update(JSON.stringify(fr.grammarLessons)).digest("hex");
    expect(fr.grammarLessons).toHaveLength(12);
    expect(hash).toBe("d9c5281cbea643400b4d0ef2c290cf2fb23b96ec7d055623aa5510e067d0c86b");
  });
  it("shows no French lessons in German", () => {
    expect(deCH.grammarLessons).toEqual([]);
  });
});
