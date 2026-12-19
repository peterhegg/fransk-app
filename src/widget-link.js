// Home screen widget link.
//
// The Android widget makes its own id and opens the app with "#widget=<id>".
// The app then also syncs its streak data under that id, so the widget can
// read it from the Worker. Nothing is typed or pasted.

const LINKS_KEY = "fransk-widget-links";
const MAX_LINKS = 2;
const isWidgetId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/.test(v);

export function widgetIdFromHash(hash) {
  const m = /^#widget=([a-f0-9]{24})$/.exec(hash || "");
  return m ? m[1] : null;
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

// The id the app was opened with, read once at startup. The hash is removed
// right away so the back-button guard in App.jsx starts from a clean URL.
let pending = null;
if (typeof window !== "undefined") {
  pending = widgetIdFromHash(window.location.hash);
  if (pending) {
    try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch {}
  }
}

export function takePendingWidgetId() {
  const id = pending;
  pending = null;
  return id;
}
