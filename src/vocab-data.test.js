import { describe, it, expect } from "vitest";
import { STATIC_VOCAB } from "./static_vocab.js";
import { DE_STATIC_VOCAB } from "./de_static_vocab.js";
import { VOCAB_LIST } from "./constants.js";

// Every string in a vocab entry (fr, no, phonetic, forms) must stay inside
// Latin + IPA extensions + general punctuation. Guards against stray Cyrillic
// homoglyphs (e.g. "т" for "t") that look right but break matching and TTS.
const ALLOWED = /^[\u0000-ʯ‐-‧‰-⁞€]*$/;

function collectStrings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach(v => collectStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach(v => collectStrings(v, out));
  return out;
}

function badEntries(entries) {
  return entries
    .filter(e => collectStrings(e).some(s => !ALLOWED.test(s)))
    .map(e => e.fr);
}

describe("vocabulary character set", () => {
  it("French static lists contain only Latin characters", () => {
    for (const [list, entries] of Object.entries(STATIC_VOCAB)) {
      expect(badEntries(entries), `list ${list}`).toEqual([]);
    }
  });
  it("French VOCAB_LIST contains only Latin characters", () => {
    expect(badEntries(VOCAB_LIST)).toEqual([]);
  });
  it("German static lists contain only Latin characters", () => {
    for (const [list, entries] of Object.entries(DE_STATIC_VOCAB)) {
      expect(badEntries(entries), `list ${list}`).toEqual([]);
    }
  });
  it("the guard rejects a Cyrillic homoglyph", () => {
    expect(ALLOWED.test("desтinasjå")).toBe(false);
    expect(ALLOWED.test("destinasjå")).toBe(true);
  });
});
