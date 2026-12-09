import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  updateWordPoints, applyAnswerToWord, getDue, selectExerciseWords, scheduleNext,
  touchStreak, checkStreakBroken, loadStreak, loadBestStreak,
  checkQuizAnswer, normalizeAnswer, saveUserProfile, DEFAULT_PROFILE,
} from "./utils.jsx";
import {
  SR_INTERVALS, MASTERY_POINTS, MASTERY_PAUSE_MIN, MASTERY_PAUSE_MAX, ANSWER_COUNT_KEY,
} from "./constants.js";
import { ACTIVE_LANG_KEY } from "./languages/index.js";

const DAY = 86400000;
const word = (id, points = 0, extra = {}) => ({ id, fr: `w${id}`, no: `n${id}`, points, level: 0, nextReview: 0, ...extra });

beforeEach(() => localStorage.clear());
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("updateWordPoints", () => {
  it("adds one point per correct answer, or the given amount", () => {
    expect(updateWordPoints(word(1, 4), "correct", 0).points).toBe(5);
    expect(updateWordPoints(word(1, 4), "correct", 0, 3).points).toBe(7);
  });
  it("removes two points on a wrong answer and never goes below zero", () => {
    expect(updateWordPoints(word(1, 6), "wrong", 0).points).toBe(4);
    expect(updateWordPoints(word(1, 1), "wrong", 0).points).toBe(0);
    expect(updateWordPoints(word(1, 0), "wrong", 0).points).toBe(0);
  });
  it("returns the same word object for a close answer", () => {
    const w = word(1, 7);
    expect(updateWordPoints(w, "close", 5)).toBe(w);
  });
  it("treats missing or out-of-range points as 0..MASTERY_POINTS", () => {
    expect(updateWordPoints({ id: 1, fr: "a", no: "b" }, "correct", 0).points).toBe(1);
    expect(updateWordPoints(word(1, -5), "correct", 0).points).toBe(1);
    expect(updateWordPoints(word(1, 99), "wrong", 0).points).toBe(MASTERY_POINTS - 2);
  });
  it("sets the retest window when a word reaches mastery", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const lo = updateWordPoints(word(1, MASTERY_POINTS - 1), "correct", 100);
    expect(lo.points).toBe(MASTERY_POINTS);
    expect(lo.masteredRound).toBe(100);
    expect(lo.retestRound).toBe(100 + MASTERY_PAUSE_MIN);
    Math.random.mockReturnValue(0.999999);
    const hi = updateWordPoints(word(1, MASTERY_POINTS - 1), "correct", 100);
    expect(hi.retestRound).toBe(100 + MASTERY_PAUSE_MAX);
  });
  it("caps at MASTERY_POINTS and pushes the retest out again when a mastered word is answered correctly", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const out = updateWordPoints(word(1, MASTERY_POINTS, { masteredRound: 10, retestRound: 30 }), "correct", 50);
    expect(out.points).toBe(MASTERY_POINTS);
    expect(out.masteredRound).toBe(50);
    expect(out.retestRound).toBe(50 + MASTERY_PAUSE_MIN);
  });
  it("demotes a mastered word on a wrong answer and schedules a level-4 review", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    const out = updateWordPoints(word(1, MASTERY_POINTS, { masteredRound: 10, retestRound: 30 }), "wrong", 50);
    expect(out.points).toBe(MASTERY_POINTS - 2);
    expect(out.masteredRound).toBeNull();
    expect(out.retestRound).toBeNull();
    expect(out._srOverride).toEqual({ level: 4, nextReview: 1_700_000_000_000 + SR_INTERVALS[4] * DAY });
  });
  it("does not mutate its input", () => {
    const w = Object.freeze(word(1, 5));
    expect(() => updateWordPoints(w, "correct", 0)).not.toThrow();
    expect(w.points).toBe(5);
  });
});

