// "Where you left off" after a reload. sessionStorage is per tab and is not
// namespaced by language like localStorage, so every value carries the language
// of the page that saved it, and another language's value is ignored.
import { pageLangId } from "./storage-namespace.js";
import { DEFAULT_LANG } from "./languages/index.js";

export function saveResume(key, data) {
  try { sessionStorage.setItem(key, JSON.stringify({ ...data, lang: pageLangId })); } catch {}
}

// Values saved before the language was stored count as the default language.
export function loadResume(key) {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || "null");
    return data && (data.lang ?? DEFAULT_LANG) === pageLangId ? data : null;
  } catch { return null; }
}
