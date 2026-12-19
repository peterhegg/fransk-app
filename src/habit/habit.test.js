import { describe, it, expect, beforeEach } from "vitest";
import { applyStreakTouch, lostStreak, streakGoalMet, isoWeekKey, daysBetween, addDays, historyDigits, STREAK_ANSWERS } from "./streak.js";
import { planSession, newSession, completeStep, stepCompleted, isFinished, totalMinutes, saveSession, loadSession, DUE_TARGET, LISTEN_TARGET, OKT_KEY } from "./dagensOkt.js";
import { computeReadiness, daysUntil, countdownLabel, listeningScore, goalDate, saveGoalDate, migrateGoalDate, GOAL_DATE, GOAL_DATE_KEY, OLD_INTERVIEW_DATE, LISTEN_VOLUME_TARGET } from "./readiness.js";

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
  it("scores listening from volume and recent accuracy, ignoring peeks", () => {
    expect(listeningScore([])).toBe(0);
    expect(listeningScore([{ ok: true, peek: true }])).toBe(0);
    // 10 answers, all right: volume 10/200 = 5 %, accuracy 100 % -> 52.5
    expect(listeningScore(Array.from({ length: 10 }, () => ({ ok: true })))).toBeCloseTo(52.5);
    // Full volume, half right recently -> 75
    const many = Array.from({ length: LISTEN_VOLUME_TARGET }, (_, i) => ({ ok: i % 2 === 0 }));
    expect(listeningScore(many)).toBeCloseTo(75);
  });
  it("weights listening 60 % and vocab 40 %, and clamps", () => {
    expect(computeReadiness({}).percent).toBe(0);
    expect(computeReadiness({ listening: 100, vocab: 100 }).percent).toBe(100);
    expect(computeReadiness({ listening: 100 }).percent).toBe(60);
    expect(computeReadiness({ vocab: 100 }).percent).toBe(40);
    expect(computeReadiness({ listening: 500, vocab: -5 }).parts).toEqual({ listening: 100, vocab: 0 });
  });
});