describe("scheduleNext", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); });

  it("advances one level per correct answer and sets the matching interval", () => {
    SR_INTERVALS.slice(1).forEach((days, i) => {
      expect(scheduleNext(i, true)).toEqual({ level: i + 1, nextReview: 1_700_000_000_000 + days * DAY });
    });
  });
  it("stays at the top level when already there", () => {
    const top = SR_INTERVALS.length - 1;
    expect(scheduleNext(top, true).level).toBe(top);
    expect(scheduleNext(top, true).nextReview).toBe(1_700_000_000_000 + SR_INTERVALS[top] * DAY);
  });
  it("resets to level 0 (shortest interval) on a wrong answer", () => {
    expect(scheduleNext(4, false)).toEqual({ level: 0, nextReview: 1_700_000_000_000 + SR_INTERVALS[0] * DAY });
  });
  it("treats a missing level as 0", () => {
    const out = scheduleNext(undefined, true);
    expect(out.level).toBe(1);
    expect(Number.isFinite(out.nextReview)).toBe(true);
  });
});

describe("applyAnswerToWord", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); });

  it("moves points and spaced-repetition level up together on a correct answer", () => {
    const out = applyAnswerToWord(word(1, 3, { level: 2 }), "correct", 10);
    expect(out.points).toBe(4);
    expect(out.level).toBe(3);
    expect(out.nextReview).toBe(1_700_000_000_000 + SR_INTERVALS[3] * DAY);
  });
  it("drops two points and resets the level on a wrong answer", () => {
    const out = applyAnswerToWord(word(1, 6, { level: 3 }), "wrong", 10);
    expect(out.points).toBe(4);
    expect(out.level).toBe(0);
    expect(out.nextReview).toBe(1_700_000_000_000 + SR_INTERVALS[0] * DAY);
  });
  it("leaves the word unchanged on a close answer", () => {
    const w = word(1, 6, { level: 3, nextReview: 5 });
    expect(applyAnswerToWord(w, "close", 10)).toEqual(w);
  });
  it("does not reschedule the review when the answer completes mastery", () => {
    const w = word(1, MASTERY_POINTS - 1, { level: 2, nextReview: 123 });
    const out = applyAnswerToWord(w, "correct", 10);
    expect(out.points).toBe(MASTERY_POINTS);
    expect(out.level).toBe(2);
    expect(out.nextReview).toBe(123);
    expect(out.masteredRound).toBe(10);
    expect(out.retestRound).toBeGreaterThanOrEqual(10 + MASTERY_PAUSE_MIN);
  });
  it("applies the level-4 override for a wrong answer on a mastered word without leaking _srOverride", () => {
    const out = applyAnswerToWord(word(1, MASTERY_POINTS, { level: 5, retestRound: 99 }), "wrong", 10);
    expect(out).not.toHaveProperty("_srOverride");
    expect(out.points).toBe(MASTERY_POINTS - 2);
    expect(out.level).toBe(4);
    expect(out.nextReview).toBe(1_700_000_000_000 + SR_INTERVALS[4] * DAY);
    expect(out.retestRound).toBeNull();
  });
  it("handles a word without a level", () => {
    const out = applyAnswerToWord({ id: 1, fr: "a", no: "b", points: 0 }, "correct", 0);
    expect(out.level).toBe(1);
    expect(Number.isFinite(out.nextReview)).toBe(true);
  });
  it("does not mutate its input", () => {
    const w = Object.freeze(word(1, 3));
    expect(() => applyAnswerToWord(w, "wrong", 0)).not.toThrow();
  });
});

