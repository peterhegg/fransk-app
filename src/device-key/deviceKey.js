// This phone's personal key to the Worker. It lives in localStorage only, shared by all
// languages (GLOBAL_KEYS in storage-namespace.js): never in a backup (backup.js leaves it
// out both ways), never in a log, never in a URL to the Worker, and never on the screen.
import { DEVICE_KEY_PATTERN } from "./deviceKeyFormat.js";

const STORAGE_KEY = "sprakappen-device-key";
export const DEVICE_KEY_EVENT = "sprakappen:device-key";

// The stored key, or null. Anything that is not a whole key counts as none.
export function getDeviceKey() {
  try {
    const key = localStorage.getItem(STORAGE_KEY);
    return DEVICE_KEY_PATTERN.test(key ?? "") ? key : null;
  } catch { return null; }
}

const changed = () => window.dispatchEvent(new Event(DEVICE_KEY_EVENT));

// True when the key is really stored: full or disabled storage must not look like success.
export function saveDeviceKey(key) {
  if (!DEVICE_KEY_PATTERN.test(key)) return false;
  try { localStorage.setItem(STORAGE_KEY, key); } catch { return false; }
  changed();
  return getDeviceKey() === key;
}

export function removeDeviceKey() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable: then there is no key to remove either */ }
  changed();
}
