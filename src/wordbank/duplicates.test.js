import { describe, it, expect } from "vitest";
import { isDuplicateEdit } from "./duplicates.js";

describe("isDuplicateEdit", () => {
  const a = { fr: "Seine" }, b = { fr: "Seine" }, c = { fr: "le chat" };

  it("allows editing a word that is already duplicated", () => {
    expect(isDuplicateEdit([a, b, c], a, "Seine")).toBe(false);
  });

  it("rejects renaming onto another word", () => {
    expect(isDuplicateEdit([a, b, c], c, "Seine")).toBe(true);
  });
});
