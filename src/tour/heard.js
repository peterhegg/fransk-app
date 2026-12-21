// Two small logs behind the readiness number (habit/readiness.js):
//   "ord på øret":  how many times each bank word was recognised by ear (a right answer in a
//                   listening task: Lyttejakt, Tour-spurt, Tour-kommentar, Tour-prøven)
//   "tall på øret": the latest answers on Tour de France numbers (Hør tallet «TdF-tall», Tour-spurt)
// Keys are "fransk-" prefixed so backups include them and storage-namespace isolates them per language.

export const HEARD_KEY = "fransk-tour-heard";
export const TOUR_NUMBERS_KEY = "fransk-tour-numbers";
export const HEARD_ENOUGH = 2;      // right by ear this many times = the word is known by ear
const NUMBERS_MAX = 200;

const parse = (raw, fallback) => {
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v : fallback;
  } catch { return fallback; }
};
const get = (read) => { try { return read(); } catch { return null; } };
const put = (write) => { try { write(); } catch { /* quota or private mode */ } };

// { [word id]: times recognised by ear }
export function loadHeard() {
  const v = parse(get(() => localStorage.getItem(HEARD_KEY)), {});
  return Array.isArray(v) ? {} : v;
}

// ids: bank word ids (`w.id ?? w.fr`), one right listening answer each.
export function markHeard(ids) {
  const list = (ids || []).filter(id => id !== undefined && id !== null && id !== "");
  if (!list.length) return;
  const heard = loadHeard();
  for (const id of list) heard[id] = (Number(heard[id]) || 0) + 1;
  put(() => localStorage.setItem(HEARD_KEY, JSON.stringify(heard)));
}

export const wordId = (w) => w?.id ?? w?.fr;
export const knownByEar = (w, heard) => (Number(heard?.[wordId(w)]) || 0) >= HEARD_ENOUGH;

// [{ ok, t }], oldest first.
export function loadTourNumbers() {
  const v = parse(get(() => localStorage.getItem(TOUR_NUMBERS_KEY)), null);
  return Array.isArray(v?.answers) ? v.answers.filter(a => a && Number.isFinite(a.t)) : [];
}

export function logTourNumber(ok, now = Date.now()) {
  const answers = [...loadTourNumbers(), { ok: !!ok, t: now }].slice(-NUMBERS_MAX);
  put(() => localStorage.setItem(TOUR_NUMBERS_KEY, JSON.stringify({ answers })));
}
