// Calls the Worker's /pronounce (Azure scoring) and /pronounce/coach (Claude) routes.
import { proxyFetch } from "../api.js";
import { KEY_REQUIRED } from "../device-key/keyRequired.js";
import { bytesToBase64 } from "./wav.js";
import { activeLocale, DEFAULT_LOCALE } from "./locale.js";

export class PronounceError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

// Errors that mean "scoring is not available right now" → use the old Web Speech flow.
const FALLBACK_CODES = new Set(["azure_unconfigured", "azure_daily_limit", "azure_monthly_limit", "azure_error", "network", "too_large", "language_unsupported", KEY_REQUIRED]);
export const shouldFallBack = (code) => FALLBACK_CODES.has(code);

// `onDiagnostics` (optional) switches on the Worker's debug mode and receives one
// report per call, on success and on failure. A Worker without debug mode just
// ignores the flag; the report then has `worker: null`.
export async function assessPronunciation({ wav, referenceText, signal, onDiagnostics }) {
  const debug = typeof onDiagnostics === "function";
  const startedAt = Date.now();
  const audio = bytesToBase64(wav);
  const language = activeLocale();
  const report = (httpStatus, code, data) => {
    if (!debug) return;
    try {
      onDiagnostics({
        client: { outcome: code ? "error" : "ok", httpStatus, code: code || null, ms: Date.now() - startedAt },
        audio: { wavBytes: wav.length, seconds: Math.round((wav.length - 44) / 320) / 100, base64Chars: audio.length },
        worker: data?.debug && typeof data.debug === "object" ? data.debug : null,
        result: data?.ok && Array.isArray(data.words)
          ? { scores: data.scores, recognized: data.recognized, words: data.words.length, hasPhonemes: !!data.hasPhonemes }
          : null,
      });
    } catch {}
  };

  let res;
  try {
    res = await proxyFetch(debug ? { referenceText, audio, language, debug: true } : { referenceText, audio, language }, { path: "/pronounce", signal, timeoutMs: 28000 });
  } catch (e) {
    // Only the caller's own abort (unmount) is passed on; a timeout is a network failure.
    if (signal?.aborted) throw e;
    report(0, "network", null);
    throw new PronounceError("network", 0);
  }
  let data = null;
  try { data = await res.json(); } catch {}
  // A Worker that predates `language` scores everything as French. It does not
  // echo the language back, so its verdict on another language is thrown away.
  if (language !== DEFAULT_LOCALE && data?.language !== language && (data?.ok || data?.code === "no_speech")) {
    report(res.status, "language_unsupported", data);
    throw new PronounceError("language_unsupported", res.status);
  }
  if (!res.ok || !data?.ok || !Array.isArray(data.words)) {
    // A reply without a `code` did not come from the /pronounce route (e.g. the
    // Worker has not been redeployed yet) → treat as unavailable so the UI falls back.
    const code = data?.code || (res.status === 429 ? "azure_daily_limit" : "azure_error");
    report(res.status, code, data);
    const err = new PronounceError(code, res.status);
    if (typeof data?.recognitionStatus === "string") err.recognitionStatus = data.recognitionStatus;
    throw err;
  }
  report(res.status, null, data);
  delete data.language; // only used for the check above
  if (data.debug) delete data.debug; // diagnostics only; keep the result shape unchanged
  return data;
}

// Best-effort: returns { tips: [{ word, tip }] } or null (the UI then uses its own line).
export async function fetchCoaching({ referenceText, words, level, signal, onDiagnostics }) {
  const startedAt = Date.now();
  const report = (httpStatus, tips) => {
    if (signal?.aborted) return;
    try { onDiagnostics?.({ httpStatus, ms: Date.now() - startedAt, tips }); } catch {}
  };
  try {
    // Only the level goes along: no name or other profile data.
    const res = await proxyFetch({ referenceText, words, level: typeof level === "string" ? level : undefined, language: activeLocale() }, { path: "/pronounce/coach", signal, timeoutMs: 20000 });
    if (!res.ok) { report(res.status, 0); return null; }
    const data = await res.json();
    const ok = Array.isArray(data?.tips);
    report(res.status, ok ? data.tips.length : 0);
    return ok ? data : null;
  } catch { report(0, 0); return null; }
}
