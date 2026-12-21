// A lazy chunk that vanished after an update is fixed by one reload into the new
// build. The reload is counted per build id in sessionStorage, with no timeout:
// a chunk that is missing for another reason fails again in the same build, and
// that must not reload again.
export const PRELOAD_RELOAD_KEY = "fransk-preload-reloaded";

export function shouldReloadForPreloadError(buildId, storage = globalThis.sessionStorage) {
  try {
    if (storage.getItem(PRELOAD_RELOAD_KEY) === String(buildId)) return false;
    storage.setItem(PRELOAD_RELOAD_KEY, String(buildId));
    return true;
  } catch { return false; }
}
