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
    expect(hash).toBe("afaceb52d7316541fc9da84e2c15f95c746b716009eb2a67773515714b7b4dd6");
  });
  it("shows no French lessons in German", () => {
    expect(deCH.grammarLessons).toEqual([]);
  });
});
