// Every call from the app to the Worker goes through here, so the key is added in one place.
import { PROXY_URL } from "../constants.js";
import { getDeviceKey } from "./deviceKey.js";
import { legacyAppToken } from "./legacyToken.js"; // LEGACY_TOKEN
import { KEY_REQUIRED, isKeyRequired, reportKeyRequired } from "./keyRequired.js";

const credential = () =>
  getDeviceKey() ??
  legacyAppToken() ?? // LEGACY_TOKEN
  null;

const headers = (token) => ({ "Content-Type": "application/json", "X-App-Token": token ?? "" });

// A refused key is not sent again for a while: every try would be refused too, and
// they count against the Worker's limit for refused calls.
const REFUSED_MS = 60_000;
let refused = { token: null, until: 0 };
const recentlyRefused = (token) => token === refused.token && Date.now() < refused.until;

// The Worker's own answer, for a call that is not worth sending.
const refusal = () => new Response(JSON.stringify({ error: "Device key required", code: KEY_REQUIRED }), { status: 401, headers: { "Content-Type": "application/json" } });

// POSTs JSON to a Worker route and resolves to the raw Response. A missing or refused key
// gives a 401 with the code "device_key_required", and the message in DeviceKeyHost.jsx.
export async function workerPost(path, body, { signal, keepalive, background = false } = {}) {
  const token = credential();
  // A build without a Worker has nothing to connect to: the call then fails as any other.
  if (PROXY_URL && (!token || recentlyRefused(token))) {
    reportKeyRequired({ background });
    return refusal();
  }
  const res = await fetch(PROXY_URL + path, { method: "POST", headers: headers(token), body: JSON.stringify(body), signal, keepalive });
  if (res.status === 401 && isKeyRequired(await res.clone().json().catch(() => null))) {
    refused = { token, until: Date.now() + REFUSED_MS };
    // Not when the phone got a new key while this call was under way.
    if (credential() === token) reportKeyRequired({ background });
  }
  return res;
}

// Asks the Worker about one key, stored or not. Resolves to "valid", "rejected",
// "unsupported" (a Worker from before device keys), "rate_limited", "network",
// "not_configured" or "other". Throws only when aborted.
export async function checkDeviceKey(key, signal) {
  if (!PROXY_URL) return "not_configured";
  let answer;
  try {
    const res = await fetch(PROXY_URL.replace(/\/$/, "") + "/device-key", { method: "POST", headers: headers(key), body: "{}", cache: "no-store", signal });
    answer = { status: res.status, body: await res.json().catch(() => null) };
  } catch (e) {
    if (e.name === "AbortError") throw e;
    return "network";
  }
  const { status, body } = answer;
  if (status === 429) return "rate_limited";
  if (status === 200 && body?.valid === true) {
    if (refused.token === key) refused = { token: null, until: 0 };
    return "valid";
  }
  if (body?.deviceKeys === true) return "rejected";
  return [401, 403, 404].includes(status) ? "unsupported" : "other";
}
