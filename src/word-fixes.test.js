import { describe, it, expect, beforeEach } from "vitest";
import { loadWords, loadGrammarWords } from "./utils.jsx";
import { WORDS_KEY, GRAMMAR_WORDS_KEY, STATIC_VOCAB, GRAMMAR_TOPICS } from "./constants.js";
import { INTERVIEW_VOCAB } from "./interview/vocab.js";
import { DE_STATIC_VOCAB } from "./de_static_vocab.js";
import { WORD_FIXES, GRAMMAR_FIXES, DE_NO_FIXES, DE_FORM_FIXES } from "./word-fixes-data.js";
import {
  applyWordFixes, applyGrammarFixes, applyGermanFixes, applyCategoryFixes, runPhoneticMigration,
  PHONETIC_MIGRATION_KEY, PHONETIC_MIGRATION_VERSION, GRAMMAR_FIX_KEY, DE_FORM_FIX_KEY,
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

describe("Norwegian verb glosses", () => {
  // Preterites that are spelled like the infinitive.
  const SAME_AS_INFINITIVE = new Set(["måtte", "ville", "kunne"]);
  for (const [lang, list] of [["French", STATIC_VOCAB], ["Swiss German", DE_STATIC_VOCAB]]) {
    it(`are inflected in the ${lang} list`, () => {
      const bad = [];
      for (const e of Object.values(list).flat()) {
        const inf = /^å ([^ /]+)/.exec(e.no)?.[1];
        if (!inf) continue;
        for (const [, type, gloss] of e.forms || []) {
          const words = gloss.replace(/ \(.*$/, "").split(" ");
          if (type === "pc" && words[1] === "har" && words[2] === inf && inf !== "måtte") bad.push(`${e.fr} ${gloss}`);
          if (type === "imp" && words[1] === inf && !SAME_AS_INFINITIVE.has(inf)) bad.push(`${e.fr} ${gloss}`);
          if (type === "pr" && /^(spørrer|måtter)$/.test(words[1])) bad.push(`${e.fr} ${gloss}`);
        }
      }
      expect(bad).toEqual([]);
    });
  }
});

describe("Swiss German stored words", () => {
  const forms = [["ich habe verstanden", "pc", "jeg har forstå"], ["ich verstand", "imp", "min egen tekst"]];
  const stored = () => [word(1, "verstehen", { forms }), word(2, "Haus", { no: "huset" })];

  it("fixes a known wrong gloss, keeps edits and progress", () => {
    const before = stored();
    const after = applyGermanFixes(before);
    expect(after[0].forms).toEqual([["ich habe verstanden", "pc", "jeg har forstått"], ["ich verstand", "imp", "min egen tekst"]]);
    expectKept(after[0], before[0]);
    expect(after[0].phonetic).toBe(before[0].phonetic);
    expect(after[1]).toBe(before[1]);
  });

  it("fixes a known wrong translation and keeps an edited one", () => {
    const before = [word(1, "müssen", { no: "å måtte / å skylde" }), word(2, "fahren", { no: "å kjøre bil" }), word(3, "fahren", { no: "å gå / å reise" })];
    const after = applyGermanFixes(before);
    expect(after.map((w) => w.no)).toEqual(["å måtte", "å kjøre bil", "å kjøre / å reise"]);
    after.forEach((w, i) => expectKept(w, before[i]));
  });

  it("runs once and leaves the French migration key alone", () => {
    const saved = [];
    const words = stored();
    const out = runPhoneticMigration(words, { langId: "de-CH", save: (w) => saved.push(w) });
    expect(out).not.toBe(words);
    expect(localStorage.getItem(DE_FORM_FIX_KEY)).toBe("2");
    expect(localStorage.getItem(PHONETIC_MIGRATION_KEY)).toBe(null);
    expect(runPhoneticMigration(words, { langId: "de-CH", save: (w) => saved.push(w) })).toBe(words);
    expect(saved).toHaveLength(1);
  });

  it("changes nothing in current list words and lists no current value as wrong", () => {
    const words = Object.values(DE_STATIC_VOCAB).flat().map((e, i) => word(i + 1, e.fr, { no: e.no, forms: e.forms }));
    expect(applyGermanFixes(words)).toBe(words);
    expect(Object.keys(DE_NO_FIXES).length).toBe(28);
    expect(Object.keys(DE_FORM_FIXES).length).toBeGreaterThan(50);
  });
});

describe("applyCategoryFixes", () => {
  const cw = (id, fr, cat, extra = {}) => word(id, fr, { cat, catLocked: false, ...extra });

  it("moves a word whose stored category is exactly the known wrong one", () => {
    const before = [cw(1, "boire", "Kropp og helse"), cw(2, "musée", "Steder – Paris"), cw(3, "étranger", "Kunst og kultur")];
    const after = applyCategoryFixes(before);
    expect(after.map((w) => w.cat)).toEqual(["Mat og drikke", "Steder og rom", "Land og geografi"]);
    after.forEach((w, i) => { for (const k of KEPT.filter((x) => x !== "cat")) expect(w[k], k).toEqual(before[i][k]); });
  });

  it("moves the three Tour words only when they are Tour goal words", () => {
    const tdf = [cw(1, "arrivée", "Transport og reiser", { goal: "tdf" }), cw(2, "côte", "Natur og vær", { goal: "tdf" }), cw(3, "départ", "Transport og reiser", { goal: "tdf" })];
    expect(applyCategoryFixes(tdf).map((w) => w.cat)).toEqual(["Tour de France", "Tour de France", "Tour de France"]);
    const core = [cw(1, "arrivée", "Transport og reiser", { goal: "core" })];
    expect(applyCategoryFixes(core)).toBe(core);
  });

  it("keeps any other category the user has, locked or not", () => {
    const before = [cw(1, "boire", "Mat og drikke"), cw(2, "manger", "Min egen kategori", { catLocked: true }), cw(3, "quartier", undefined)];
    expect(applyCategoryFixes(before)).toBe(before);
  });

  it("runs once as part of the phonetic migration, also for a user already on version 3", () => {
    localStorage.setItem(PHONETIC_MIGRATION_KEY, "3");
    const words = [cw(1, "manger", "Kropp og helse"), cw(2, "ensemble", "Tallord og mengde")];
    const saved = [];
    const out = runPhoneticMigration(words, { save: (w) => saved.push(w) });
    expect(out.map((w) => w.cat)).toEqual(["Mat og drikke", "Adverb og bindeord"]);
    expect(saved).toHaveLength(1);
    expect(localStorage.getItem(PHONETIC_MIGRATION_KEY)).toBe(String(PHONETIC_MIGRATION_VERSION));
    const again = runPhoneticMigration(out, { save: (w) => saved.push(w) });
    expect(again).toBe(out);
    expect(saved).toHaveLength(1);
  });
});