describe("getDue", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); });
  const now = () => Date.now();

  it("returns unmastered words whose review time has come, including exactly now", () => {
    const words = [
      word(1, 3, { nextReview: now() - 1 }),
      word(2, 3, { nextReview: now() }),
      word(3, 3, { nextReview: now() + 1 }),
    ];
    expect(getDue(words, 0).map(w => w.id)).toEqual([1, 2]);
  });
  it("returns a mastered word only once the global answer count reaches its retest round", () => {
    const w = word(1, MASTERY_POINTS, { nextReview: now() + 99 * DAY, retestRound: 100 });
    expect(getDue([w], 99)).toEqual([]);
    expect(getDue([w], 100)).toEqual([w]);
    expect(getDue([w], 150)).toEqual([w]);
  });
  it("treats a mastered word without a retest round as due", () => {
    const w = word(1, MASTERY_POINTS, { nextReview: now() + 99 * DAY });
    expect(getDue([w], 0)).toEqual([w]);
  });
  it("ignores nextReview for mastered words", () => {
    const w = word(1, MASTERY_POINTS, { nextReview: now() - DAY, retestRound: 100 });
    expect(getDue([w], 5)).toEqual([]);
  });
  it("reads the stored answer count when none is passed, and honours an explicit 0", () => {
    localStorage.setItem(ANSWER_COUNT_KEY, "120");
    const w = word(1, MASTERY_POINTS, { retestRound: 100 });
    expect(getDue([w])).toEqual([w]);
    expect(getDue([w], 0)).toEqual([]);
  });
  it("returns an empty list for an empty bank", () => {
    expect(getDue([], 0)).toEqual([]);
  });
});

describe("selectExerciseWords", () => {
  const future = () => Date.now() + 30 * DAY;
  const bank = (nA, nB, nC, extra = {}) => [
    ...Array.from({ length: nA }, (_, i) => word(`a${i}`, i % 8, { nextReview: future(), ...extra })),
    ...Array.from({ length: nB }, (_, i) => word(`b${i}`, 8 + (i % 10), { nextReview: future(), ...extra })),
    ...Array.from({ length: nC }, (_, i) => word(`c${i}`, 18 + (i % 3), { nextReview: future(), ...extra })),
  ];
  const tierCounts = (picked) => ({
    a: picked.filter(w => String(w.id).startsWith("a")).length,
    b: picked.filter(w => String(w.id).startsWith("b")).length,
    c: picked.filter(w => String(w.id).startsWith("c")).length,
  });

  it("returns every word when the bank is no larger than the request", () => {
    const words = bank(3, 2, 1);
    const out = selectExerciseWords(words, 20);
    expect(out).toHaveLength(6);
    expect(new Set(out.map(w => w.id))).toEqual(new Set(words.map(w => w.id)));
  });
  it("picks 60% low / 35% mid / 5% high tier words when every tier is large enough", () => {
    for (let run = 0; run < 5; run++) {
      const out = selectExerciseWords(bank(60, 30, 10), 20);
      expect(out).toHaveLength(20);
      expect(tierCounts(out)).toEqual({ a: 12, b: 7, c: 1 });
    }
  });
  it("fills from the next tiers when the low tier is too small", () => {
    const out = selectExerciseWords(bank(3, 50, 0), 10);
    expect(out).toHaveLength(10);
    expect(tierCounts(out)).toEqual({ a: 3, b: 7, c: 0 });
  });
  it("fills from lower tiers when the high tier is empty", () => {
    const out = selectExerciseWords(bank(30, 30, 0), 20);
    expect(out).toHaveLength(20);
    expect(tierCounts(out).c).toBe(0);
  });
  it("never returns duplicates or words outside the bank", () => {
    const words = bank(40, 40, 40);
    const out = selectExerciseWords(words, 30);
    const ids = out.map(w => w.id);
    expect(new Set(ids).size).toBe(30);
    expect(ids.every(id => words.some(w => w.id === id))).toBe(true);
  });
  it("prefers due words within a tier", () => {
    const words = bank(40, 30, 10);
    const dueIds = ["a0", "a1", "a2", "b0", "b1"];
    words.forEach(w => { if (dueIds.includes(w.id)) w.nextReview = Date.now() - 1000; });
    for (let run = 0; run < 5; run++) {
      const ids = selectExerciseWords(words, 10).map(w => w.id);
      // target 10 -> 6 low / 3 mid / 1 high: all three due low words and both due mid words are picked
      expect(ids).toEqual(expect.arrayContaining(dueIds));
    }
  });
  it("keys words without an id by their French form", () => {
    const words = Array.from({ length: 30 }, (_, i) => ({ fr: `mot${i}`, no: `ord${i}`, points: 0, nextReview: future() }));
    const out = selectExerciseWords(words, 10);
    expect(new Set(out.map(w => w.fr)).size).toBe(10);
  });
  it("accepts id 0", () => {
    const words = Array.from({ length: 30 }, (_, i) => word(i, 0, { nextReview: future() }));
    const out = selectExerciseWords(words, 30 - 1);
    expect(new Set(out.map(w => w.id)).size).toBe(29);
  });
  it("does not mutate the input array", () => {
    const words = bank(20, 20, 20);
    const snapshot = words.map(w => w.id);
    selectExerciseWords(words, 10);
    expect(words.map(w => w.id)).toEqual(snapshot);
  });
});

