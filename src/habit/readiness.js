// Countdown to the interview and an "interview readiness" percentage.
// Everything here is pure; callers pass values read from existing stores.

// Interview is expected on 30 May 2027 (not confirmed). Adjustable in the UI (Hjem countdown). Override with localStorage
// "fransk-interview-date" (YYYY-MM-DD) without a code change.
export const INTERVIEW_DATE = "2027-05-30";
export const INTERVIEW_DATE_KEY = "fransk-interview-date";

export function interviewDate() {
  try {
    const v = localStorage.getItem(INTERVIEW_DATE_KEY);
    if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  } catch { /* storage blocked */ }
  return INTERVIEW_DATE;
}

export function saveInterviewDate(v) {
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) localStorage.setItem(INTERVIEW_DATE_KEY, v);
    else localStorage.removeItem(INTERVIEW_DATE_KEY);
  } catch { /* storage blocked */ }
}

export function daysUntil(target, today) {
  const t = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(target) - t(today)) / 86400000);
}

export function countdownLabel(days) {
  if (days > 1) return `${days} dager til intervjuet`;
  if (days === 1) return "1 dag til intervjuet";
  if (days === 0) return "Intervjuet er i dag";
  return "";
}

// Weights sum to 1. Questions matter most: they are the interview itself.
export const WEIGHTS = { questions: 0.35, vocab: 0.25, pronunciation: 0.25, phrases: 0.15 };

export const clampPct = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0);

// Average of the latest `n` pronunciation scores (0–100), or null without data.
export function pronunciationAverage(attempts, n = 15) {
  const scores = (Array.isArray(attempts) ? attempts : [])
    .map(a => a?.pron).filter(p => typeof p === "number" && Number.isFinite(p)).slice(-n);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}

// All inputs are 0–100 (null counts as 0). Returns { percent, parts }.
export function computeReadiness({ questions = 0, vocab = 0, pronunciation = null, phrases = 0 } = {}) {
  const parts = { questions: clampPct(questions), vocab: clampPct(vocab), pronunciation: clampPct(pronunciation ?? 0), phrases: clampPct(phrases) };
  const percent = Math.round(Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + parts[k] * w, 0));
  return { percent, parts };
}
