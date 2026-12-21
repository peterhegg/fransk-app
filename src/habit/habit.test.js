import { describe, it, expect, beforeEach } from "vitest";
import { applyStreakTouch, lostStreak, streakGoalMet, isoWeekKey, daysBetween, addDays, historyDigits, STREAK_ANSWERS } from "./streak.js";
import { planSession, newSession, completeStep, stepCompleted, isFinished, totalMinutes, saveSession, loadSession, DUE_TARGET, LISTEN_TARGET, OKT_KEY } from "./dagensOkt.js";
import { computeReadiness, daysUntil, countdownLabel, testScore, trainingListeningScore, earScore, numbersScore, goalDate, saveGoalDate, migrateGoalDate, GOAL_DATE, GOAL_DATE_KEY, OLD_INTERVIEW_DATE, WEIGHTS, FRESH_DAYS, LISTEN_RECENT, LISTEN_MIN, NUMBERS_MIN } from "./readiness.js";

describe("streak goal", () => {
  it("is met by finishing the session or by a reachable answer count", () => {
    expect(streakGoalMet({ answers: 0, sessionDone: true })).toBe(true);
    expect(streakGoalMet({ answers: STREAK_ANSWERS })).toBe(true);
    expect(streakGoalMet({ answers: STREAK_ANSWERS - 1 })).toBe(false);
    expect(STREAK_ANSWERS).toBeLessThan(150);
  });
});

describe("historyDigits", () => {
  it("gives one digit per day, oldest first, ending with today", () => {
    const log = [{ date: "2026-12-17", answers: 40 }, { date: "2026-12-18", answers: 14 }, { date: "2026-12-19", answers: 1 }, { date: "2026-11-01", answers: 99 }];
    expect(historyDigits(log, 40, "2026-12-19", 5)).toBe("00421");
    expect(historyDigits(log, 40, "2026-12-19")).toHaveLength(84);
  });
  it("only shows 4 when the goal is reached", () => {
    const day = (answers) => historyDigits([{ date: "2026-12-19", answers }], 40, "2026-12-19", 1);
    expect([0, 1, 13, 14, 27, 39, 40, 400].map(day)).toEqual(["0", "1", "1", "2", "3", "3", "4", "4"]);
    expect(historyDigits(null, 0, "2026-12-19", 3)).toBe("000");
  });
});

describe("dates", () => {
  it("handles month and year boundaries", () => {
    expect(daysBetween("2026-12-31", "2027-01-02")).toBe(2);
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });
  it("computes ISO weeks (Mon–Sun)", () => {
    expect(isoWeekKey("2026-12-07")).toBe(isoWeekKey("2026-12-13"));
    expect(isoWeekKey("2026-12-13")).not.toBe(isoWeekKey("2026-12-14"));
  });
});

describe("applyStreakTouch", () => {
  const base = { current: 5, lastDate: "2026-12-09", startDate: "2026-12-05" }; // Wednesday

  it("keeps old data valid: consecutive day continues", () => {
    const { state } = applyStreakTouch(base, "2026-12-10");
    expect(state).toMatchObject({ current: 6, lastDate: "2026-12-10", startDate: "2026-12-05" });
  });
  it("is idempotent on the same day", () => {
    expect(applyStreakTouch(base, "2026-12-09").state.current).toBe(5);
  });
  it("forgives one missed day per week", () => {
    const r = applyStreakTouch(base, "2026-12-11"); // skipped Thursday
    expect(r.usedFreeze).toBe(true);
    expect(r.state.current).toBe(6);
    expect(r.state.freezeWeek).toBe(isoWeekKey("2026-12-10"));
  });
  it("does not forgive a second miss in the same week", () => {
    const used = { current: 6, lastDate: "2026-12-11", startDate: "2026-12-05", freezeWeek: isoWeekKey("2026-12-10") };
    const r = applyStreakTouch(used, "2026-12-13"); // skipped Saturday, same week
    expect(r.state.current).toBe(1);
    expect(r.brokenFrom).toBe(6);
  });
  it("forgives again in a new week", () => {
    const used = { current: 6, lastDate: "2026-12-13", startDate: "2026-12-05", freezeWeek: isoWeekKey("2026-12-10") };
    const r = applyStreakTouch(used, "2026-12-15"); // skipped Monday (new week)
    expect(r.usedFreeze).toBe(true);
    expect(r.state.current).toBe(7);
  });
  it("breaks after two missed days", () => {
    const r = applyStreakTouch(base, "2026-12-12");
    expect(r.state).toMatchObject({ current: 1, startDate: "2026-12-12" });
    expect(r.brokenFrom).toBe(5);
  });
  it("starts at 1 from empty state", () => {
    expect(applyStreakTouch({ current: 0, lastDate: null, startDate: null }, "2026-12-09").state.current).toBe(1);
  });
});