describe("touchStreak", () => {
  const setDay = (y, m, d) => vi.setSystemTime(new Date(y, m - 1, d, 12));
  beforeEach(() => vi.useFakeTimers());

  it("starts a streak at 1 and stores the dates", () => {
    setDay(2026, 6, 1);
    expect(touchStreak()).toBe(1);
    expect(loadStreak()).toEqual({ current: 1, lastDate: "2026-06-01", startDate: "2026-06-01" });
  });
  it("is idempotent within a day", () => {
    setDay(2026, 6, 1);
    touchStreak();
    setDay(2026, 6, 1);
    expect(touchStreak()).toBe(1);
    expect(loadStreak().current).toBe(1);
  });
  it("counts consecutive days across month and year boundaries and keeps the start date", () => {
    setDay(2026, 12, 30); touchStreak();
    setDay(2026, 12, 31); touchStreak();
    setDay(2027, 1, 1);
    expect(touchStreak()).toBe(3);
    expect(loadStreak()).toEqual({ current: 3, lastDate: "2027-01-01", startDate: "2026-12-30" });
  });
  it("resets to 1 after a missed day and restarts the start date", () => {
    setDay(2026, 6, 1); touchStreak();
    setDay(2026, 6, 2); touchStreak();
    setDay(2026, 6, 5); // two missed days: beyond the weekly forgiveness
    expect(touchStreak()).toBe(1);
    expect(loadStreak()).toEqual({ current: 1, lastDate: "2026-06-05", startDate: "2026-06-05" });
  });
  it("records the best streak while it grows and keeps it after a break", () => {
    setDay(2026, 6, 1); touchStreak();
    setDay(2026, 6, 2); touchStreak();
    setDay(2026, 6, 3); touchStreak();
    expect(loadBestStreak()).toEqual({ days: 3, startDate: "2026-06-01", endDate: "2026-06-03" });
    setDay(2026, 6, 10); touchStreak(); // break, new streak of 1
    setDay(2026, 6, 11); touchStreak(); // 2 days: shorter than the record
    expect(loadBestStreak()).toEqual({ days: 3, startDate: "2026-06-01", endDate: "2026-06-03" });
  });
  it("replaces the best streak when a later streak beats it", () => {
    setDay(2026, 6, 1); touchStreak();
    setDay(2026, 6, 2); touchStreak();
    setDay(2026, 6, 10); touchStreak();
    setDay(2026, 6, 11); touchStreak();
    setDay(2026, 6, 12); touchStreak();
    expect(loadBestStreak()).toEqual({ days: 3, startDate: "2026-06-10", endDate: "2026-06-12" });
  });
  it("steps across the DST changeover as one calendar day", () => {
    setDay(2026, 3, 28); touchStreak();
    setDay(2026, 3, 29); touchStreak();
    setDay(2026, 3, 30);
    expect(touchStreak()).toBe(3);
    setDay(2026, 10, 24); touchStreak();
    setDay(2026, 10, 25); touchStreak();
    setDay(2026, 10, 26);
    expect(touchStreak()).toBe(3);
  });
});

