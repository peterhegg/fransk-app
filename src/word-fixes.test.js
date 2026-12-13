import { describe, it, expect, beforeEach } from "vitest";
import { loadWords, loadGrammarWords } from "./utils.jsx";
import { WORDS_KEY, GRAMMAR_WORDS_KEY, STATIC_VOCAB, GRAMMAR_TOPICS } from "./constants.js";
import { INTERVIEW_VOCAB } from "./interview/vocab.js";
import { WORD_FIXES, GRAMMAR_FIXES } from "./word-fixes-data.js";
import {
  applyWordFixes, applyGrammarFixes, runPhoneticMigration,
  PHONETIC_MIGRATION_KEY, PHONETIC_MIGRATION_VERSION, GRAMMAR_FIX_KEY,
} from "./phonetic-migration.js";

const word = (id, fr, extra = {}) => ({
  id, fr, no: "x", phonetic: "y", level: 3, points: 12.25, goal: "core", cat: "Egen kategori", catLocked: true,
  forms: [], nextReview: 1234567, added: 99, ...extra,
});
const KEPT = ["id", "level", "points", "goal", "cat", "catLocked", "nextReview", "added"];
const entry = (fr) => Object.values(STATIC_VOCAB).flat().find((e) => e.fr === fr);
const expectKept = (after, before) => { for (const k of KEPT) expect(after[k], k).toEqual(before[k]); };

beforeEach(() => localStorage.clear());

describe("applyWordFixes", () => {
  it("replaces a known wrong gloss and respelling and nothing else", () => {
    const before = [word(1, "vrai", { no: "sann / ekte", phonetic: "væ" }), word(2, "maison", { no: "hus", phonetic: "mæzå" })];
    const after = applyWordFixes(before);
    expect(after[0].phonetic).toBe("vræ");
    expect(after[1].no).toBe("huset");
    after.forEach((w, i) => expectKept(w, before[i]));
  });

  it("keeps values the user edited", () => {
    const before = [word(1, "vrai", { no: "helt sant", phonetic: "vre" }), word(2, "maison", { no: "mitt hus" })];
    expect(applyWordFixes(before)).toBe(before);
  });

  it("fixes wrong verb glosses, keeps edited ones", () => {
    const forms = [["j'ai donné", "pc", "jeg har gi"], ["je donnais", "imp", "min egen tekst"]];
    const [after] = applyWordFixes([word(1, "donner", { forms })]);
    expect(after.forms).toEqual([["j'ai donné", "pc", "jeg har gitt"], ["je donnais", "imp", "min egen tekst"]]);
  });

  it("fixes a wrong French form", () => {
    const forms = [["l' agneau", "n", "lammekjøttet"]];
    const [after] = applyWordFixes([word(1, "agneau", { forms })]);
    expect(after.forms[0][0]).toBe("l'agneau");
  });

  it("renames a conjugated headword only when the gloss is the known one", () => {
    const [renamed] = applyWordFixes([word(1, "exclut", { no: "utelukker", phonetic: "ekskly" })]);
    expect(renamed).toMatchObject({ fr: "exclure", no: "å utelukke", phonetic: "æksklyr" });
    expectKept(renamed, word(1, "exclut"));
    const edited = [word(1, "exclut", { no: "stenger ute" })];
    expect(applyWordFixes(edited)).toBe(edited);
  });

  it("does not rename onto a word the user already has", () => {
    const out = applyWordFixes([word(1, "soldats", { no: "soldater" }), word(2, "soldat", { no: "soldat" })]);
    expect(out.map((w) => w.fr)).toEqual(["soldats", "soldat"]);
  });

  it("tolerates odd input", () => {
    expect(applyWordFixes(null)).toBe(null);
    const odd = [null, "constructor", word(1, "constructor"), word(2, "vrai", { forms: [null] })];
    expect(applyWordFixes(odd)).toBe(odd);
  });
});

describe("fix table matches the current lists", () => {
  const all = [...Object.values(STATIC_VOCAB).flat(), ...INTERVIEW_VOCAB];
  it("never lists a current value as wrong", () => {
    const bad = [];
    for (const e of all) {
      const fx = WORD_FIXES[e.fr];
      if (!fx) continue;
      const sameFr = all.filter((x) => x.fr === e.fr);
      if (fx.p?.[e.p] !== undefined) bad.push(`${e.fr} p`);
      if (sameFr.length === 1 && fx.no?.[e.no] !== undefined) bad.push(`${e.fr} no`);
      for (const [, type, gloss] of e.forms || []) if (fx.glosses?.includes(`${type}|${gloss}`)) bad.push(`${e.fr} ${type}|${gloss}`);
    }
    expect(bad).toEqual([]);
  });
  it("applying the fixes to list words changes nothing", () => {
    const words = all.map((e, i) => word(i + 1, e.fr, { no: e.no, phonetic: e.p, forms: e.forms }));
    expect(applyWordFixes(words)).toBe(words);
  });
  it("applying the grammar fixes to current sentences changes nothing", () => {
    const words = GRAMMAR_TOPICS.flatMap((t) => t.pairs || []).map((p, i) => word(i + 1, p.fr, { phonetic: p.phonetic }));
    expect(applyGrammarFixes(words)).toBe(words);
    expect(Object.keys(GRAMMAR_FIXES).length).toBeGreaterThan(0);
  });
});

describe("migration run", () => {
  it("upgrades a version 2 bank once, without the old respelling sync", () => {
    localStorage.setItem(PHONETIC_MIGRATION_KEY, "2");
    const saved = [];
    const words = [word(1, "vrai", { phonetic: "væ" }), word(2, "pain", { phonetic: "egen uttale" })];
    const out = runPhoneticMigration(words, { save: (w) => saved.push(w) });
    expect(out.map((w) => w.phonetic)).toEqual(["vræ", "egen uttale"]);
    expect(saved).toHaveLength(1);
    expect(localStorage.getItem(PHONETIC_MIGRATION_KEY)).toBe(String(PHONETIC_MIGRATION_VERSION));
    expect(runPhoneticMigration(words, { save: (w) => saved.push(w) })).toBe(words);
    expect(saved).toHaveLength(1);
  });

  it("loadWords stores the corrected bank and keeps progress", () => {
    const stored = [word(1, "vrai", { phonetic: "væ", forms: [["vraie", "adj-f", "sann / ekte (hun.)"]] })];
    localStorage.setItem(WORDS_KEY, JSON.stringify(stored));
    const [loaded] = loadWords();
    expect(loaded.phonetic).toBe("vræ");
    expectKept(loaded, stored[0]);
    expect(JSON.parse(localStorage.getItem(WORDS_KEY))[0]).toEqual(loaded);
  });

  it("loadGrammarWords fixes old sentence respellings once", () => {
    const stored = [word(1, "je suis", { phonetic: "sjø swi" }), word(2, "tu es", { phonetic: "egen" })];
    localStorage.setItem(GRAMMAR_WORDS_KEY, JSON.stringify(stored));
    const loaded = loadGrammarWords();
    expect(loaded.map((w) => w.phonetic)).toEqual(["sjə swi", "egen"]);
    loaded.forEach((w, i) => expectKept(w, stored[i]));
    expect(localStorage.getItem(GRAMMAR_FIX_KEY)).toBe("1");
    expect(loadGrammarWords()).toEqual(loaded);
  });

  it("gives a new device clean lists", () => {
    expect(loadWords()).toEqual([]);
    expect(loadGrammarWords()).toEqual([]);
    expect(entry("vrai").p).toBe("vræ");
  });
});
