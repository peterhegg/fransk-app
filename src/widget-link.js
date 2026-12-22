// Home screen widget link.
//
// The Android widget makes its own id and opens the app with "#widget=<id>".
// The app then also syncs its streak data under that id, so the widget can
// read it from the Worker. Nothing is typed or pasted.
//
// A tap on the widget on the home screen opens its link in a browser tab that does
// not share the installed app's data (on the phone it was made for: a new, empty
// Chrome tab at each tap). So an empty copy of the app opens there. The app itself
// links the widget by opening a pairing window on the Worker (Profile > "Koble
// widget"), which takes the next widget that asks. And a copy that the widget does
// not belong to sends the person on to the installed app, with "?widget=<id>": by
// itself where the browser lets it, else by a button.
import { workerPost } from "./device-key/workerPost.js";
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

// The browser this copy runs in, for the notice. "" when it cannot be told.
export function browserName(ua = "") {
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (isWebView(ua)) return "en innebygd nettleser";
  if (/Firefox|FxiOS/.test(ua)) return "Firefox";
  if (/EdgA|Edg\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/DuckDuckGo/.test(ua)) return "DuckDuckGo";
  return "";
}
// An Android WebView inside another app: it shows an error page for a link it cannot open.
export const isWebView = (ua = "") => /; wv\)/.test(ua);

// A link that Android gives to the installed app, by its package ("org.chromium.webapk…",
// which the installed app has told the Worker). "" without a package: a link that names
// no app only loads the same page again in the same Chrome tab (seen in the Worker's
// trail, Chrome 159, 2026-12-19).
// Only the package of an installed web app (the same pattern as the Worker's): the
// name comes from the Worker, and a link built from it must never name another app.
const isPackage = (v) => typeof v === "string" && /^(?:org\.chromium|com\.sec\.android\.app\.sbrowser)\.webapk\.[A-Za-z0-9_.]{1,120}$/.test(v);
export function appLink(id, pkg, { host, pathname } = window.location) {
  if (!isPackage(pkg)) return "";
  const target = host + pathname + "?widget=" + id;
  return "intent://" + target + "#Intent;scheme=https;package=" + pkg + ";S.browser_fallback_url=" + encodeURIComponent("https://" + target) + ";end";
}

// Where a copy sends the person: { kind, href }. "app": the installed app by its package.
// "chrome": this is another browser, and Chrome holds the app's data. "none": this is
// Chrome already and the package is not known, so there is no link that leads anywhere.
export function handOffLink(id, { app, ua = navigator.userAgent, loc = window.location } = {}) {
  if (isPackage(app)) return { kind: "app", href: appLink(id, app, loc) };
  if (browserName(ua)) return { kind: "chrome", href: chromeLink(id, loc) };
  return { kind: "none", href: "" };
}

// Leaves by the link without a tap, where the browser lets a page do that. A browser that
// refuses stays on the notice, which has the same link as a button.
export const canHandOff = (ua = navigator.userAgent) => /Android/.test(ua) && !isWebView(ua);
export function tryHandOff(href, ua = navigator.userAgent, loc = window.location) {
  if (!canHandOff(ua)) return false;
  try { loc.href = href; return true; } catch { return false; }
}

// How this copy of the app was started, for the Worker: the referrer (an installed app
// names its Android package there; of a web page only the origin is kept), the display
// mode, and whether a widget link opened it.
const displayMode = () => {
  try {
    for (const mode of ["standalone", "fullscreen", "minimal-ui"]) if (window.matchMedia(`(display-mode: ${mode})`).matches) return mode;
  } catch {}
  return "browser";
};
export function trimReferrer(ref) {
  if (typeof ref !== "string" || !ref) return "";
  if (ref.startsWith("android-app://")) return ref.slice(0, 200);
  try { return new URL(ref).origin; } catch { return ""; }
}

// The id the app was opened with, read once at startup. It is removed from the
// address right away so the back-button guard in App.jsx starts from a clean URL.
let pending = null;
let pendingHandedOff = false; // came by "?widget=": another copy has sent the person here
let launch = null;
if (typeof window !== "undefined") {
  pending = widgetIdFromUrl(window.location);
  pendingHandedOff = !!pending && !widgetIdFromHash(window.location.hash);
  launch = { ref: trimReferrer(document.referrer), mode: displayMode(), via: !pending ? "" : pendingHandedOff ? "query" : "hash" };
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
// The same, with how it came: { id, handedOff } or null.
export function takePendingWidget() {
  const id = takePendingWidgetId();
  return id ? { id, handedOff: pendingHandedOff } : null;
}
// { ref, mode, via } once for each start of the app, then null: it rides on the first sync.
export function takeLaunchInfo() {
  const info = launch;
  launch = null;
  return info;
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
async function pairCall(body, { keepalive = false, background = false } = {}) {
  const res = await workerPost("/widget/pair", body, { keepalive, background });
  if (!res.ok) throw Object.assign(new Error("widget pair " + res.status), { code: (await res.json().catch(() => null))?.code });
  return res.json();
}
// Opens the window: the next widget that asks the Worker for data is linked to this app.
export const openWidgetPairing = (uuid) => pairCall({ uuid });
// Resolves to { open, paired }.
export const checkWidgetPairing = (uuid) => pairCall({ uuid, check: true }, { background: true });
// Whose widget is it: { owner: "me" | "other" (another copy of the app) | "none", app }.
// "app" is the installed app's Android package, when the widget's owner has told it.
export const askWidget = async (uuid, id) => {
  const { owner, app } = await pairCall({ uuid, ask: id }, { background: true });
  return { owner, app: app || null };
};
// ── Letting every widget go (Profile > "Koble fra alle widgeter") ──
// App.jsx puts its sync here, so the first data under a new id is sent at once.
let syncNow = null;
export const setWidgetSync = (fn) => { syncNow = fn; };
// The Worker drops this app's record, then the app takes a new secret id (`renew`), so
// a widget linked to the old one, a stranger's too, reads nothing again. The person's
// own widget is linked anew with "Koble widget". Throws when the Worker cannot be
// reached: the old id is kept then, as its record still stands.
export async function disconnectWidgets(uuid, renew) {
  await pairCall({ uuid, forget: true, widgets: loadWidgetLinks() });
  try { localStorage.removeItem(LINKS_KEY); } catch {}
  const next = renew();
  try { syncNow?.(); } catch {}
  return next;
}

// Tells the Worker's trail what this copy did with the widget's link. It is also sent
// while the page is being left, and a failure is nobody's concern.
export const noteWidget = (uuid, note) => { pairCall({ uuid, note }, { keepalive: true, background: true }).catch(() => {}); };
