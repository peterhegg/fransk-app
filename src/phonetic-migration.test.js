import { describe, it, expect, beforeEach } from "vitest";
import { loadWords } from "./utils.jsx";
import { WORDS_KEY, STATIC_VOCAB, GRAMMAR_TOPICS } from "./constants.js";
import {
  migrateWordPhonetics, runPhoneticMigration,
  PHONETIC_MIGRATION_KEY, PHONETIC_MIGRATION_VERSION,
} from "./phonetic-migration.js";

const w = (id, fr, extra = {}) => ({
  id, fr, no: "x", phonetic: "old", level: 3, points: 12, goal: "core", forms: [["f", "n", "g"]],
  nextReview: 1234567, added: 99, history: [1, 2, 3], ...extra,
});
const pOf = (fr) => Object.values(STATIC_VOCAB).flat().find(e => e.fr === fr).p;
const NON_PHONETIC = ["id", "fr", "no", "level", "points", "goal", "forms", "nextReview", "added", "history"];

beforeEach(() => localStorage.clear());

describe("migrateWordPhonetics", () => {
  it("updates phonetic from static vocab and keeps every other field identical", () => {
    const before = [w(1, "bon", { phonetic: "bån" }), w(2, "pain", { phonetic: "pæn" })];
    const snapshot = JSON.parse(JSON.stringify(before));
    const after = migrateWordPhonetics(before);
    expect(before).toEqual(snapshot); // input not mutated
    expect(after[0].phonetic).toBe(pOf("bon"));
    expect(after[1].phonetic).toBe(pOf("pain"));
    for (let i = 0; i < before.length; i++) {
      for (const k of NON_PHONETIC) expect(after[i][k]).toEqual(before[i][k]);
    }
  });
  it("leaves custom words and non-object entries alone", () => {
    const custom = w(3, "mon mot perso", { phonetic: "mån mo" });
    const input = [custom, null, "str"];
    const out = migrateWordPhonetics(input);
    expect(out).toBe(input);
    expect(out[0]).toBe(custom);
  });
  it("is idempotent and returns the same array when nothing changes", () => {
    const once = migrateWordPhonetics([w(1, "bon")]);
    expect(migrateWordPhonetics(once)).toBe(once);
  });
  it("fixes a known old gloss typo only if the stored gloss still equals it", () => {
    const out = migrateWordPhonetics([
      w(1, "saumon", { no: "laksenen", phonetic: pOf("saumon") }),
      w(2, "cil", { no: "mitt eget ord", phonetic: pOf("cil") }),
    ]);
    expect(out[0].no).not.toBe("laksenen");
    expect(out[1].no).toBe("mitt eget ord");
  });
  it("tolerates non-arrays", () => {
    expect(migrateWordPhonetics(null)).toBe(null);
    expect(migrateWordPhonetics(undefined)).toBe(undefined);
  });
});

describe("runPhoneticMigration", () => {
  it("runs once: sets flag, saves, and skips on the second call", () => {
    const saved = [];
    const save = (x) => saved.push(x);
    const words = [w(1, "bon", { phonetic: "bån" })];
    const out = runPhoneticMigration(words, { save });
    expect(out[0].phonetic).toBe(pOf("bon"));
    expect(saved).toHaveLength(1);
    expect(localStorage.getItem(PHONETIC_MIGRATION_KEY)).toBe(String(PHONETIC_MIGRATION_VERSION));
    const again = runPhoneticMigration(words, { save });
    expect(again).toBe(words);
    expect(saved).toHaveLength(1);
  });
  it("skips non-French languages and does not set the flag", () => {
    const words = [w(1, "bon", { phonetic: "bån" })];
    expect(runPhoneticMigration(words, { langId: "de-ch" })).toBe(words);
    expect(localStorage.getItem(PHONETIC_MIGRATION_KEY)).toBe(null);
  });
  it("never throws on broken storage", () => {
    const words = [w(1, "bon", { phonetic: "bån" })];
    const storage = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); } };
    expect(runPhoneticMigration(words, { storage })).toBe(words);
  });
  it("treats a corrupt flag as not done", () => {
    localStorage.setItem(PHONETIC_MIGRATION_KEY, "garbage");
    const out = runPhoneticMigration([w(1, "bon", { phonetic: "bån" })], {});
    expect(out[0].phonetic).toBe(pOf("bon"));
  });
});

describe("loadWords integration", () => {
  it("migrates stored words once, keeps progress, leaves custom words, survives corrupt storage", () => {
    const stored = [w(1, "bon", { phonetic: "bån" }), w(2, "mon truc", { phonetic: "mån tryk" })];
    localStorage.setItem(WORDS_KEY, JSON.stringify(stored));
    const loaded = loadWords();
    const bon = loaded.find(x => x.fr === "bon");
    expect(bon.phonetic).toBe(pOf("bon"));
    for (const k of NON_PHONETIC) expect(bon[k]).toEqual(stored[0][k]);
    expect(loaded.find(x => x.fr === "mon truc")).toEqual(stored[1]);
    // persisted + flag set; second load identical
    expect(JSON.parse(localStorage.getItem(WORDS_KEY))).toEqual(loaded);
    expect(loadWords()).toEqual(loaded);

    localStorage.clear();
    localStorage.setItem(WORDS_KEY, "{not json");
    expect(loadWords()).toEqual([]);
  });
});

describe("sentence phonetics in constants.js follow the style guide", () => {
  const pairs = GRAMMAR_TOPICS.flatMap(t => t.pairs || []).filter(p => p.phonetic);
  it("has no capitals", () => {
    expect(pairs.filter(p => /[A-Z]/.test(p.phonetic)).map(p => p.fr)).toEqual([]);
  });
  it("writes nasals without n/m (word-final or before a consonant)", () => {
    const nasalN = pairs.filter(p => /\bøn\b|å[nm]\b|å[nm][a-zæøå]/.test(p.phonetic)).map(p => `${p.fr}: ${p.phonetic}`);
    expect(nasalN).toEqual([]);
  });
});
