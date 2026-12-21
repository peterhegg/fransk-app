// Pure streak rules. Dates are local "YYYY-MM-DD" strings so every function is
// testable without a clock. Storage stays in utils.jsx (STREAK_KEY).
//
// Rules:
//  - Streak goal for a day = finish "Dagens økt" OR reach STREAK_ANSWERS answers.
//  - One missed day per ISO week is forgiven (the streak continues, the missed
//    day just does not count). The week is the one the missed day belongs to.
//  - Stored shape is backwards compatible: { current, lastDate, startDate, freezeWeek? }.

import { DEFAULT_DAILY_GOAL } from "../constants.js";

export const STREAK_ANSWERS = DEFAULT_DAILY_GOAL;   // ~10 min of answers

// A null/0/non-numeric goal (hand-edited profile) falls back to the default.
export const streakGoalMet = ({ answers = 0, sessionDone = false, goal = STREAK_ANSWERS } = {}) =>
  !!sessionDone || answers >= (Number(goal) > 0 ? Number(goal) : STREAK_ANSWERS);

const toUtc = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };

export function daysBetween(a, b) {
  return Math.round((toUtc(b) - toUtc(a)) / 86400000);
}

export function addDays(s, n) {
  const d = new Date(toUtc(s) + n * 86400000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

// ISO week key, e.g. "2027-W03" (weeks run Monday–Sunday).
export function isoWeekKey(s) {
  const d = new Date(toUtc(s));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// Can the single missed day between lastDate and today be forgiven?
function forgivable(s, today) {
  if (!s.lastDate || daysBetween(s.lastDate, today) !== 2) return false;
  return s.freezeWeek !== isoWeekKey(addDays(s.lastDate, 1));
}

// Streak value that has been lost as of `today` (0 = still alive or too short to mourn).
export function lostStreak(s, today) {
  if (!s.lastDate || (s.current || 0) <= 1) return 0;
  const gap = daysBetween(s.lastDate, today);
  if (gap <= 1) return 0;
  return forgivable(s, today) ? 0 : s.current;
}

// Apply "goal met today". Returns { state, usedFreeze, brokenFrom } where
// brokenFrom is the previous streak length if it just broke (else 0).
export function applyStreakTouch(s, today) {
  const prev = { current: s.current || 0, lastDate: s.lastDate || null, startDate: s.startDate || null, freezeWeek: s.freezeWeek || null };
  if (prev.lastDate === today) return { state: prev, usedFreeze: false, brokenFrom: 0 };
  const gap = prev.lastDate ? daysBetween(prev.lastDate, today) : null;
  const next = (over) => { const o = { ...prev, ...over, lastDate: today }; if (!o.freezeWeek) delete o.freezeWeek; return o; };
  if (prev.current > 0 && gap === 1) {
    return { state: next({ current: prev.current + 1, startDate: prev.startDate || prev.lastDate || today }), usedFreeze: false, brokenFrom: 0 };
  }
  if (prev.current > 0 && forgivable(prev, today)) {
    return {
      state: next({ current: prev.current + 1, startDate: prev.startDate || prev.lastDate || today, freezeWeek: isoWeekKey(addDays(prev.lastDate, 1)) }),
      usedFreeze: true, brokenFrom: 0,
    };
  }
  return { state: next({ current: 1, startDate: today }), usedFreeze: false, brokenFrom: prev.current };
}

// One digit per day for the last `days` days, oldest first, ending with `today`:
// 0 = nothing, 1–3 = part of the answer goal, 4 = goal reached.
// The home screen widget draws its history from this.
export function historyDigits(entries, goal, today, days = 84) {
  const byDate = new Map((entries || []).map(e => [e.date, e.answers || 0]));
  const target = Math.max(1, goal || STREAK_ANSWERS);
  let out = "";
  for (let i = days - 1; i >= 0; i--) {
    const answers = byDate.get(addDays(today, -i)) || 0;
    out += answers <= 0 ? 0 : answers >= target ? 4 : 1 + Math.min(2, Math.floor((answers / target) * 3));
  }
  return out;
}
