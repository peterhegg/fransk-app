// Calls the Worker's /pronounce (Azure scoring) and /pronounce/coach (Claude) routes.
import { proxyFetch } from "../api.js";
import { bytesToBase64 } from "./wav.js";

export class PronounceError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

// Errors that mean "scoring is not available right now" → use the old Web Speech flow.
const FALLBACK_CODES = new Set(["azure_unconfigured", "azure_daily_limit", "azure_error", "network", "too_large"]);
export const shouldFallBack = (code) => FALLBACK_CODES.has(code);

export async function assessPronunciation({ wav, referenceText, signal }) {
  let res;
  try {
    res = await proxyFetch({ referenceText, audio: bytesToBase64(wav) }, { path: "/pronounce", signal, timeoutMs: 25000 });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new PronounceError("network", 0);
  }
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok || !data?.ok) {
    const code = data?.code || (res.status === 429 ? "azure_daily_limit" : res.status >= 500 ? "azure_error" : "bad_response");
    throw new PronounceError(code, res.status);
  }
  return data;
}

// Best-effort: returns { summary, tips } or null (the UI then shows built-in tips).
export async function fetchCoaching({ referenceText, words, signal }) {
  try {
    const res = await proxyFetch({ referenceText, words }, { path: "/pronounce/coach", signal, timeoutMs: 20000 });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.tips) ? data : null;
  } catch { return null; }
}
