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

const phoneticOf = e => e.phonetic ?? e.p;
const ALL_FR = [
  ...VOCAB_LIST.map(e => ({ list: "vocab_list", fr: e.fr, p: phoneticOf(e) })),
  ...Object.entries(STATIC_VOCAB).flatMap(([list, entries]) =>
    entries.map(e => ({ list, fr: e.fr, p: phoneticOf(e) }))),
];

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

// Style rules live in docs/fonetikk-stil.md.
describe("French phonetic respellings", () => {
  it("every fr has one phonetic across all lists", () => {
    const byFr = new Map();
    for (const e of ALL_FR) {
      if (!byFr.has(e.fr)) byFr.set(e.fr, new Map());
      byFr.get(e.fr).set(e.p, e.list);
    }
    const conflicts = [...byFr].filter(([, ps]) => ps.size > 1).map(([fr, ps]) => `${fr}: ${[...ps.keys()].join(" | ")}`);
    expect(conflicts).toEqual([]);
  });
  it("uses only the respelling alphabet (lowercase, no capitals or exotic letters)", () => {
    const bad = ALL_FR.filter(e => !/^[a-zæøåə' /-]*$/.test(e.p) || /[cqhx]/.test(e.p)).map(e => `${e.fr}: ${e.p}`);
    expect(bad).toEqual([]);
  });
  it("writes nasal vowels without n (bon → bå, pain → pæ)", () => {
    const get = fr => ALL_FR.find(e => e.fr === fr)?.p;
    expect(get("bonjour")).toBe("båsjur");
    expect(get("non")).toBe("nå");
    expect(get("pardon")).toBe("pardå");
    expect(get("pain")).toBe("pæ");
    expect(get("maintenant")).toBe("mætnå");
    // oral vowel + real n stays
    expect(get("semaine")).toBe("səmæn");
    expect(get("bon / bonne")).toBe("bå / bon");
  });
  it("drops the silent final e after a consonant (schwa kept only in monosyllables)", () => {
    const bad = ALL_FR.filter(e => e.p.split(/[ /]+/).some(t => /ə$/.test(t) && /[aeiouyåæøəɛ]/.test(t.slice(0, -1)))).map(e => `${e.fr}: ${e.p}`);
    expect(bad).toEqual([]);
  });
  it("does not bake the article into the respelling", () => {
    const bad = ALL_FR.filter(e => /^[aeiouéèêàâîôûhœ]/i.test(e.fr) && /^l/.test(e.p) && !/^l/i.test(e.fr)).map(e => `${e.fr}: ${e.p}`);
    expect(bad).toEqual([]);
  });
});
