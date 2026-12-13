// @vitest-environment node
// Structural checks for the German content. They cannot tell whether a word is
// right, only that it has the shape and spelling rules in docs/fonetikk-stil.md.
import { describe, it, expect } from "vitest";
import deCH, { DE_VOCAB_LIST } from "./languages/de-ch.js";

const words = Object.values(deCH.staticVocab).flat();
const basics = [...DE_VOCAB_LIST, ...deCH.grammarTopics.flatMap((t) => t.pairs)];
const PHONETIC = /^[a-zæøåéə ,.'/?!()-]+$/;
const TYPES = ["pr", "pc", "imp", "impv", "pp", "n", "np", "komp", "sup"];
const offenders = (list, bad) => list.filter(bad).map((w) => w.fr);

describe("Swiss German content", () => {
  it("never uses ß", () => {
    expect(JSON.stringify([words, basics, deCH.grammarTopics, deCH.bookExcerpts])).not.toContain("ß");
  });
  it("has every field on every word", () => {
    expect(offenders(words, (w) => !w.fr || !w.no || !w.p || !Array.isArray(w.forms))).toEqual([]);
    expect(offenders(basics, (w) => !w.fr || !w.no || !w.phonetic)).toEqual([]);
  });
  it("has form cards as [form, type, gloss]", () => {
    expect(offenders(words, (w) => w.forms.some((f) => f.length !== 3 || !TYPES.includes(f[1]) || !f[0] || !f[2]))).toEqual([]);
  });
  it("respells with Norwegian letters only, without length marks or IPA", () => {
    expect(offenders(words, (w) => !PHONETIC.test(w.p))).toEqual([]);
    expect(offenders(basics, (w) => !PHONETIC.test(w.phonetic))).toEqual([]);
  });
  it("capitalises nouns and gives them an article", () => {
    const nouns = words.filter((w) => w.forms.some((f) => f[1] === "n"));
    expect(offenders(nouns, (w) => /^[a-zäöü]/.test(w.fr) && !w.fr.includes(" "))).toEqual([]);
    expect(offenders(nouns, (w) => w.forms.some((f) => f[1] === "n" && !/^(der|die|das) /.test(f[0])))).toEqual([]);
    expect(offenders(words, (w) => w.forms.some((f) => f[1] === "np" && !/^die /.test(f[0])))).toEqual([]);
  });
  it("gives present tense as ich, du, er", () => {
    const verbs = words.filter((w) => w.forms.some((f) => f[1] === "pr"));
    const persons = (w) => w.forms.filter((f) => f[1] === "pr").map((f) => `${f[0].split(" ")[0]}/${f[2].split(" ")[0]}`);
    expect(verbs.length).toBeGreaterThan(100);
    expect(offenders(verbs, (w) => persons(w).join() !== "ich/jeg,du/du,er/han")).toEqual([]);
  });
  it("has no French leftovers", () => {
    const french = /^(le |la |les |je |nous |ils |j'|l')/i;
    expect(offenders(words, (w) => french.test(w.fr) || w.forms.some((f) => french.test(f[0])))).toEqual([]);
  });
});
