// Countdown to the main goal (Tour de France 2027) and a "readiness" percentage.
// Everything here is pure or tiny localStorage helpers; callers pass values read from existing stores.

// The 2027 Tour starts Friday 2 July 2027. Adjustable in the UI (Hjem countdown, «Endre»);
// the chosen date is stored under GOAL_DATE_KEY. The key keeps its old name so existing
// backups and the stored value carry over.
export const GOAL_DATE = "2027-07-02";
export const GOAL_DATE_KEY = "fransk-interview-date";
// Default of the cancelled author interview. A stored value equal to it is migrated once.
export const OLD_INTERVIEW_DATE = "2027-05-30";
const MIGRATED_KEY = "fransk-goal-date-tdf";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// One-time migration: the old interview default becomes the Tour de France start.
// Runs once (flag), so a user who later picks 30 May on purpose keeps it.
export function migrateGoalDate() {
  try {
    if (localStorage.getItem(MIGRATED_KEY)) return;
    if (localStorage.getItem(GOAL_DATE_KEY) === OLD_INTERVIEW_DATE) localStorage.setItem(GOAL_DATE_KEY, GOAL_DATE);
    localStorage.setItem(MIGRATED_KEY, "1");
  } catch { /* storage blocked */ }
}

export function goalDate() {
  migrateGoalDate();
  try {
    const v = localStorage.getItem(GOAL_DATE_KEY);
    if (v && DATE_RE.test(v)) return v;
  } catch { /* storage blocked */ }
  return GOAL_DATE;
}

export function saveGoalDate(v) {
  try {
    if (DATE_RE.test(v)) localStorage.setItem(GOAL_DATE_KEY, v);
    else localStorage.removeItem(GOAL_DATE_KEY);
  } catch { /* storage blocked */ }
}

export function daysUntil(target, today) {
  const t = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(target) - t(today)) / 86400000);
}

export function countdownLabel(days) {
  if (days > 1) return `${days} dager til Tour de France`;
  if (days === 1) return "1 dag til Tour de France";
  if (days === 0) return "Tour de France starter i dag";
  return "";
}

export const clampPct = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0);

// Readiness for the goal "understand French Tour de France TV commentary":
//
//   listening = 50 % volume + 50 % recent accuracy, from the Tour-kommentar answer log
//               (answers given after revealing the text are ignored):
//               volume   = answers / LISTEN_VOLUME_TARGET, capped at 100 %
//               accuracy = share correct among the last LISTEN_RECENT answers (0 without data)
//   vocab     = mastered Tour de France words (goal "tdf", points >= mastery) / goal target, capped at 100 %
//   readiness = 60 % listening + 40 % vocab, rounded to a whole percent.
//
// Listening weighs most: the goal is following fast spoken commentary, not reading.
export const WEIGHTS = { listening: 0.6, vocab: 0.4 };
export const LISTEN_VOLUME_TARGET = 200;
export const LISTEN_RECENT = 40;

// answers: [{ ok: boolean, peek?: boolean }], oldest first. Returns 0-100.
export function listeningScore(answers) {
  const real = (Array.isArray(answers) ? answers : []).filter(a => a && !a.peek);
  if (!real.length) return 0;
  const volume = Math.min(1, real.length / LISTEN_VOLUME_TARGET);
  const recent = real.slice(-LISTEN_RECENT);
  const accuracy = recent.filter(a => a.ok).length / recent.length;
  return clampPct((0.5 * volume + 0.5 * accuracy) * 100);
}

// All inputs are 0-100. Returns { percent, parts }.
export function computeReadiness({ listening = 0, vocab = 0 } = {}) {
  const parts = { listening: clampPct(listening), vocab: clampPct(vocab) };
  const percent = Math.round(Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + parts[k] * w, 0));
  return { percent, parts };
}
