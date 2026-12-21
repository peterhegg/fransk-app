// "Dagens økt": one guided, time-boxed daily session built from existing
// exercises. Pure logic + small localStorage persistence (key is "fransk-"
// prefixed so backups include it and storage-namespace isolates it per language).

export const OKT_KEY = "fransk-dagens-okt";
export const DUE_TARGET = 8;          // answers needed to finish the repetition step
export const DUE_MAX = 10;            // cards queued for it
export const LISTEN_TARGET = 10;      // Tour-kommentar answers needed to finish the listening step (~5 min)

// Order is fixed: repeat → new words → speak → listen (Tour de France commentary).
export const STEP_DEFS = [
  { id: "due",      label: "Repetisjon",       hint: "Ord du skal repetere nå",       minutes: 4, mode: "okt-due" },
  { id: "glose",    label: "Dagens gloser",    hint: "Fem nye ord",                    minutes: 4, mode: "dagens-glose" },
  { id: "say",      label: "Si ordet",         hint: "Si et ord høyt og få uttalescore", minutes: 2, mode: "si-ordet" },
  { id: "listen",   label: "Hør: Tour de France", hint: "Hør kort sykkelkommentar og svar", minutes: 5, mode: "okt-listen" },
];

// Which steps the session contains today. Steps with nothing to do are dropped
// so the session never shows an empty exercise.
export function planSession({ dueCount = 0, dagensDone = false, hasWords = true } = {}) {
  return STEP_DEFS.filter(s => {
    if (s.id === "due") return dueCount > 0;
    if (s.id === "glose") return !dagensDone;
    if (s.id === "say") return hasWords;
    return true;
  }).map(s => s.id);
}

export const totalMinutes = (ids) => ids.reduce((n, id) => n + (STEP_DEFS.find(s => s.id === id)?.minutes || 0), 0);

export function newSession(ids, today, now = Date.now()) {
  return { date: today, ids, done: [], skipped: [], current: ids[0] || null, base: null, startedAt: now, finishedAt: ids.length ? null : now };
}

export const isFinished = (s) => !!s && s.finishedAt != null;
export const stepCount = (s) => (s ? s.ids.length : 0);
export const resolvedCount = (s) => (s ? s.done.length + s.skipped.length : 0);

// Mark the current step done (or skipped) and move on; finishes the session after the last one.
export function completeStep(s, id, { skipped = false } = {}, now = Date.now()) {
  if (!s || s.done.includes(id) || s.skipped.includes(id)) return s;
  const done = skipped ? s.done : [...s.done, id];
  const skip = skipped ? [...s.skipped, id] : s.skipped;
  const remaining = s.ids.filter(x => !done.includes(x) && !skip.includes(x));
  return { ...s, done, skipped: skip, current: remaining[0] || null, base: null, finishedAt: remaining.length ? null : now };
}

// Did the user do enough in this step? `since` = counters captured when the step started.
export function stepCompleted(id, now, since) {
  const d = (k) => (now[k] || 0) - (since?.[k] || 0);
  if (id === "due") return d("answers") >= DUE_TARGET;
  if (id === "glose") return !!now.dagensDone;
  if (id === "say") return d("pronAttempts") >= 1;
  if (id === "listen") return d("listenAnswers") >= LISTEN_TARGET;
  return false;
}

const readJson = () => { try { return JSON.parse(localStorage.getItem(OKT_KEY)); } catch { return null; } };
export function loadSession(today) {
  const s = readJson();
  if (!(s && s.date === today && Array.isArray(s.ids))) return null;
  // Sessions saved before the switch to Tour de France had an interview "question" step: map it to "listen".
  const m = (id) => (id === "question" ? "listen" : id);
  return { ...s, ids: s.ids.map(m), done: (s.done || []).map(m), skipped: (s.skipped || []).map(m), current: s.current ? m(s.current) : s.current };
}
export function saveSession(s) { try { localStorage.setItem(OKT_KEY, JSON.stringify(s)); } catch { /* quota or private mode */ } }
export const sessionDoneToday = (today) => isFinished(loadSession(today));
