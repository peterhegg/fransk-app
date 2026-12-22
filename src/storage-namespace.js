// localStorage namespacing per language — the heart of language isolation.
//
// Imported before App in main.jsx (only pairingLink.js, which stores nothing, comes
// first), so the wrapper is installed before any module-level localStorage read runs (e.g. ChatScreen reads user profile
// at import time). ESM evaluates imports in source order, so a bare
// `import "./storage-namespace.js"` placed above `import App` guarantees this.
//
// Strategy: the default language (French) keeps its existing "fransk-*" keys
// untouched — zero behaviour change, existing data preserved. Any other
// language transparently prefixes every app key with "<langId>:", giving each
// language a fully isolated store (words, streak, grammar, tutor prefs, ...).
// Switching language triggers a full reload (see useLang), so the active
// namespace is fixed for the page lifetime.
import { loadActiveLangId, DEFAULT_LANG } from "./languages/index.js";

// Keys that must stay global (shared across all languages) — these are
// device/person-level concepts, not per-language state, so they must not be
// silently reset or duplicated when the active language changes.
const GLOBAL_KEYS = new Set([
  "sprakappen-lang",
  "theme",
  "fransk-widget-uuid",   // one home-screen widget per device, not per language
  "fransk-widget-links",  // ids of the widgets placed on this device's home screen
  "fransk-push-enabled",  // one physical push subscription per device
  "fransk-goal-150-migrated", // one-time migration of the global profile's daily goal
  "sprakappen-device-key", // the phone's key to the Worker (device-key/deviceKey.js)
  "fransk-user-profile",  // name, dysleksi, daily goal, push time, etc.
]);

// Un-namespaced handle to the real Storage, captured before the proxy below
// replaces window.localStorage. Backup/restore needs raw keys for every language.
export const rawStorage = (() => {
  try { return typeof window !== "undefined" ? window.localStorage : null; } catch { return null; }
})();

const langId = loadActiveLangId();

// The language this page's data belongs to. Fixed until the next reload, even
// if another tab switches the stored language in the meantime.
export const pageLangId = langId;

if (langId !== DEFAULT_LANG && typeof window !== "undefined" && window.localStorage) {
  const real = window.localStorage;
  const ns = langId + ":";
  const nk = (k) => (GLOBAL_KEYS.has(k) ? k : ns + k);

  // A Proxy over the real Storage: getItem/setItem/removeItem are namespaced,
  // everything else (length, key, clear, enumeration) passes through to the
  // real object — so Object.keys/for-in still behave like a real Storage.
  const proxy = new Proxy(real, {
    get(target, prop) {
      if (prop === "getItem") return (k) => target.getItem(nk(k));
      if (prop === "setItem") return (k, v) => target.setItem(nk(k), v);
      if (prop === "removeItem") return (k) => target.removeItem(nk(k));
      const v = target[prop];
      return typeof v === "function" ? v.bind(target) : v;
    },
  });

  try {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() { return proxy; },
    });
  } catch {
    // If the host forbids redefining window.localStorage, isolation is lost
    // but the app still works on the default store.
  }
}
