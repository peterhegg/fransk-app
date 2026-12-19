import { rawStorage } from "./storage-namespace.js";
import { isAppKey } from "./storage-keys.js";
import { WORDS_KEY, GRAMMAR_WORDS_KEY } from "./constants.js";
import { PHONETIC_MIGRATION_KEY, GRAMMAR_FIX_KEY, DE_FORM_FIX_KEY } from "./phonetic-migration.js";
import { PAREN_REPAIR_KEY } from "./wordbank/paren-repair.js";

const BACKUP_APP = "sprakappen";
const BACKUP_VERSION = 1;
// Device-level keys that must not travel between devices.
const EXCLUDED_KEYS = new Set(["fransk-widget-uuid", "fransk-widget-links", "fransk-push-enabled"]);

const isExcluded = (k) => EXCLUDED_KEYS.has(k) || k.endsWith("sprakappen-error-log");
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

// Parses and validates a backup file's text. Returns the app's key/value map;
// keys belonging to other apps are dropped.
export function parseBackup(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("invalid-json"); }
  if (!parsed || parsed.app !== BACKUP_APP || typeof parsed.data !== "object" || parsed.data === null || Array.isArray(parsed.data)) {
    throw new Error("not-a-backup");
  }
  const entries = Object.entries(parsed.data);
  if (entries.some(([, v]) => typeof v !== "string")) throw new Error("not-a-backup");
  const own = entries.filter(([k]) => isBackupKey(k));
  if (own.length === 0) throw new Error("no-app-keys");
  return Object.fromEntries(own);
}

export function restoreBackup(data) {
  if (!rawStorage) throw new Error("no-storage");
  const own = Object.entries(data).filter(([k]) => isBackupKey(k));
  if (own.some(([, v]) => typeof v !== "string")) throw new Error("not-a-backup");
  const restored = new Set(own.map(([k]) => k));
  for (const [k, v] of own) {
    rawStorage.setItem(k, v);
    for (const flag of MIGRATION_FLAGS[k] ?? []) if (!restored.has(flag)) rawStorage.removeItem(flag);
  }
  return own.length;
}
