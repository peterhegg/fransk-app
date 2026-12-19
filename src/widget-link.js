// Home screen widget link.
//
// The Android widget makes its own id and opens the app with "#widget=<id>".
// The app then also syncs its streak data under that id, so the widget can
// read it from the Worker. Nothing is typed or pasted.
//
// The widget's link opens in the phone's default browser. If that is another
// browser than the one the app is installed from, it opens an empty copy of the
// app there. Two ways lead to the right app: the copy offers a link that opens
// in Chrome ("?widget=<id>"), and the app itself can open a pairing window on
// the Worker (Profile > "Koble widget"), which takes the next widget that asks.
import { PROXY_URL, APP_TOKEN } from "./constants.js";
import { rawStorage } from "./storage-namespace.js";

const LINKS_KEY = "fransk-widget-links";
const ACTIVITY_KEY = "fransk-activity-log";
const MAX_LINKS = 2;
const isWidgetId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/.test(v);

export function widgetIdFromHash(hash) {
  const m = /^#widget=([a-f0-9]{24})$/.exec(hash || "");
  return m ? m[1] : null;
}

// The id from "#widget=<id>" (the widget's own link) or "?widget=<id>" (the link to Chrome).
export function widgetIdFromUrl({ hash, search } = {}) {
  const fromHash = widgetIdFromHash(hash);
  if (fromHash) return fromHash;
  try {
    const id = new URLSearchParams(search || "").get("widget");
    return isWidgetId(id) ? id : null;
  } catch { return null; }
}

export function loadWidgetLinks() {
  try {
    const list = JSON.parse(localStorage.getItem(LINKS_KEY) || "[]");
    return Array.isArray(list) ? list.filter(isWidgetId).slice(-MAX_LINKS) : [];
  } catch { return []; }
}

// Keeps the newest ids. Returns the stored list.
export function addWidgetLink(id) {
  if (!isWidgetId(id)) return loadWidgetLinks();
  const next = [...loadWidgetLinks().filter((x) => x !== id), id].slice(-MAX_LINKS);
  try { localStorage.setItem(LINKS_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function removeWidgetLink(id) {
  const next = loadWidgetLinks().filter((x) => x !== id);
  try { localStorage.setItem(LINKS_KEY, JSON.stringify(next)); } catch {}
  return next;
}

// True when this copy of the app has no earlier day of practice, in any language.
// The person's own app has many, so a copy without one lives in another browser.
export function isEmptyCopy(today, storage = rawStorage) {
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key !== ACTIVITY_KEY && !key.endsWith(":" + ACTIVITY_KEY)) continue;
      const log = JSON.parse(storage.getItem(key) || "[]");
      if (Array.isArray(log) && log.some((e) => e && typeof e.date === "string" && e.date < today)) return false;
    }
    return true;
  } catch { return false; }
}

// A link that Android opens in Chrome, where the installed app keeps its data.
// The id rides in the query: an intent link has no room for a hash of its own.
export function chromeLink(id, { host, pathname } = window.location) {
  return "intent://" + host + pathname + "?widget=" + id + "#Intent;scheme=https;package=com.android.chrome;end";
}

// The id the app was opened with, read once at startup. It is removed from the
// address right away so the back-button guard in App.jsx starts from a clean URL.
let pending = null;
if (typeof window !== "undefined") {
  pending = widgetIdFromUrl(window.location);
  if (pending) {
    try {
      const query = new URLSearchParams(window.location.search);
      query.delete("widget");
      const rest = query.toString();
      window.history.replaceState(null, "", window.location.pathname + (rest ? "?" + rest : ""));
    } catch {}
  }
}

export function takePendingWidgetId() {
  const id = pending;
  pending = null;
  return id;
}

// ── The notice for an empty copy (WidgetCopyNotice.jsx): one value, read by one component ──
let notice = null;
const noticeListeners = new Set();
export const widgetNotice = {
  get: () => notice,
  subscribe: (fn) => { noticeListeners.add(fn); return () => noticeListeners.delete(fn); },
};
export function showWidgetNotice(value) {
  notice = value;
  noticeListeners.forEach((fn) => fn());
}

// ── Pairing window on the Worker ──
async function pairCall(uuid, check) {
  const res = await fetch(PROXY_URL + "/widget/pair", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-App-Token": APP_TOKEN },
    body: JSON.stringify(check ? { uuid, check: true } : { uuid }),
  });
  if (!res.ok) throw new Error("widget pair " + res.status);
  return res.json();
}
// Opens the window: the next widget that asks the Worker for data is linked to this app.
export const openWidgetPairing = (uuid) => pairCall(uuid, false);
// Resolves to { open, paired }.
export const checkWidgetPairing = (uuid) => pairCall(uuid, true);