describe("checkStreakBroken", () => {
  const setDay = (y, m, d) => vi.setSystemTime(new Date(y, m - 1, d, 12));
  const store = (current, lastDate) => localStorage.setItem("fransk-streak", JSON.stringify({ current, lastDate, startDate: lastDate }));
  beforeEach(() => { vi.useFakeTimers(); setDay(2026, 6, 10); });

  it("returns 0 when there is no streak", () => {
    expect(checkStreakBroken()).toBe(0);
  });
  it("returns 0 when practised today or yesterday", () => {
    store(5, "2026-06-10");
    expect(checkStreakBroken()).toBe(0);
    store(5, "2026-06-09");
    expect(checkStreakBroken()).toBe(0);
  });
  it("returns the lost length once two days have been missed", () => {
    store(5, "2026-06-07");
    expect(checkStreakBroken()).toBe(5);
  });
  it("forgives a single missed day", () => {
    store(5, "2026-06-08");
    expect(checkStreakBroken()).toBe(0);
  });
  it("does not report a lost streak of 1 or 0", () => {
    store(1, "2026-06-01");
    expect(checkStreakBroken()).toBe(0);
    store(0, "2026-06-01");
    expect(checkStreakBroken()).toBe(0);
  });
  it("returns 0 across a month boundary when last practice was yesterday", () => {
    setDay(2026, 7, 1);
    store(4, "2026-06-30");
    expect(checkStreakBroken()).toBe(0);
  });
});

describe("normalizeAnswer", () => {
  it("trims, lowercases and collapses whitespace", () => {
    expect(normalizeAnswer("  Bonjour   le  MONDE ")).toBe("bonjour le monde");
  });
  it("strips French diacritics", () => {
    expect(normalizeAnswer("Où êtes-vous ? Ça va, très bien à l'été")).toBe("ou etes-vous ? ca va, tres bien a l'ete");
  });
  it("folds typographic apostrophes and the \u0153 ligature", () => {
    expect(normalizeAnswer("C\u0152ur l\u2019eau")).toBe("coeur l'eau");
  });
  it("is stable for decomposed and precomposed input", () => {
    expect(normalizeAnswer("été")).toBe(normalizeAnswer("été"));
  });
});

