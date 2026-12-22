// Azure usage meter: asks the Worker how much pronunciation audio it has sent
// to Azure today and this month. The numbers are the Worker's own count, not
// Azure's billing meter, so they can differ slightly from the Azure portal.
import { proxyFetch } from "../api.js";

const MAX_AGE_MS = 60_000;
let cached = null;       // { at, data }
let unsupported = false; // the Worker has no usage route: stop asking for this session
let pending = null;      // request in flight, shared by concurrent callers

const isCount = (n) => typeof n === "number" && isFinite(n) && n >= 0;

// Worker reply → the shape the meter uses, or null when it is not a usage reply.
export function parseUsage(raw) {
  const t = raw?.today;
  const m = raw?.month;
  if (!t || !m || !isCount(t.seconds) || !isCount(m.seconds) || !(t.secondsLimit > 0) || !(m.secondsLimit > 0)) return null;
  return {
    today: { calls: isCount(t.calls) ? t.calls : 0, seconds: t.seconds, callsLimit: t.callsLimit > 0 ? t.callsLimit : null, secondsLimit: t.secondsLimit },
    month: { calls: isCount(m.calls) ? m.calls : 0, seconds: m.seconds, secondsLimit: m.secondsLimit },
  };
}

// Resolves with the usage, or null when it cannot be shown (older Worker, offline).
// Several meters asking at once share one request.
export function fetchAzureUsage() {
  if (unsupported) return Promise.resolve(null);
  if (cached && Date.now() - cached.at < MAX_AGE_MS) return Promise.resolve(cached.data);
  if (!pending) pending = load().finally(() => { pending = null; });
  return pending;
}

async function load() {
  try {
    const res = await proxyFetch({}, { path: "/pronounce/usage", timeoutMs: 8000, background: true });
    const data = parseUsage(await res.json().catch(() => null));
    if (!data) {
      // A Worker without the route answers 4xx from another handler. A rate
      // limit, a missing device key or a server error says nothing about the route, so ask again later.
      if (res.status !== 429 && res.status !== 401 && res.status < 500) unsupported = true;
      return null;
    }
    cached = { at: Date.now(), data };
    return data;
  } catch { return null; }
}

// Keeps the meter in step after a scored attempt without another request.
export function noteAzureAttempt(seconds) {
  if (!cached || !isCount(seconds)) return;
  const { today, month } = cached.data;
  cached.data = {
    today: { ...today, calls: today.calls + 1, seconds: today.seconds + seconds },
    month: { ...month, calls: month.calls + 1, seconds: month.seconds + seconds },
  };
}

// The Worker said a limit was reached: our copy is out of date.
export function invalidateAzureUsage() { cached = null; }
export function resetAzureUsageForTests() { cached = null; unsupported = false; pending = null; }

const NEAR = 0.8;
const hours = (s) => (Math.round(s / 360) / 10).toFixed(1).replace(".", ",");
const minutes = (s) => (s <= 0 ? 0 : Math.max(1, Math.round(s / 60)));
const stateOf = (fraction, full) => (full ? "full" : fraction >= NEAR ? "near" : "ok");

export const STATE_LABEL = { ok: "", near: "⚠ Snart brukt opp", full: "⛔ Brukt opp" };

// Usage → the Norwegian lines the meter shows. Status is always in words, never colour alone.
export function usageView(usage) {
  const { today, month } = usage;
  const monthFraction = Math.min(1, month.seconds / month.secondsLimit);
  const todayFraction = Math.min(1, Math.max(today.seconds / today.secondsLimit, today.callsLimit ? today.calls / today.callsLimit : 0));
  // "Full" a little before the exact limit: the Worker refuses a clip that would cross it.
  const monthState = stateOf(monthFraction, month.secondsLimit - month.seconds < 5);
  const todayState = stateOf(todayFraction, today.secondsLimit - today.seconds < 5 || (today.callsLimit !== null && today.calls >= today.callsLimit));
  const monthUsed = month.seconds < 3600 ? `${minutes(month.seconds)} min` : hours(month.seconds);
  return {
    month: { text: `Azure denne måneden: ${monthUsed} av ${hours(month.secondsLimit)} t`, fraction: monthFraction, state: monthState },
    today: { text: `I dag: ${minutes(today.seconds)} av ${minutes(today.secondsLimit)} min`, fraction: todayFraction, state: todayState },
    warning: monthState === "full" ? "Azure-kvoten for måneden er brukt. Uttalescore er tilbake neste måned."
      : todayState === "full" ? "Dagens grense er nådd. Uttalescore er tilbake i morgen."
      : null,
  };
}
