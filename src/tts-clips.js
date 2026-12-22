// Neural voice clips for listening exercises: fetched through the Worker (/tts, Azure
// text-to-speech), kept on the device in Cache Storage and played from there, so a clip
// costs one request ever and works offline afterwards. Every failure returns null and
// the caller falls back to the device voice (src/tts.js).
import { proxyFetch } from "./api.js";
import { speechLocale } from "./content.js";
import { KEY_REQUIRED } from "./device-key/keyRequired.js";

// Must match TTS_VOICES in cloudflare-worker.js (the Worker falls back to its first voice otherwise).
export const NEURAL_VOICES = {
  "fr-FR": ["fr-FR-HenriNeural", "fr-FR-DeniseNeural", "fr-FR-RemyMultilingualNeural", "fr-FR-VivienneMultilingualNeural"],
};
export const CLIP_CACHE = "tts-clips-v1";
export const MAX_CLIPS = 1500;            // ~25 kB per line → under 40 MB
const FETCH_TIMEOUT_MS = 4000;            // longer than this and the device voice speaks instead
const QUOTA_PAUSE_MS = 60 * 60 * 1000;    // after a quota or setup answer, leave the Worker alone for a while
const ERROR_PAUSE_MS = 60 * 1000;

export const neuralVoices = () => NEURAL_VOICES[speechLocale] || [];
export const hasNeural = () => neuralVoices().length > 0 && typeof caches !== "undefined" && typeof Audio !== "undefined";

// The same text always gets the same voice (one cached clip per line); `shift` picks another
// one on purpose, e.g. a test that wants a voice the learner has not heard on that line.
export function voiceFor(text, shift = 0, voices = neuralVoices()) {
  if (!voices.length) return null;
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return voices[(h + shift) % voices.length];
}

const keyFor = (voice, text) => `/__tts/${voice}/${encodeURIComponent(text)}`;

let pausedUntil = 0;
const inFlight = new Map();
export function resetClipState() { pausedUntil = 0; inFlight.clear(); }

const toBlob = (bytes) => new Blob([bytes], { type: "audio/mpeg" });

async function trim(cache) {
  const keys = await cache.keys();
  // keys() lists oldest first.
  for (const req of keys.slice(0, Math.max(0, keys.length - MAX_CLIPS))) await cache.delete(req);
}

async function fetchClip(cache, key, text, voice) {
  if (Date.now() < pausedUntil || (typeof navigator !== "undefined" && navigator.onLine === false)) return null;
  let res;
  try {
    res = await proxyFetch({ text, voice, language: speechLocale }, { path: "/tts", timeoutMs: FETCH_TIMEOUT_MS, background: true });
  } catch { return null; } // offline or slow: just this clip, no pause
  if (!res.ok || !(res.headers.get("Content-Type") || "").startsWith("audio/")) {
    // A used-up quota, a missing key or an older Worker without the route will not change in a minute;
    // the per-minute limit and upstream hiccups will.
    const code = await res.json().then(d => d?.code, () => null);
    // A 400 is about this one text (too long, invalid): it must not silence every other clip.
    // A missing key can be fixed at any moment, and workerPost.js already holds the calls back.
    if (res.status === 400 || code === "bad_request" || code === KEY_REQUIRED) return null;
    const lasting = code !== "rate_limited" && [429, 503, 403, 404].includes(res.status);
    pausedUntil = Date.now() + (lasting ? QUOTA_PAUSE_MS : ERROR_PAUSE_MS);
    return null;
  }
  const bytes = await res.arrayBuffer();
  if (!bytes.byteLength) return null;
  try {
    await cache.put(key, new Response(bytes, { headers: { "Content-Type": "audio/mpeg" } }));
    await trim(cache);
  } catch { /* storage full or blocked: the clip still plays this once */ }
  return toBlob(bytes);
}

// The clip for `text` in `voice` as a Blob, or null when there is none to be had right now.
export async function getClip(text, voice = voiceFor(text)) {
  if (!hasNeural() || !text || !voice) return null;
  const key = keyFor(voice, text);
  try {
    const cache = await caches.open(CLIP_CACHE);
    const hit = await cache.match(key);
    if (hit) return toBlob(await hit.arrayBuffer());
    if (!inFlight.has(key)) inFlight.set(key, fetchClip(cache, key, text, voice).finally(() => inFlight.delete(key)));
    return await inFlight.get(key);
  } catch { return null; }
}

// Warm the cache for lines that are about to be played. One at a time: the Worker and
// Azure's free tier both limit requests per minute.
export async function prefetchClips(items) {
  for (const item of items || []) {
    const text = typeof item === "string" ? item : item?.text;
    if (text) await getClip(text, (typeof item === "object" && item.voice) || voiceFor(text));
  }
}
