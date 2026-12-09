import { describe, it, expect, beforeEach } from "vitest";
import { applyStreakTouch, lostStreak, streakGoalMet, isoWeekKey, daysBetween, addDays, STREAK_ANSWERS } from "./streak.js";
import { planSession, newSession, completeStep, stepCompleted, isFinished, totalMinutes, saveSession, loadSession, DUE_TARGET } from "./dagensOkt.js";
import { computeReadiness, daysUntil, countdownLabel, pronunciationAverage, interviewDate, INTERVIEW_DATE, INTERVIEW_DATE_KEY } from "./readiness.js";

describe("streak goal", () => {
  it("is met by finishing the session or by a reachable answer count", () => {
    expect(streakGoalMet({ answers: 0, sessionDone: true })).toBe(true);
    expect(streakGoalMet({ answers: STREAK_ANSWERS })).toBe(true);
    expect(streakGoalMet({ answers: STREAK_ANSWERS - 1 })).toBe(false);
    expect(STREAK_ANSWERS).toBeLessThan(150);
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
    expect(planSession({ dueCount: 12 })).toEqual(["due", "glose", "say", "question"]);
  });
  it("drops steps with nothing to do", () => {
    expect(planSession({ dueCount: 0, dagensDone: true, hasQuestion: false })).toEqual(["say"]);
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
    expect(stepCompleted("question", { practiceAttempts: 1 }, { practiceAttempts: 0 })).toBe(true);
    expect(stepCompleted("glose", { dagensDone: true }, {})).toBe(true);
  });
  it("persists per day only", () => {
    saveSession(newSession(["due"], "2026-12-09", 1));
    expect(loadSession("2026-12-09")?.ids).toEqual(["due"]);
    expect(loadSession("2026-12-10")).toBeNull();
  });
});

describe("countdown and readiness", () => {
  beforeEach(() => localStorage.clear());
  it("counts days and labels them", () => {
    expect(daysUntil("2027-05-31", "2026-12-09")).toBe(173);
    expect(countdownLabel(1)).toBe("1 dag til intervjuet");
    expect(countdownLabel(-3)).toBe("");
  });
  it("lets storage override the date", () => {
    expect(interviewDate()).toBe(INTERVIEW_DATE);
    localStorage.setItem(INTERVIEW_DATE_KEY, "2027-06-05");
    expect(interviewDate()).toBe("2027-06-05");
    localStorage.setItem(INTERVIEW_DATE_KEY, "garbage");
    expect(interviewDate()).toBe(INTERVIEW_DATE);
  });
  it("weights the parts and clamps", () => {
    expect(computeReadiness({}).percent).toBe(0);
    expect(computeReadiness({ questions: 100, vocab: 100, pronunciation: 100, phrases: 100 }).percent).toBe(100);
    expect(computeReadiness({ questions: 100 }).percent).toBe(35);
    expect(computeReadiness({ questions: 500, vocab: -5, pronunciation: null }).parts).toMatchObject({ questions: 100, vocab: 0, pronunciation: 0 });
  });
  it("averages the latest pronunciation scores", () => {
    expect(pronunciationAverage([])).toBeNull();
    expect(pronunciationAverage([{ pron: 60 }, { pron: null }, { pron: 80 }])).toBe(70);
    expect(pronunciationAverage(Array.from({ length: 20 }, (_, i) => ({ pron: i < 5 ? 0 : 100 })), 15)).toBe(100);
  });
});
