// The localStorage keys this app owns. The origin is shared with other apps, so
// backup and restore must never touch a key that is not matched here.
// A new key outside these prefixes must be added by name (storage-keys.test.js
// fails otherwise), or it is silently left out of backups.
import { LANGUAGES, DEFAULT_LANG } from "./languages/index.js";

// Prefixes also cover keys built at runtime (game records, "-corrupt-backup",
// "-id-repair-backup") and keys that earlier versions of the app wrote.
const OWNED_PREFIXES = ["fransk-", "sprakappen-"];
const OWNED_KEYS = new Set(["theme", "sudoku-save", "ordmester-custom-goals", "vocab-goals-order"]);

// See storage-namespace.js: every language but the default stores as "<langId>:<key>".
const LANG_PREFIXES = Object.keys(LANGUAGES).filter((id) => id !== DEFAULT_LANG).map((id) => id + ":");

export function isAppKey(key) {
  const ns = LANG_PREFIXES.find((p) => key.startsWith(p));
  const base = ns ? key.slice(ns.length) : key;
  return OWNED_KEYS.has(base) || OWNED_PREFIXES.some((p) => base.startsWith(p));
}