describe("checkQuizAnswer", () => {
  const maison = { fr: "la maison", no: "huset" };

  describe("exact and article handling", () => {
    it("ignores case, outer spaces and repeated spaces", () => {
      expect(checkQuizAnswer("  LA   Maison ", maison, true)).toBe("correct");
    });
    it("accepts the noun without its article", () => {
      expect(checkQuizAnswer("maison", maison, true)).toBe("correct");
    });
    it("accepts the article-less card when the answer includes one", () => {
      expect(checkQuizAnswer("la maison", { fr: "maison", no: "huset" }, true)).toBe("correct");
    });
    it("handles the elided article l'", () => {
      const eau = { fr: "l'eau", no: "vann" };
      expect(checkQuizAnswer("l'eau", eau, true)).toBe("correct");
      expect(checkQuizAnswer("eau", eau, true)).toBe("correct");
    });
    it("treats a typographic apostrophe (iOS smart punctuation) like a straight one", () => {
      const eau = { fr: "l'eau", no: "vann" };
      expect(checkQuizAnswer("l’eau", eau, true)).toBe("correct");
      expect(checkQuizAnswer("j’ai", { fr: "j'ai", no: "jeg har" }, true)).toBe("correct");
    });
    it("does not accept a bare article as an answer", () => {
      expect(checkQuizAnswer("la", maison, true)).not.toBe("correct");
    });
  });

  describe("direction", () => {
    it("checks the Norwegian side when not reversed", () => {
      expect(checkQuizAnswer("huset", maison, false)).toBe("correct");
      expect(checkQuizAnswer("la maison", maison, false)).toBe("wrong");
    });
    it("checks the French side when reversed", () => {
      expect(checkQuizAnswer("huset", maison, true)).toBe("wrong");
    });
  });

  describe("variants", () => {
    it("accepts any slash-separated variant", () => {
      const card = { fr: "ça va", no: "går det bra / hvordan har du det" };
      expect(checkQuizAnswer("går det bra", card, false)).toBe("correct");
      expect(checkQuizAnswer("hvordan har du det", card, false)).toBe("correct");
    });
    it("accepts listed alternatives on either side", () => {
      const card = { fr: "bonjour", no: "hei", noAccepted: ["hallo"], frAccepted: ["salut"] };
      expect(checkQuizAnswer("hallo", card, false)).toBe("correct");
      expect(checkQuizAnswer("salut", card, true)).toBe("correct");
    });
  });

  describe("near misses", () => {
    it("marks a one-letter slip as close", () => {
      expect(checkQuizAnswer("maisson", maison, true)).toBe("close");
      expect(checkQuizAnswer("mason", maison, true)).toBe("close");
      expect(checkQuizAnswer("la maisn", maison, true)).toBe("close");
    });
    it("marks short words with one wrong letter as close", () => {
      expect(checkQuizAnswer("chas", { fr: "chat", no: "katt" }, true)).toBe("close");
    });
    it("marks unrelated answers as wrong", () => {
      expect(checkQuizAnswer("fenêtre", maison, true)).toBe("wrong");
      expect(checkQuizAnswer("banan", maison, true)).toBe("wrong");
    });
    it("scales the tolerance with word length", () => {
      const long = { fr: "anticonstitutionnellement", no: "x" };
      expect(checkQuizAnswer("anticonstitutionelment", long, true)).toBe("close");
      expect(checkQuizAnswer("anticonstit", long, true)).toBe("wrong");
    });
    it("treats an empty answer as wrong", () => {
      expect(checkQuizAnswer("", maison, true)).toBe("wrong");
      expect(checkQuizAnswer("   ", maison, true)).toBe("wrong");
    });
  });

  describe("accents", () => {
    const eleve = { fr: "élève", no: "elev" };
    it("accepts missing accents by default when answering in French", () => {
      expect(checkQuizAnswer("eleve", eleve, true)).toBe("correct");
      expect(checkQuizAnswer("élève", eleve, true)).toBe("correct");
    });
    it("downgrades missing or wrong accents to close with strictAccents", () => {
      saveUserProfile({ ...DEFAULT_PROFILE, strictAccents: true });
      expect(checkQuizAnswer("eleve", eleve, true)).toBe("close");
      expect(checkQuizAnswer("élevé", eleve, true)).toBe("close");
      expect(checkQuizAnswer("élève", eleve, true)).toBe("correct");
    });
    it("keeps accents strict when the target language is Swiss German", () => {
      localStorage.setItem(ACTIVE_LANG_KEY, "de-CH");
      const uber = { fr: "über", no: "over" };
      expect(checkQuizAnswer("uber", uber, true)).toBe("close");
      expect(checkQuizAnswer("über", uber, true)).toBe("correct");
    });
    it("never applies accent strictness to Norwegian answers", () => {
      saveUserProfile({ ...DEFAULT_PROFILE, strictAccents: true });
      expect(checkQuizAnswer("elev", eleve, false)).toBe("correct");
    });
    it("accepts oe for the \u0153 ligature", () => {
      expect(checkQuizAnswer("soeur", { fr: "s\u0153ur", no: "s\u00f8ster" }, true)).toBe("correct");
      expect(checkQuizAnswer("coeur", { fr: "c\u0153ur", no: "hjerte" }, true)).toBe("correct");
      expect(checkQuizAnswer("oeufs", { fr: "\u0153ufs", no: "egg" }, true)).toBe("correct");
    });
    it("applies accent strictness with articles too", () => {
      saveUserProfile({ ...DEFAULT_PROFILE, strictAccents: true });
      const ete = { fr: "l'été", no: "sommeren" };
      expect(checkQuizAnswer("ete", ete, true)).toBe("close");
      expect(checkQuizAnswer("été", ete, true)).toBe("correct");
    });
  });
});