describe("lostStreak", () => {
  const s = { current: 8, lastDate: "2026-12-09", startDate: "2026-12-01" };
  it("is 0 while alive or forgivable", () => {
    expect(lostStreak(s, "2026-12-10")).toBe(0);
    expect(lostStreak(s, "2026-12-11")).toBe(0);
  });
  it("reports the lost length after two missed days or a used freeze", () => {
    expect(lostStreak(s, "2026-12-12")).toBe(8);
    expect(lostStreak({ ...s, freezeWeek: isoWeekKey("2026-12-10") }, "2026-12-11")).toBe(8);
  });
  it("ignores streaks of 1", () => {
    expect(lostStreak({ current: 1, lastDate: "2026-12-01" }, "2026-12-20")).toBe(0);
  });
});

describe("planSession", () => {
  it("has all four steps in fixed order on a normal day", () => {
    expect(planSession({ dueCount: 12 })).toEqual(["due", "glose", "say", "listen"]);
  });
  it("drops steps with nothing to do", () => {
    expect(planSession({ dueCount: 0, dagensDone: true, hasWords: false })).toEqual(["listen"]);
  });
  it("stays within 10–15 minutes when complete", () => {
    const m = totalMinutes(planSession({ dueCount: 5 }));
    expect(m).toBeGreaterThanOrEqual(10);
    expect(m).toBeLessThanOrEqual(15);
  });
});

describe("session progress", () => {
  it("advances step by step and finishes", () => {
    let s = newSession(["due", "say"], "2026-12-09", 1);
    expect(s.current).toBe("due");
    s = completeStep(s, "due", {}, 2);
    expect(s.current).toBe("say");
    expect(isFinished(s)).toBe(false);
    s = completeStep(s, "say", { skipped: true }, 3);
    expect(isFinished(s)).toBe(true);
    expect(s.done).toEqual(["due"]);
    expect(s.skipped).toEqual(["say"]);
  });
  it("is finished at once with no steps", () => {
    expect(isFinished(newSession([], "2026-12-09", 1))).toBe(true);
  });
  it("detects step evidence from counters", () => {
    expect(stepCompleted("due", { answers: 20 }, { answers: 20 - DUE_TARGET })).toBe(true);
    expect(stepCompleted("due", { answers: 20 }, { answers: 15 })).toBe(false);
    expect(stepCompleted("say", { pronAttempts: 3 }, { pronAttempts: 3 })).toBe(false);
    expect(stepCompleted("say", { pronAttempts: 4 }, { pronAttempts: 3 })).toBe(true);
    expect(stepCompleted("listen", { listenAnswers: LISTEN_TARGET }, { listenAnswers: 0 })).toBe(true);
    expect(stepCompleted("listen", { listenAnswers: LISTEN_TARGET - 1 }, { listenAnswers: 0 })).toBe(false);
    expect(stepCompleted("glose", { dagensDone: true }, {})).toBe(true);
  });
  it("persists per day only", () => {
    saveSession(newSession(["due"], "2026-12-09", 1));
    expect(loadSession("2026-12-09")?.ids).toEqual(["due"]);
    expect(loadSession("2026-12-10")).toBeNull();
  });
  it("maps a saved interview step to the listening step", () => {
    localStorage.setItem(OKT_KEY, JSON.stringify({ date: "2026-12-10", ids: ["due", "question"], done: ["due"], skipped: [], current: "question", base: null, startedAt: 1, finishedAt: null }));
    const s = loadSession("2026-12-10");
    expect(s.ids).toEqual(["due", "listen"]);
    expect(s.current).toBe("listen");
    expect(s.done).toEqual(["due"]);
  });
});

