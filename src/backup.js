import { rawStorage } from "./storage-namespace.js";
import { isAppKey } from "./storage-keys.js";
import { WORDS_KEY, GRAMMAR_WORDS_KEY } from "./constants.js";
import { LANGUAGES, DEFAULT_LANG } from "./languages/index.js";
import { PHONETIC_MIGRATION_KEY, GRAMMAR_FIX_KEY, DE_FORM_FIX_KEY } from "./phonetic-migration.js";
import { PAREN_REPAIR_KEY } from "./wordbank/paren-repair.js";

const BACKUP_APP = "sprakappen";
const BACKUP_VERSION = 1;
// Measured on the raw file text. The values are JSON strings inside JSON, so a backup of a
// nearly full localStorage is larger than the data it holds.
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
// Device-level keys that must not travel between devices.
const EXCLUDED_KEYS = new Set(["fransk-widget-uuid", "fransk-widget-links", "fransk-push-enabled"]);

// Left out under every language's prefix: the error log, and the phone's key to the Worker,
// which must never be in a file (nor come from one).
const EXCLUDED_SUFFIXES = ["sprakappen-error-log", "sprakappen-device-key"];

const isExcluded = (k) => EXCLUDED_KEYS.has(k) || EXCLUDED_SUFFIXES.some((s) => k.endsWith(s));
const isBackupKey = (k) => isAppKey(k) && !isExcluded(k);

// A migration flag says "this word list is already migrated", so after a restore
// it must describe the restored words: the backup's flag, or none at all, which
// makes the migration run on the next load. fransk-wb-migration is left out on
// purpose: that migration removes and re-categorises words.
const MIGRATION_FLAGS = {
  [WORDS_KEY]: [PHONETIC_MIGRATION_KEY, PAREN_REPAIR_KEY],
  [GRAMMAR_WORDS_KEY]: [GRAMMAR_FIX_KEY],
  [`de-CH:${WORDS_KEY}`]: [`de-CH:${DE_FORM_FIX_KEY}`, `de-CH:${PAREN_REPAIR_KEY}`],
};

function localDateStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function exportBackup() {
  if (!rawStorage) throw new Error("no-storage");
  const data = {};
  for (let i = 0; i < rawStorage.length; i++) {
    const k = rawStorage.key(i);
    if (k && isBackupKey(k)) data[k] = rawStorage.getItem(k);
  }
  const payload = { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
  const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sprakappen-backup-${localDateStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return Object.keys(data).length;
}

// Values that must parse as JSON of a given shape; a bad one would load as an
// empty list or profile and then be saved over real data.
const PROFILE_KEY = "fransk-user-profile";
const baseKey = (k) => {
  const ns = Object.keys(LANGUAGES).filter((id) => id !== DEFAULT_LANG).map((id) => id + ":").find((p) => k.startsWith(p));
  return ns ? k.slice(ns.length) : k;
};
function validShape(k, v) {
  const base = baseKey(k);
  const wantsArray = base === WORDS_KEY || base === GRAMMAR_WORDS_KEY;
  if (!wantsArray && base !== PROFILE_KEY) return true;
  try {
    const parsed = JSON.parse(v);
    return wantsArray ? Array.isArray(parsed) : !!parsed && typeof parsed === "object" && !Array.isArray(parsed);
  } catch { return false; }
}

// Parses and validates a backup file's text. Returns the app's key/value map;
// keys belonging to other apps are dropped.
export function parseBackup(text) {
  if (typeof text !== "string" || text.length > MAX_BACKUP_BYTES) throw new Error("too-large");
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("invalid-json"); }
  if (!parsed || parsed.app !== BACKUP_APP || typeof parsed.data !== "object" || parsed.data === null || Array.isArray(parsed.data)) {
    throw new Error("not-a-backup");
  }
  if (parsed.version !== undefined && (!Number.isInteger(parsed.version) || parsed.version > BACKUP_VERSION)) throw new Error("unsupported-version");
  const entries = Object.entries(parsed.data);
  if (entries.some(([, v]) => typeof v !== "string")) throw new Error("not-a-backup");
  const own = entries.filter(([k]) => isBackupKey(k));
  if (own.length === 0) throw new Error("no-app-keys");
  if (own.some(([k, v]) => !validShape(k, v))) throw new Error("not-a-backup");
  return Object.fromEntries(own);
}

export function restoreBackup(data) {
  if (!rawStorage) throw new Error("no-storage");
  const own = Object.entries(data).filter(([k]) => isBackupKey(k));
  if (own.some(([k, v]) => typeof v !== "string" || !validShape(k, v))) throw new Error("not-a-backup");
  const restored = new Set(own.map(([k]) => k));
  const touched = new Set(restored);
  for (const [k] of own) for (const flag of MIGRATION_FLAGS[k] ?? []) touched.add(flag);
  // Everything is validated; write all of it, or put every key back as it was.
  const snapshot = new Map([...touched].map((k) => [k, rawStorage.getItem(k)]));
  try {
    for (const [k, v] of own) {
      rawStorage.setItem(k, v);
      for (const flag of MIGRATION_FLAGS[k] ?? []) if (!restored.has(flag)) rawStorage.removeItem(flag);
    }
  } catch {
    let rollbackFailed = false;
    for (const [k, v] of snapshot) {
      try { if (v === null) rawStorage.removeItem(k); else rawStorage.setItem(k, v); } catch { rollbackFailed = true; }
    }
    // "restore-partial": the rollback itself failed, so some keys may hold backup values.
    throw new Error(rollbackFailed ? "restore-partial" : "restore-failed");
  }
  return own.length;
}
