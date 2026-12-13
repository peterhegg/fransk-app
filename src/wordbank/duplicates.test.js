import { describe, it, expect } from "vitest";
import { isSpellingTaken } from "./duplicates.js";

const chat = { id: 1, fr: "chat" };
const chien = { id: 2, fr: "chien" };
const words = [chat, chien];

describe("isSpellingTaken", () => {
  it("is true when another word has the new spelling", () => {
    expect(isSpellingTaken(words, chat, " chien ")).toBe(true);
  });
  it("is false for the word's own spelling and for a new spelling", () => {
    expect(isSpellingTaken(words, chat, "chat")).toBe(false);
    expect(isSpellingTaken(words, chat, "chatte")).toBe(false);
  });
});
