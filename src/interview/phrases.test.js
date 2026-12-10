import { describe, it, expect, beforeEach } from "vitest";
import { REPAIR_PHRASES } from "./phrases.js";
import {
  loadPhraseProgress, savePhraseProgress, recordPhraseAnswer, pickPhraseSession, phraseStats, phraseOptions,
  isPhraseKnown, PHRASES_KEY, PHRASE_SESSION_SIZE,
} from "./progress.js";

const DAY = 86400000;
beforeEach(() => localStorage.clear());

describe("repair phrase data", () => {
  it("has ~20 unique phrases with French, gloss, phonetics and a Norwegian cue", () => {
    expect(REPAIR_PHRASES.length).toBeGreaterThanOrEqual(18);
    expect(new Set(REPAIR_PHRASES.map(p => p.id)).size).toBe(REPAIR_PHRASES.length);
    expect(new Set(REPAIR_PHRASES.map(p => p.fr)).size).toBe(REPAIR_PHRASES.length);
    for (const p of REPAIR_PHRASES) {
      for (const f of ["fr", "no", "phon", "situation", "say"]) expect(p[f]?.trim().length, `${p.id}.${f}`).toBeGreaterThan(3);
      expect(typeof p.reviewed, p.id).toBe("boolean");
    }
  });
  it("includes the phrases named in the brief", () => {
    const all = REPAIR_PHRASES.map(p => p.fr).join("|");
    for (const needle of ["Pourriez-vous répéter", "Plus lentement, s'il vous plaît", "Que voulez-vous dire par", "Je n'ai pas compris le mot", "Pouvez-vous donner un exemple"]) {
      expect(all).toContain(needle);
    }
  });
  it("phrases with a gap give a complete sentence to practise", () => {
    for (const p of REPAIR_PHRASES.filter(x => x.fr.includes("…"))) {
      expect(p.say).not.toContain("…");
      expect(p.phonSay?.length, p.id).toBeGreaterThan(3);
    }
  });
});

describe("phrase spaced repetition", () => {
  const T0 = 1_700_000_000_000;
  it("a correct answer adds a point and schedules 2 days out (level 1 interval)", () => {
    const m = recordPhraseAnswer({}, "rp-repeat", true, T0);
    expect(m["rp-repeat"]).toMatchObject({ points: 1, level: 1, seen: 1 });
    expect(m["rp-repeat"].nextReview).toBe(T0 + 2 * DAY);
  });
  it("a wrong answer resets level and loses two points, never below zero", () => {
    let m = recordPhraseAnswer({}, "a", true, T0);
    m = recordPhraseAnswer(m, "a", true, T0);
    expect(m.a.level).toBe(2);
    m = recordPhraseAnswer(m, "a", false, T0);
    expect(m.a).toMatchObject({ points: 0, level: 0 });
    expect(m.a.nextReview).toBe(T0 + 1 * DAY);
    expect(recordPhraseAnswer({}, "b", false, T0).b.points).toBe(0);
  });
  it("is pure and does not mutate the input map", () => {
    const m = {};
    recordPhraseAnswer(m, "a", true, T0);
    expect(m).toEqual({});
  });
  it("a phrase is known after reaching level 3", () => {
    let m = {};
    for (let i = 0; i < 3; i++) m = recordPhraseAnswer(m, "a", true, T0);
    expect(isPhraseKnown(m.a)).toBe(true);
    expect(isPhraseKnown(undefined)).toBe(false);
  });
  it("session: due phrases first (oldest first), then new ones, capped", () => {
    const [a, b, c, d] = REPAIR_PHRASES;
    const map = {
      [b.id]: { points: 1, level: 1, nextReview: T0 - 5 },
      [c.id]: { points: 1, level: 1, nextReview: T0 - 100 },
      [d.id]: { points: 1, level: 1, nextReview: T0 + DAY },   // not due
    };
    const s = pickPhraseSession(REPAIR_PHRASES, map, { now: T0 });
    expect(s.slice(0, 3).map(p => p.id)).toEqual([c.id, b.id, a.id]);
    expect(s.map(p => p.id)).not.toContain(d.id);
    expect(s.length).toBe(PHRASE_SESSION_SIZE);
  });
  it("session is empty when everything is seen and not due", () => {
    const map = Object.fromEntries(REPAIR_PHRASES.map(p => [p.id, { points: 3, level: 3, nextReview: T0 + DAY }]));
    expect(pickPhraseSession(REPAIR_PHRASES, map, { now: T0 })).toEqual([]);
  });
  it("stats count known, seen, due and fresh", () => {
    const map = { x: 1, [REPAIR_PHRASES[0].id]: { level: 3, nextReview: T0 - 1 }, [REPAIR_PHRASES[1].id]: { level: 1, nextReview: T0 + 1 } };
    expect(phraseStats(REPAIR_PHRASES, map, T0)).toMatchObject({ known: 1, seen: 2, due: 1, fresh: REPAIR_PHRASES.length - 2 });
  });
  it("options contain the target once plus distractors", () => {
    const o = phraseOptions(REPAIR_PHRASES[0], REPAIR_PHRASES, 3);
    expect(o).toHaveLength(3);
    expect(o.filter(p => p.id === REPAIR_PHRASES[0].id)).toHaveLength(1);
    expect(new Set(o.map(p => p.id)).size).toBe(3);
  });
  it("persists to localStorage and survives corrupt data", () => {
    savePhraseProgress({ a: { points: 1 } });
    expect(loadPhraseProgress()).toEqual({ a: { points: 1 } });
    localStorage.setItem(PHRASES_KEY, "{not json");
    expect(loadPhraseProgress()).toEqual({});
    localStorage.setItem(PHRASES_KEY, "[1,2]");
    expect(loadPhraseProgress()).toEqual({});
  });
});