describe("countdown and readiness", () => {
  beforeEach(() => localStorage.clear());
  it("counts days to the Tour de France and labels them", () => {
    expect(GOAL_DATE).toBe("2027-07-02");
    expect(daysUntil(GOAL_DATE, "2026-12-10")).toBe(204);
    expect(countdownLabel(204)).toBe("204 dager til Tour de France");
    expect(countdownLabel(1)).toBe("1 dag til Tour de France");
    expect(countdownLabel(0)).toBe("Tour de France starter i dag");
    expect(countdownLabel(-3)).toBe("");
  });
  it("defaults to the Tour start and lets storage override the date", () => {
    expect(goalDate()).toBe(GOAL_DATE);
    saveGoalDate("2027-07-05");
    expect(goalDate()).toBe("2027-07-05");
    localStorage.setItem(GOAL_DATE_KEY, "garbage");
    expect(goalDate()).toBe(GOAL_DATE);
  });
  it("migrates the old interview default once", () => {
    localStorage.setItem(GOAL_DATE_KEY, OLD_INTERVIEW_DATE);
    expect(goalDate()).toBe(GOAL_DATE);
    expect(localStorage.getItem(GOAL_DATE_KEY)).toBe(GOAL_DATE);
    // A later deliberate choice of 30 May is kept.
    saveGoalDate(OLD_INTERVIEW_DATE);
    migrateGoalDate();
    expect(goalDate()).toBe(OLD_INTERVIEW_DATE);
  });
  it("keeps a user-chosen date that is not the old default", () => {
    localStorage.setItem(GOAL_DATE_KEY, "2027-07-03");
    expect(goalDate()).toBe("2027-07-03");
  });
  const DAY = 86400000;
  const NOW = 100 * DAY;
  it("scores the latest test with guessing taken away, and only while it is fresh", () => {
    const test = (score, t = NOW) => ({ t, score, total: 10, items: Array.from({ length: 10 }, (_, i) => ({ ok: i < score, n: 4 })) });
    expect(testScore(null, NOW)).toBe(0);
    expect(testScore(test(10), NOW)).toBe(100);
    expect(testScore(test(0), NOW)).toBe(0);
    // 6 right, 4 wrong with four options: (6 - 4/3) / 10
    expect(testScore(test(6), NOW)).toBeCloseTo(46.67, 1);
    // What pure guessing gives on average (2.5 of 10) is worth nothing.
    expect(testScore({ t: NOW, score: 1, total: 4, items: [{ ok: true, n: 4 }, { ok: false, n: 4 }, { ok: false, n: 4 }, { ok: false, n: 4 }] }, NOW)).toBeCloseTo(0);
    // Fewer options make a wrong answer cost more.
    expect(testScore({ t: NOW, score: 1, total: 2, items: [{ ok: true, n: 3 }, { ok: false, n: 3 }] }, NOW)).toBeCloseTo(25);
    // Without stored items the score counts, with four options assumed.
    expect(testScore({ t: NOW, score: 6, total: 10 }, NOW)).toBeCloseTo(46.67, 1);
    expect(testScore(test(10, NOW - FRESH_DAYS * DAY), NOW)).toBe(100);
    expect(testScore(test(10, NOW - (FRESH_DAYS + 1) * DAY), NOW)).toBe(0);
  });
  it("scores training listening on first-time lines, weighted by level", () => {
    const run = (count, level, ok = true, extra = {}) => Array.from({ length: count }, (_, i) => ({ id: `${level}-${i}`, level, ok, n: 4, t: NOW, ...extra }));
    const score = (answers, opts) => trainingListeningScore(answers, { now: NOW, ...opts });
    expect(score([])).toBe(0);
    expect(score(run(LISTEN_RECENT, 3))).toBe(100);
    expect(score(run(LISTEN_RECENT, 2))).toBeCloseTo(70);
    expect(score(run(LISTEN_RECENT, 1))).toBeCloseTo(40);
    // A few answers cannot give a top score: 10 right on level 3 / at least 20.
    expect(score(run(10, 3))).toBeCloseTo((10 / LISTEN_MIN) * 100);
    // Peeked answers, old answers and all wrong answers give nothing.
    expect(score(run(LISTEN_RECENT, 3, true, { peek: true }))).toBe(0);
    expect(score(run(LISTEN_RECENT, 3, true, { t: NOW - (FRESH_DAYS + 1) * DAY }))).toBe(0);
    expect(score(run(LISTEN_RECENT, 3, false))).toBe(0);
    // Guessing on four options (1 right, 3 wrong) sums to nothing.
    expect(score([...run(10, 3), ...run(30, 2, false).map(a => ({ ...a, level: 3 }))])).toBeCloseTo(0);
  });
  it("only counts the first time a line is heard, and never lines used in a test", () => {
    const once = Array.from({ length: 20 }, (_, i) => ({ id: `a${i}`, level: 3, ok: false, n: 4, t: NOW }));
    const again = once.map(a => ({ ...a, ok: true }));
    // Wrong the first time, right when repeated: the repeats do not count.
    expect(trainingListeningScore([...once, ...again], { now: NOW })).toBe(0);
    // A peeked first hearing uses the line up.
    expect(trainingListeningScore([{ id: "x", level: 3, ok: true, peek: true, t: NOW }, { id: "x", level: 3, ok: true, t: NOW }], { now: NOW })).toBe(0);
    expect(trainingListeningScore(again, { now: NOW })).toBe(100);
    expect(trainingListeningScore(again, { now: NOW, tested: new Set(again.map(a => a.id)) })).toBe(0);
    // Only the latest LISTEN_RECENT first hearings count.
    const older = Array.from({ length: LISTEN_RECENT }, (_, i) => ({ id: `o${i}`, level: 3, ok: false, n: 4, t: NOW - DAY }));
    const newer = Array.from({ length: LISTEN_RECENT }, (_, i) => ({ id: `n${i}`, level: 3, ok: true, n: 4, t: NOW }));
    expect(trainingListeningScore([...older, ...newer], { now: NOW })).toBe(100);
  });
  it("scores Tour de France words known by ear against the goal target", () => {
    const words = [{ id: "a", goal: "tdf" }, { id: "b", goal: "tdf" }, { fr: "col", goal: "tdf" }, { id: "d", goal: "core" }];
    const heard = { a: 2, b: 1, col: 5, d: 9 };
    expect(earScore(words, heard, { target: 200 })).toBeCloseTo(1);
    expect(earScore(words, heard, { target: 2 })).toBe(100);
    expect(earScore([], {}, { target: 200 })).toBe(0);
    expect(earScore(null, null)).toBe(0);
  });
  it("scores the latest fresh Tour numbers, with a floor on the count", () => {
    const run = (count, ok, t = NOW) => Array.from({ length: count }, () => ({ ok, t }));
    expect(numbersScore([], NOW)).toBe(0);
    expect(numbersScore(run(30, true), NOW)).toBe(100);
    expect(numbersScore(run(5, true), NOW)).toBeCloseTo((5 / NUMBERS_MIN) * 100);
    expect(numbersScore([...run(30, false), ...run(15, true)], NOW)).toBeCloseTo(50);
    expect(numbersScore(run(30, true, NOW - (FRESH_DAYS + 1) * DAY), NOW)).toBe(0);
  });
  it("weights test 50 %, listening 25 %, words by ear 15 %, numbers 10 %, and clamps", () => {
    expect(WEIGHTS).toEqual({ test: 0.5, listening: 0.25, ear: 0.15, numbers: 0.1 });
    expect(computeReadiness({}).percent).toBe(0);
    expect(computeReadiness({ test: 100, listening: 100, ear: 100, numbers: 100 }).percent).toBe(100);
    expect(computeReadiness({ test: 100 }).percent).toBe(50);
    expect(computeReadiness({ listening: 100 }).percent).toBe(25);
    expect(computeReadiness({ ear: 100 }).percent).toBe(15);
    expect(computeReadiness({ numbers: 100 }).percent).toBe(10);
    expect(computeReadiness({ test: 500, listening: -5 }).parts).toEqual({ test: 100, listening: 0, ear: 0, numbers: 0 });
    // Practice alone, with no test taken, can never pass half.
    expect(computeReadiness({ listening: 100, ear: 100, numbers: 100 }).percent).toBe(50);
  });
});
