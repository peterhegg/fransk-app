import { describe, it, expect } from "vitest";
import { tipBudget, clampTip, isUsableTip, weakestWord, evidenceFor, buildFeedback, headline, improvement, MAX_TIP_WORDS } from "./feedback.js";
import { summarize } from "./scoring.js";

const wordsOnly = (pron, accuracy = 66) => ({ scores: { pron }, words: [{ word: "porter", accuracy, error: "None", phonemes: null }] });
const withSounds = (pron) => ({ scores: { pron }, words: [{ word: "porter", accuracy: 66, error: "None", phonemes: [{ ph: "p", accuracy: 95 }, { ph: "ʁ", accuracy: 40 }, { ph: "e", accuracy: 80 }] }] });
const fb = (result, extra = {}) => buildFeedback({ result, summary: summarize(result), level: "A1/A2", kind: "word", ...extra });
const wordCount = (s) => s.split(/\s+/).filter(w => w && w !== "…").length;

describe("feedback: level budget", () => {
  it("gives A1 one tip, A2 two, higher levels three", () => {
    expect(["A1", "A1/A2", undefined, "", "A2", "A2/B1", "B1", "C2"].map(tipBudget)).toEqual([1, 1, 1, 1, 2, 2, 3, 3]);
  });
});

describe("feedback: format limits", () => {
  it("keeps one line of at most 12 words, preferring the first sentence", () => {
    expect(clampTip("**R-en** bak i halsen.  Ikke rull den med tungen, hold leppene stille og rolig.")).toBe("R-en bak i halsen.");
    expect(clampTip("Kort. To setninger går fint.")).toBe("Kort. To setninger går fint.");
    const long = clampTip("Legg tungen langt bak og la r-en skrape lett i halsen mens du holder leppene avslappet");
    expect(wordCount(long)).toBe(MAX_TIP_WORDS);
    expect(long.endsWith("…")).toBe(true);
    expect(clampTip("")).toBe("");
  });
  it("never lets word-stress advice through", () => {
    expect(isUsableTip("Legg trykk på siste stavelse: por-TÉ.")).toBe(false);
    expect(isUsableTip("Betoningen ligger på slutten.")).toBe(false);
    expect(isUsableTip("r bak i halsen.")).toBe(true);
  });
});

describe("feedback: only real data drives the tip", () => {
  it("knows only THAT a word was off when Azure gives word scores", () => {
    expect(evidenceFor(wordsOnly(80).words[0])).toEqual({ kind: "word" });
    expect(evidenceFor({ word: "la", accuracy: 0, error: "Omission" })).toEqual({ kind: "omitted" });
    expect(evidenceFor(withSounds(80).words[0])).toMatchObject({ kind: "sound", sound: "r", phoneme: "ʁ" });
    // Phonemes without names (expected for fr-FR) are not evidence for a sound.
    expect(evidenceFor({ word: "porter", accuracy: 60, phonemes: [{ ph: "", accuracy: 30 }].filter(p => p.ph) })).toEqual({ kind: "word" });
  });
  it("picks the word that pulled the score down most", () => {
    expect(weakestWord({ words: [{ word: "la", accuracy: 90 }, { word: "rue", accuracy: 41 }, { word: "x", accuracy: 70 }] }).word).toBe("rue");
    expect(weakestWord({ words: [{ word: "la", accuracy: 20 }, { word: "rue", accuracy: 0, error: "Omission" }] }).word).toBe("rue");
  });
});

describe("feedback: score bands", () => {
  it("≥ 85: praise only", () => {
    const f = fb(wordsOnly(88, 90));
    expect(f).toMatchObject({ tone: "good", main: null, more: [], listenAgain: false, retryFirst: false });
  });
  it("60–84 with word scores only: one 'listen and repeat' line with the app phonetic, no invented sound error", () => {
    const f = fb(wordsOnly(80), { phonetic: "portæ", coach: { tips: [{ word: "porter", tip: "Legg trykk på siste stavelse: por-TÉ." }] } });
    expect(f.tone).toBe("ok");
    expect(f.main).toBe("Hør «porter» sakte, og si det etter. Si: portæ.");
    expect(wordCount(f.main)).toBeLessThanOrEqual(MAX_TIP_WORDS);
    expect(f.listenAgain).toBe(false);
    expect(f.retryFirst).toBe(true);
    // Claude's guess is ignored without measured sounds; the general hint waits behind "Vis mer".
    expect([f.main, ...f.more].join(" ")).not.toMatch(/trykk|stavelse/i);
    expect(f.more).toHaveLength(1);
    expect(f.more[0]).toContain("Vanlig for nordmenn");
  });
  it("< 60: one line plus 'listen slowly and try again'", () => {
    const f = fb(wordsOnly(45, 40));
    expect(f.tone).toBe("bad");
    expect(f.main).toContain("sakte");
    expect(f.listenAgain).toBe(true);
  });
  it("with measured sounds: Claude's first tip is the main line, extras only as the level allows", () => {
    const coach = { tips: [{ word: "porter", tip: "Si r-en bak i halsen, som en lett gurgling." }, { word: "porter", tip: "Slutt med æ, ikke er." }, { word: "porter", tip: "Tredje tips." }] };
    const a1 = fb(withSounds(80), { coach });
    expect(a1.main).toBe("Si r-en bak i halsen, som en lett gurgling.");
    expect(a1.more).toEqual([]); // A1: no second Claude tip; the only typical sound (r) is already the main line
    const b1 = fb(withSounds(80), { coach, level: "B1" });
    expect(b1.more).toEqual(["Slutt med æ, ikke er.", "Tredje tips."]);
  });
  it("falls back to the built-in short sound tip when Claude gave nothing", () => {
    expect(fb(withSounds(80)).main).toBe("«porter»: r bak i halsen, ikke rull med tungen.");
  });
});

describe("feedback: headline and progress", () => {
  it("uses three steps in words with the score small", () => {
    expect(headline({ pron: 91, level: "good" })).toEqual({ title: "✓ Bra!", score: "91 av 100" });
    expect(headline({ pron: 80, level: "ok" })).toEqual({ title: "Nesten!", score: "80 av 100" });
    expect(headline({ pron: 40, level: "bad" })).toEqual({ title: "✗ Øv mer", score: "40 av 100" });
    expect(headline({ pron: null, level: "bad" }).score).toBeNull();
  });
  it("shows improvement only when it is one", () => {
    expect(improvement(66, 80).text).toBe("Bedre enn sist: 66 → 80");
    expect(improvement(80, 70)).toBeNull();
    expect(improvement(null, 70)).toBeNull();
    expect(fb(wordsOnly(80), { previousPron: 66 }).improvement.text).toBe("Bedre enn sist: 66 → 80");
  });
});
