import { describe, it, expect, beforeEach } from "vitest";
import { QUESTIONS } from "./questions.js";
import {
  loadPracticeProgress, savePracticeProgress, recordPracticeAttempt, isQuestionReady, attemptsToReady,
  practiceStats, nextQuestionToPractice, PRACTICE_KEY, READY_SCORE, READY_STREAK, REGRESS_SCORE,
} from "./progress.js";

beforeEach(() => localStorage.clear());
const rec = (m, id, ...scores) => scores.reduce((acc, s) => recordPracticeAttempt(acc, id, s, 1000), m);

describe("practice readiness", () => {
  it("needs two good scores in a row", () => {
    let m = rec({}, "q", 80);
    expect(isQuestionReady(m.q)).toBe(false);
    expect(attemptsToReady(m.q)).toBe(READY_STREAK - 1);
    m = rec(m, "q", 76);
    expect(isQuestionReady(m.q)).toBe(true);
    expect(attemptsToReady(m.q)).toBe(0);
    expect(m.q).toMatchObject({ attempts: 2, best: 80, last: 76, ready: true, readyAt: 1000 });
  });
  it("a miss in between resets the streak", () => {
    const m = rec({}, "q", 90, 70, 80);
    expect(isQuestionReady(m.q)).toBe(false);
    expect(attemptsToReady(m.q)).toBe(1);
  });
  it("the threshold is inclusive", () => {
    expect(isQuestionReady(rec({}, "q", READY_SCORE, READY_SCORE).q)).toBe(true);
    expect(isQuestionReady(rec({}, "q", READY_SCORE - 1, READY_SCORE).q)).toBe(false);
  });
  it("ready is sticky through an ordinary off day but lost on a real regression", () => {
    let m = rec({}, "q", 80, 80);
    m = rec(m, "q", REGRESS_SCORE);            // off day, still ready
    expect(isQuestionReady(m.q)).toBe(true);
    expect(m.q.readyAt).toBe(1000);
    m = rec(m, "q", REGRESS_SCORE - 1);         // regression
    expect(isQuestionReady(m.q)).toBe(false);
    expect(m.q.readyAt).toBeNull();
    expect(attemptsToReady(m.q)).toBe(READY_STREAK);
  });
  it("ignores missing or invalid scores (no pronunciation score → no progress)", () => {
    const m = { q: { attempts: 1, recent: [80], best: 80, ready: false } };
    for (const bad of [null, undefined, NaN, Infinity, "80"]) expect(recordPracticeAttempt(m, "q", bad)).toBe(m);
  });
  it("keeps only the five most recent scores and does not mutate input", () => {
    const base = {};
    const m = rec(base, "q", 10, 20, 30, 40, 50, 60, 70);
    expect(base).toEqual({});
    expect(m.q.recent).toEqual([30, 40, 50, 60, 70]);
    expect(m.q.attempts).toBe(7);
  });
  it("rounds scores", () => {
    expect(recordPracticeAttempt({}, "q", 74.6, 5).q.last).toBe(75);
  });
});

describe("practice stats and ordering", () => {
  it("counts ready and practised questions against the bank", () => {
    const [a, b, c] = QUESTIONS;
    const map = rec(rec({}, a.id, 90, 90), b.id, 50);
    map.junk = "not an entry";
    expect(practiceStats(QUESTIONS, map)).toEqual({ total: QUESTIONS.length, ready: 1, practised: 2, percent: Math.round(100 / QUESTIONS.length) });
    expect(c.id).toBeTruthy();
    expect(practiceStats([], {})).toEqual({ total: 0, ready: 0, practised: 0, percent: 0 });
  });
  it("suggests the next question that is not ready, wrapping around, null when all ready", () => {
    const qs = QUESTIONS.slice(0, 3);
    let map = rec({}, qs[0].id, 90, 90);
    expect(nextQuestionToPractice(qs, map).id).toBe(qs[1].id);
    expect(nextQuestionToPractice(qs, map, qs[1].id).id).toBe(qs[2].id);
    expect(nextQuestionToPractice(qs, map, qs[2].id).id).toBe(qs[1].id);   // skips the ready one, wraps
    map = rec(rec(map, qs[1].id, 90, 90), qs[2].id, 90, 90);
    expect(nextQuestionToPractice(qs, map)).toBeNull();
    expect(nextQuestionToPractice(qs, map, qs[0].id)).toBeNull();
  });
  it("persists and survives corrupt storage", () => {
    savePracticeProgress({ a: { ready: true } });
    expect(loadPracticeProgress()).toEqual({ a: { ready: true } });
    localStorage.setItem(PRACTICE_KEY, "oops");
    expect(loadPracticeProgress()).toEqual({});
    localStorage.setItem(PRACTICE_KEY, "[]");
    expect(loadPracticeProgress()).toEqual({});
  });
});
