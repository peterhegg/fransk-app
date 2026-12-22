import { workerPost } from "./device-key/workerPost.js";
import { KEY_REQUIRED_TEXT, isKeyRequired } from "./device-key/keyRequired.js";

const DEFAULT_TIMEOUT_MS = 45000;

// What the Worker keeps of a general Claude request (MAX_MESSAGES, MAX_CONTENT_LENGTH and
// MAX_SYSTEM_LENGTH in cloudflare-worker.js; a test compares the numbers). It cuts silently,
// so the client cuts first: a long chat must not hit the body size limit (413) and a long
// system prompt must not lose its tail.
export const PROXY_LIMITS = { messages: 20, content: 4000, system: 6000 };

// The same cut the Worker makes, so the request stays small: the last messages, each clipped.
export function fitProxyMessages(body) {
  if (!body || !Array.isArray(body.messages)) return body;
  const messages = body.messages.slice(-PROXY_LIMITS.messages)
    .map(m => (m && typeof m.content === "string" && m.content.length > PROXY_LIMITS.content ? { ...m, content: m.content.slice(0, PROXY_LIMITS.content) } : m));
  return { ...body, messages };
}

// POSTs a Claude request body to the Worker proxy. Returns the raw Response so
// callers keep their own parsing. `path` selects a Worker route (e.g. "/pronounce"). Adds the phone's key (workerPost)
// and a timeout (with the caller's optional AbortSignal honoured) in one place. `background`
// marks a call nobody asked for (see reportKeyRequired).
export function proxyFetch(body, { signal, timeoutMs = DEFAULT_TIMEOUT_MS, path = "", background = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return workerPost(path, path === "" ? fitProxyMessages(body) : body, { signal: controller.signal, background }).finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  });
}

// Shown instead of raw browser/network messages ("Failed to fetch", "HTTP 500: ...").
export const SERVICE_UNREACHABLE_MSG = "Kunne ikke nå tjenesten. Prøv igjen senere.";

// Worker errors are `{ error: "text" }`; Anthropic's own are `{ error: { message } }`.
export function apiErrorText(data, status) {
  const raw = typeof data?.error === "string" ? data.error : data?.error?.message || "";
  const low = raw.toLowerCase();
  if (isKeyRequired(data)) return KEY_REQUIRED_TEXT;
  if (status === 429 || low.includes("budget") || low.includes("daily")) {
    return low.includes("too many")
      ? "For mange forespørsler på kort tid. Vent litt og prøv igjen."
      : "Daglig grense er nådd. Appen åpner igjen ved midnatt (norsk tid).";
  }
  if (status === 403) return "Ingen tilgang til tjenesten. Appen må oppdateres.";
  if (status >= 500) return "Tjenesten er midlertidig nede. Prøv igjen om litt.";
  return "Noe gikk galt. Prøv igjen.";
}
