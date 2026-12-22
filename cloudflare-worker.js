// Secrets for access: DEVICE_KEY_<NAME>, one personal key per phone, made by
// `npm run koble-telefon`. When there is at least one, only these open the Worker.
// CLIENT_TOKEN is the old shared token (LEGACY_TOKEN): public in the app's bundle, and
// good only while there is no DEVICE_KEY_*. See docs/enhetsnokkel.md.
import { identifyCaller } from "./src/device-key/deviceAuth.js";

const PROD_ORIGIN = "https://peterhegg.github.io";
const LOCKED_MODEL = "claude-sonnet-5-6";
// Sonnet 4.6 stays allowed: cached app builds still ask for it.
const ALLOWED_MODELS = new Set(["claude-haiku-4-5-20251001", "claude-sonnet-4-6", LOCKED_MODEL]);
// Sonnet 5.6 always thinks, and thinking counts against max_tokens. Low effort
// keeps replies fast; the floor keeps small requests from being cut off.
const LOCKED_MODEL_OPTIONS = { output_config: { effort: "low" } };
const LOCKED_MODEL_MIN_TOKENS = 1000;
const MAX_TOKENS_LIMIT = 3000;
const MAX_MESSAGES = 20;
const MAX_CONTENT_LENGTH = 4000;
const MAX_SYSTEM_LENGTH = 6000;
const RATE_LIMIT_PER_MINUTE = 20;
const DAILY_IP_LIMIT = 200;
const DEFAULT_DAILY_GOAL = 40;              // keep in sync with DEFAULT_DAILY_GOAL in src/constants.js
const MAX_PUSH_SUBSCRIPTIONS = 20;          // one person uses this app: a long list is abuse
const PUSH_SEND_TIMEOUT_MS = 8000;
const WIDGET_OWNER_TTL = 60 * 60 * 24 * 365; // owner posts must outlive the 14 day data record (renewed on every sync)
const MAX_UPSTREAM_BYTES = 1_000_000;       // Anthropic/Azure replies are a few KB; anything larger is refused
const MAX_TTS_AUDIO_BYTES = 2_000_000;      // one clip of at most TTS_MAX_CHARS characters

// USD per token, by model. Unknown models are priced like Sonnet (worst case).
const PRICING = {
  "claude-haiku-4-5-20251001": { input: 1 / 1_000_000, output: 5 / 1_000_000 },
  "claude-sonnet-4-6": { input: 3 / 1_000_000, output: 15 / 1_000_000 },
  "claude-sonnet-5-6": { input: 2 / 1_000_000, output: 10 / 1_000_000 },
};
const DEFAULT_PRICING = PRICING["claude-sonnet-4-6"];
const UPSTREAM_TIMEOUT_MS = 25000;
const DAILY_BUDGET_USD = 1.00;

// Pronunciation assessment (Azure Speech short-audio REST API).
const COACH_MODEL = "claude-haiku-4-5-20251001";
const MAX_BODY_BYTES = 1_100_000;           // all POST bodies; sized for a base64 WAV of MAX_AUDIO_SECONDS
const PRONOUNCE_RATE_PER_MINUTE = 30;       // own bucket: fast word drills must not eat the Claude bucket
const MAX_AUDIO_SECONDS = 20;               // 16 kHz mono 16-bit = 32 KB/s
const MIN_AUDIO_SECONDS = 0.3;
const MAX_REFERENCE_CHARS = 300;
const AZURE_DAILY_SECONDS = 1800;           // own daily cap, separate from the Claude budget
const AZURE_DAILY_CALLS = 400;
// Monthly cap on audio sent to Azure. 4.5 h is a safety margin under the free
// F0 tier's 5 audio hours per month (assumed, not checked against the Azure
// portal). Change this one value if the tier or the margin changes.
const AZURE_MONTHLY_SECONDS = 4.5 * 3600;
const AZURE_TIMEOUT_MS = 12000;             // x2 attempts stays under the client's 28 s timeout

// Allowed `language` values on /pronounce and /pronounce/coach → Azure locale.
// Azure Pronunciation Assessment has no de-CH model, so Swiss German is scored
// as de-DE. An absent value means French (app builds that predate the field).
const DEFAULT_PRONOUNCE_LANGUAGE = "fr-FR";
const AZURE_LOCALES = { "fr-FR": "fr-FR", "de-CH": "de-DE" };

// The allowlisted language, or null for anything else. Rejecting unknown values
// is safer than falling back to French: that would spend Azure quota and hand
// back scores for the wrong language.
function pronounceLanguage(body) {
  const value = body?.language === undefined ? DEFAULT_PRONOUNCE_LANGUAGE : body.language;
  return typeof value === "string" && Object.hasOwn(AZURE_LOCALES, value) ? value : null;
}

// Swiss Standard German never uses ß, whatever Azure or Claude send back.
const swissSpelling = (text) => text.replace(/ß/g, "ss").replace(/ẞ/g, "SS");

const VOICE_SYSTEM = `Tu es un partenaire de conversation française chaleureux et encourageant.
Mène une conversation naturelle et fluide entièrement en français.
Garde tes réponses à 2-4 phrases pour que la conversation reste dynamique.
Pose des questions de suivi pour maintenir le dialogue.

Adapte ta complexité au niveau apparent de l'utilisateur :
- Beaucoup d'erreurs + vocabulaire simple → utilise le présent, des mots courants
- Erreurs occasionnelles + temps mélangés → introduis le subjonctif et des expressions idiomatiques naturellement
- Structures complexes + peu d'erreurs → réponds de même, utilise un vocabulaire nuancé

Si le dernier message de l'utilisateur contenait une erreur de grammaire ou de vocabulaire, inclus une correction.
Ne corrige qu'une seule erreur, la plus importante. Sois bref et bienveillant.
Écris le champ explanation en norvégien (bokmål), avec une ou deux phrases courtes et simples.
Si le message était correct, mets correction à null.

Réponds UNIQUEMENT avec du JSON valide, sans markdown :
{"reply":"ta réponse en français","correction":{"original":"la partie incorrecte","corrected":"la version correcte","explanation":"kort forklaring på norsk"}}
ou si aucune correction :
{"reply":"ta réponse en français","correction":null}`;

const VOICE_SYSTEM_DE = `Du bist ein warmherziger, ermutigender Gesprächspartner für Schweizer Hochdeutsch.
Führe ein natürliches, flüssiges Gespräch ganz auf Deutsch (Schweizer Hochdeutsch, immer "ss" statt "ß").
Halte deine Antworten bei 2-4 kurzen Sätzen, damit das Gespräch lebendig bleibt.
Stelle Anschlussfragen, um den Dialog am Laufen zu halten.

Passe deine Komplexität dem erkennbaren Niveau des Lernenden an:
- Viele Fehler + einfacher Wortschatz → Präsens, häufige Wörter, kurze Sätze
- Gelegentliche Fehler + gemischte Zeiten → führe Perfekt und natürliche Redewendungen ein
- Komplexe Strukturen + wenige Fehler → antworte ebenso und nutze nuancierten Wortschatz

Wenn die letzte Nachricht des Lernenden einen Grammatik- oder Wortschatzfehler enthielt, gib eine Korrektur an.
Korrigiere nur einen einzigen Fehler, den wichtigsten. Sei kurz und freundlich.
Schreibe das Feld explanation auf Norwegisch (Bokmål), in ein oder zwei kurzen, einfachen Sätzen.
War die Nachricht korrekt, setze correction auf null.

Antworte NUR mit gültigem JSON, ohne Markdown:
{"reply":"deine Antwort auf Deutsch","correction":{"original":"der falsche Teil","corrected":"die richtige Version","explanation":"kort forklaring på norsk"}}
oder wenn keine Korrektur nötig ist:
{"reply":"deine Antwort auf Deutsch","correction":null}`;

const VOICE_SYSTEMS = { fr: VOICE_SYSTEM, "de-CH": VOICE_SYSTEM_DE };

// Oslo-local calendar date, not UTC — otherwise the daily budget/IP limit
// resets at 01:00-02:00 Norwegian time instead of local midnight.
function osloDateStr(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(date);
}

function todayKey() {
  return `budget:${osloDateStr()}`;
}

// KV reads can throw (quota, outage). Treat that as "no value" so a KV problem
// degrades limits instead of turning every request into a 500.
async function kvGet(env, key) {
  try { return await env.RATE_LIMIT_KV.get(key); } catch { return null; }
}

// Per-isolate copies of the daily and monthly totals kept in KV (Claude budget,
// calls per IP, Azure usage). KV stays the shared count while it works. Once its
// daily quota is used up, reads return nothing and writes throw: without these
// copies every cap would then read as "nothing spent" and stay open all day.
// A copy only knows what this isolate has seen or spent itself, so it can be
// lower than the true total, never higher: it cannot block a call too early.
const MEMORY_LIMIT_MAX_KEYS = 10000;
const sharedTotals = new Map(); // budget and Azure: a handful of keys, never dropped under load
const ipDayTotals = new Map();  // "daily:<ip>:<date>": one key per client and day
// Takes in the total last read from KV, adds this isolate's own use, returns the new total.
function memoryTotal(map, key, seen = 0, add = 0) {
  const total = Math.max(map.get(key) || 0, seen > 0 ? seen : 0) + add;
  if (!map.has(key) && map.size >= MEMORY_LIMIT_MAX_KEYS) map.clear();
  map.set(key, total);
  return total;
}
// Drops the totals of earlier days and months.
function pruneSharedTotals(date) {
  if (sharedTotals.size <= 16) return;
  const months = [`azure-month:${date.slice(0, 7)}`, `tts-month:${date.slice(0, 7)}`];
  for (const key of sharedTotals.keys()) if (!key.includes(date) && !months.some((m) => key.startsWith(m))) sharedTotals.delete(key);
}

// The daily budget is a soft cap: the check runs before the call and the cost is
// booked after the answer (recordCost), so calls already in flight when the budget
// runs out still finish, and two isolates can overwrite each other's KV update.
// Worst case per call is about $0.13 (see unbilledAttemptTokens); a hard cap needs
// an atomic counter (Durable Object), which this Worker does not have.
async function checkBudget(env) {
  const key = todayKey();
  const spent = parseFloat((await kvGet(env, key)) || "0");
  // An unreadable value in KV is NaN here and still blocks, as before.
  return Math.max(spent, memoryTotal(sharedTotals, key, spent)) < DAILY_BUDGET_USD;
}

async function recordCost(env, model, inputTokens, outputTokens) {
  const key = todayKey();
  const price = PRICING[model] || DEFAULT_PRICING;
  const cost = inputTokens * price.input + outputTokens * price.output;
  // Counted in memory before the first await, so the next call already sees it.
  const inMemory = memoryTotal(sharedTotals, key, 0, cost);
  pruneSharedTotals(osloDateStr());
  const spent = parseFloat((await kvGet(env, key)) || "0");
  const total = Math.max(spent + cost, inMemory);
  memoryTotal(sharedTotals, key, total);
  // KV's free-tier daily write quota can be exhausted by normal traffic — a
  // put() failure here must not crash the response that already succeeded.
  try { await env.RATE_LIMIT_KV.put(key, String(total), { expirationTtl: 90000 }); } catch {}
}

// Per-isolate, per-minute limit that never touches KV. It guards the routes
// that write to KV before any KV-based limit runs (so floods can't burn the KV
// quota), and backs up the KV limits, which fail open once that quota is gone.
const PUSH_WIDGET_RATE_PER_MINUTE = 30;
const WIDGET_READ_RATE_PER_MINUTE = 60;
const AUTH_FAIL_RATE_PER_MINUTE = 20;       // calls without a good key; a good key is never held back by it
const memoryCounts = new Map();
export function resetMemoryLimits() { memoryCounts.clear(); sharedTotals.clear(); ipDayTotals.clear(); }
function memoryAllow(prefix, ip, limit) {
  const key = `${prefix}:${ip}:${Math.floor(Date.now() / 60000)}`;
  const count = memoryCounts.get(key) || 0;
  if (count >= limit) return false;
  if (!memoryCounts.has(key) && memoryCounts.size >= MEMORY_LIMIT_MAX_KEYS) memoryCounts.clear();
  memoryCounts.set(key, count + 1);
  return true;
}

// One bucket per IP per minute. A fixed window (unlike a TTL refreshed on every
// request) resets on schedule even under steady use.
async function checkRateLimit(env, ip, prefix = "rl", limit = RATE_LIMIT_PER_MINUTE) {
  if (!memoryAllow(prefix, ip, limit)) return false;
  const key = `${prefix}:${ip}:${Math.floor(Date.now() / 60000)}`;
  const count = parseInt((await kvGet(env, key)) || "0");
  if (count >= limit) return false;
  // If the KV write quota is exhausted, fail open (allow the request)
  // instead of throwing and turning every call into a CORS-less 500.
  try { await env.RATE_LIMIT_KV.put(key, String(count + 1), { expirationTtl: 120 }); } catch {}
  return true;
}

async function checkDailyIPLimit(env, ip) {
  const date = osloDateStr();
  const key = `daily:${ip}:${date}`;
  // Yesterday's counts are of no use: start the day with an empty map.
  if (ipDayTotals.size && !ipDayTotals.keys().next().value.endsWith(date)) ipDayTotals.clear();
  const inMemory = memoryTotal(ipDayTotals, key);
  const count = Math.max(parseInt((await kvGet(env, key)) || "0"), inMemory);
  if (count >= DAILY_IP_LIMIT) return false;
  memoryTotal(ipDayTotals, key, count, 1);
  try { await env.RATE_LIMIT_KV.put(key, String(count + 1), { expirationTtl: 90000 }); } catch {}
  return true;
}

// IPv6 clients can rotate freely inside their /64, so key limits on the prefix.
// Shortened ("::") addresses are expanded first, so each gets the prefix it really has.
// Groups are not padded: full addresses keep the key they had before.
export function clientKey(ip) {
  if (!ip.includes(":")) return ip;
  // IPv4-mapped (::ffff:a.b.c.d) is a single IPv4 client; loopback gets its own bucket.
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) return mapped[1];
  if (ip === "::1") return "::1";
  const groups = ipv6Groups(ip);
  return groups ? groups.slice(0, 4).map((g) => g.toString(16)).join(":") : ip.split(":").slice(0, 4).join(":");
}

// The 8 groups of an IPv6 address as numbers, or null when it is not valid.
function ipv6Groups(ip) {
  let text = ip.split("%")[0];
  const v4 = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number);
    if ([a, b, c, d].some((n) => n > 255)) return null;
    text = `${text.slice(0, v4.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const parse = (part) => (part === "" ? [] : part.split(":"));
  const head = parse(halves[0]);
  const tail = halves.length === 2 ? parse(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const all = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  if (all.some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return null;
  return all.map((g) => parseInt(g, 16));
}

// The messages the API accepts: no empty turns, and the first one from the user
// (a history cut with slice() can start on an assistant turn, which the API rejects).
export function normalizeMessages(list) {
  const out = list.filter((m) => m.content);
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

const isStr = (v) => typeof v === "string" && v.trim() !== "";
// The model's correction, or null unless all three parts are real strings.
function cleanCorrection(c) {
  if (!c || typeof c !== "object" || !isStr(c.original) || !isStr(c.corrected) || !isStr(c.explanation)) return null;
  return { original: c.original.slice(0, 300), corrected: c.corrected.slice(0, 300), explanation: c.explanation.slice(0, 300) };
}

// An attempt that times out or drops gives no usage numbers, but the request was
// sent and may be billed (assumed: at least the input, and the output written
// before the cut). It is counted at its highest possible cost, so calls built to
// time out cannot spend past the daily budget unseen. About 3 characters per
// token is a high guess for French, German and Norwegian text.
function unbilledAttemptTokens(payload) {
  const chars = (typeof payload.system === "string" ? payload.system.length : 0)
    + (Array.isArray(payload.messages) ? payload.messages : []).reduce((n, m) => n + (typeof m?.content === "string" ? m.content.length : 0), 0);
  return { input: Math.ceil(chars / 3), output: payload.max_tokens > 0 ? payload.max_tokens : 0 };
}

// Anthropic call with a timeout and at most one retry (two attempts in all), on a
// network error/timeout or on overload/5xx.
async function callAnthropic(env, payload, ctx) {
  const attempt = () => fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  }).catch((e) => {
    const { input, output } = unbilledAttemptTokens(payload);
    const counted = recordCost(env, payload.model, input, output);
    if (ctx?.waitUntil) ctx.waitUntil(counted); else counted.catch(() => {});
    throw e;
  });
  let res;
  try {
    res = await attempt();
  } catch {
    // network error or timeout → single retry
    return attempt();
  }
  if (res.status === 529 || res.status === 503 || res.status === 502) {
    await new Promise(r => setTimeout(r, 600));
    try { res = await attempt(); } catch { /* keep the first answer */ }
  }
  return res;
}

async function handleVoice(body, env, ctx, corsHeaders) {
  const { history, userMessage, language } = body;

  if (!userMessage || typeof userMessage !== "string" || !userMessage.trim()) {
    return new Response("Bad Request", { status: 400, headers: corsHeaders });
  }

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-18)
        .filter(m => m && typeof m === "object")
        .map(m => ({
          role: m.role === "user" ? "user" : "assistant",
          content: typeof m.content === "string" ? m.content.slice(0, 500) : "",
        }))
    : [];

  const messages = normalizeMessages([
    ...safeHistory,
    { role: "user", content: userMessage.trim().slice(0, 500) },
  ]);

  let response;
  try {
    response = await callAnthropic(env, {
      model: LOCKED_MODEL,
      max_tokens: LOCKED_MODEL_MIN_TOKENS,
      ...LOCKED_MODEL_OPTIONS,
      system: Object.hasOwn(VOICE_SYSTEMS, language) ? VOICE_SYSTEMS[language] : VOICE_SYSTEM,
      messages,
    }, ctx);
  } catch {
    return new Response(JSON.stringify({ error: "Service unavailable" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (!response.ok) {
    const errBody = await readUpstreamText(response).catch(() => "");
    console.error(`Anthropic error ${response.status}:`, errBody.slice(0, 500));
    return new Response(JSON.stringify({ error: "Upstream error" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let data;
  try {
    data = await readUpstreamJson(response);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid upstream response" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (data.usage) {
    ctx.waitUntil(recordCost(env, LOCKED_MODEL, data.usage.input_tokens ?? 0, data.usage.output_tokens ?? 0));
  }

  // A thinking block may come first: take the text block, wherever it is.
  const textBlock = Array.isArray(data.content) ? data.content.find(b => b?.type === "text") : null;
  const rawText = typeof textBlock?.text === "string" ? textBlock.text : "";
  let reply = null;
  let correction = null;

  try {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (isStr(parsed.reply)) {
        reply = parsed.reply;
        correction = cleanCorrection(parsed.correction);
      }
    }
  } catch {
    // not valid JSON: handled below
  }
  if (reply === null) {
    // The model should have answered in JSON: cut-off or malformed JSON must not reach the
    // learner as raw text. Plain text that merely starts with "[" (e.g. "[Pierre] ...") is fine.
    if (/^\s*\{|"reply"\s*:/.test(rawText)) {
      return new Response(JSON.stringify({ error: "Invalid upstream response" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    reply = rawText;
  }

  return new Response(JSON.stringify({ reply, correction }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ── Pronunciation assessment ─────────────────────────────────────────────

const jsonResponse = (obj, status, corsHeaders, extra = {}) => new Response(JSON.stringify(obj), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json", ...extra },
});

// Parses a RIFF/WAVE buffer; returns { ok, durationSec } for 16 kHz mono 16-bit PCM only.
function inspectWav(bytes) {
  const bad = { ok: false, durationSec: 0 };
  if (bytes.length < 44) return bad;
  const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return bad;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  let fmt = null;
  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt " && offset + 24 <= bytes.length) {
      fmt = {
        format: view.getUint16(offset + 8, true),
        channels: view.getUint16(offset + 10, true),
        rate: view.getUint32(offset + 12, true),
        bits: view.getUint16(offset + 22, true),
      };
    } else if (id === "data") {
      if (!fmt || fmt.format !== 1 || fmt.channels !== 1 || fmt.rate !== 16000 || fmt.bits !== 16) return bad;
      // Use the bytes actually present, not the declared chunk size: a header
      // that understates its size must not shrink the duration we bill and cap on.
      const available = bytes.length - (offset + 8);
      return { ok: true, durationSec: available / 32000 };
    }
    offset += 8 + size + (size % 2);
  }
  return bad;
}

function decodeBase64(b64) {
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
}

// Azure usage counters in KV, both "calls,seconds" and both on Oslo time:
//   azure:<YYYY-MM-DD>        per day   (TTL ~25 h)
//   azure-month:<YYYY-MM>     per month (TTL ~35 days)
// This is the Worker's own count of what it sent, not Azure's billing meter.
const AZURE_DAY_TTL = 90000;
const AZURE_MONTH_TTL = 35 * 86400;

const parseCounter = (raw) => {
  const [calls, seconds] = String(raw || "0,0").split(",").map(Number);
  return { calls: calls > 0 ? calls : 0, seconds: seconds > 0 ? seconds : 0 };
};

// The keys are fixed when the usage is read, so a request that crosses
// midnight still writes back to the day and month it was counted against.
async function readAzureUsage(env) {
  const date = osloDateStr();
  const dayKey = `azure:${date}`;
  const monthKey = `azure-month:${date.slice(0, 7)}`;
  const [dayRaw, monthRaw] = await Promise.all([kvGet(env, dayKey), kvGet(env, monthKey)]);
  const day = parseCounter(dayRaw);
  // No month counter yet (first call of the month, or first call after this
  // counter was introduced): today's count is all of this month we know about.
  const month = monthRaw ? parseCounter(monthRaw) : { ...day };
  pruneSharedTotals(date);
  azureTotal(dayKey, day);
  azureTotal(monthKey, month);
  return { dayKey, monthKey, day, month };
}

// Brings a counter read from KV and this isolate's own copy up to the higher of
// the two, plus what is added now (see memoryTotal).
function azureTotal(key, counter, calls = 0, seconds = 0) {
  counter.calls = memoryTotal(sharedTotals, `${key}:calls`, counter.calls, calls);
  counter.seconds = memoryTotal(sharedTotals, `${key}:seconds`, counter.seconds, seconds);
}

async function addAzureUsage(env, usage, calls, seconds) {
  azureTotal(usage.dayKey, usage.day, calls, seconds);
  azureTotal(usage.monthKey, usage.month, calls, seconds);
  const put = (key, c, ttl) => env.RATE_LIMIT_KV.put(key, `${c.calls},${c.seconds.toFixed(2)}`, { expirationTtl: ttl });
  try {
    await Promise.all([put(usage.dayKey, usage.day, AZURE_DAY_TTL), put(usage.monthKey, usage.month, AZURE_MONTH_TTL)]);
  } catch {}
}

// POST /pronounce/usage → what the app's usage meter shows. Counts and limits only.
async function handlePronounceUsage(env, corsHeaders) {
  const { day, month } = await readAzureUsage(env);
  const round = (n) => Math.round(n * 10) / 10;
  return jsonResponse({
    today: { calls: day.calls, seconds: round(day.seconds), callsLimit: AZURE_DAILY_CALLS, secondsLimit: AZURE_DAILY_SECONDS },
    month: { calls: month.calls, seconds: round(month.seconds), secondsLimit: AZURE_MONTHLY_SECONDS },
  }, 200, corsHeaders);
}

// ── Neural speech for listening exercises (Azure text-to-speech) ─────────────
// Same Azure Speech resource and key as /pronounce, another endpoint. The app
// keeps every clip on the device, so one text in one voice is normally fetched
// once. Not verified against real Azure yet (built against mocked responses).
const TTS_MAX_CHARS = 400;
const TTS_RATE_PER_MINUTE = 18;             // the free F0 tier takes 20 requests per minute
const TTS_DAILY_CALLS = 600;
const TTS_DAILY_CHARS = 20000;
// 0.45 M is a safety margin under the free F0 tier's 0.5 M neural characters
// per month (tier assumed, not checked against the Azure portal).
const TTS_MONTHLY_CHARS = 450000;
const TTS_TIMEOUT_MS = 10000;
const TTS_FORMAT = "audio-24khz-48kbitrate-mono-mp3";
// Allowed `language` values on /tts → the voices the app may ask for. The first
// one is used when the request names none, or one that is not listed.
const TTS_VOICES = {
  "fr-FR": ["fr-FR-HenriNeural", "fr-FR-DeniseNeural", "fr-FR-RemyMultilingualNeural", "fr-FR-VivienneMultilingualNeural"],
};

const xmlEscape = (text) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));

// Counters in KV, "calls,chars", on Oslo time: tts:<YYYY-MM-DD> and tts-month:<YYYY-MM>.
async function readTtsUsage(env) {
  const date = osloDateStr();
  const dayKey = `tts:${date}`;
  const monthKey = `tts-month:${date.slice(0, 7)}`;
  const [dayRaw, monthRaw] = await Promise.all([kvGet(env, dayKey), kvGet(env, monthKey)]);
  const read = (raw) => { const c = parseCounter(raw); return { calls: c.calls, chars: c.seconds }; };
  const day = read(dayRaw);
  const usage = { dayKey, monthKey, day, month: monthRaw ? read(monthRaw) : { ...day } };
  pruneSharedTotals(date);
  ttsTotal(dayKey, usage.day);
  ttsTotal(monthKey, usage.month);
  return usage;
}

// Like azureTotal: the higher of KV and this isolate's own count, so the caps still
// hold when KV reads fail or its write quota is used up.
function ttsTotal(key, counter, calls = 0, chars = 0) {
  counter.calls = memoryTotal(sharedTotals, `${key}:calls`, counter.calls, calls);
  counter.chars = memoryTotal(sharedTotals, `${key}:chars`, counter.chars, chars);
}

async function addTtsUsage(env, usage, chars) {
  ttsTotal(usage.dayKey, usage.day, 1, chars);
  ttsTotal(usage.monthKey, usage.month, 1, chars);
  const put = (key, c, ttl) => env.RATE_LIMIT_KV.put(key, `${c.calls},${c.chars}`, { expirationTtl: ttl });
  try {
    await Promise.all([put(usage.dayKey, usage.day, AZURE_DAY_TTL), put(usage.monthKey, usage.month, AZURE_MONTH_TTL)]);
  } catch {}
}

// POST /tts { text, voice?, language? } → MP3 bytes. Errors are JSON `{ error, code }`
// so the app can fall back to the device voice.
async function handleTts(body, env, corsHeaders) {
  const err = (status, code, msg, extra) => jsonResponse({ error: msg, code }, status, corsHeaders, extra);

  if (!env.AZURE_SPEECH_KEY || !/^[a-z0-9]{3,30}$/.test(env.AZURE_SPEECH_REGION || "")) {
    return err(503, "tts_unconfigured", "Speech is not configured");
  }
  const language = body.language === undefined ? "fr-FR" : body.language;
  if (typeof language !== "string" || !Object.hasOwn(TTS_VOICES, language)) return err(400, "bad_request", "Unsupported language");
  // Control characters are not valid in XML 1.0, escaped or not.
  // eslint-disable-next-line no-control-regex
  const text = typeof body.text === "string" ? body.text.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "";
  if (!text || text.length > TTS_MAX_CHARS) return err(400, "bad_request", "Invalid text");
  const voices = TTS_VOICES[language];
  const voice = voices.includes(body.voice) ? body.voice : voices[0];

  const usage = await readTtsUsage(env);
  if (usage.month.chars + text.length > TTS_MONTHLY_CHARS) {
    return err(429, "tts_monthly_limit", "Monthly speech quota used.", { "Retry-After": "86400" });
  }
  if (usage.day.calls >= TTS_DAILY_CALLS || usage.day.chars + text.length > TTS_DAILY_CHARS) {
    return err(429, "tts_daily_limit", "Daily speech limit reached.", { "Retry-After": "86400" });
  }

  const ssml = `<speak version='1.0' xml:lang='${language}'><voice name='${voice}'>${xmlEscape(text)}</voice></speak>`;
  let res = null;
  try {
    res = await fetch(`https://${env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": env.AZURE_SPEECH_KEY,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": TTS_FORMAT,
        "User-Agent": "language-app-worker",
      },
      body: ssml,
      signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
    });
  } catch {}
  const audio = res?.ok ? await readUpstreamBytes(res, MAX_TTS_AUDIO_BYTES).catch(() => null) : null;
  // Every attempt counts as a call, so a failing upstream cannot be hammered; characters only when Azure made the clip.
  await addTtsUsage(env, usage, audio?.byteLength ? text.length : 0);
  if (!res) return err(502, "tts_error", "Service unavailable");
  if (!res.ok) {
    console.error(`Azure TTS error ${res.status}`);
    // 401/403 = bad key/region; surface as unconfigured so the app falls back quietly.
    return res.status === 401 || res.status === 403
      ? err(503, "tts_unconfigured", "Speech is not configured")
      : err(502, "tts_error", "Upstream error");
  }
  if (!audio?.byteLength) return err(502, "tts_error", "Empty upstream response");
  return new Response(audio, { status: 200, headers: { ...corsHeaders, "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
}

// Header value for the `Pronunciation-Assessment` request header (base64 JSON).
const ASSESSMENT_PARAMS = {
  GradingSystem: "HundredMark",
  Granularity: "Phoneme", // fr-FR may return word data only; the response parser tolerates both
  Dimension: "Comprehensive",
  EnableMiscue: true,
};

function pronunciationHeader(referenceText, overrides) {
  const params = { ReferenceText: referenceText, ...ASSESSMENT_PARAMS, ...overrides };
  const bytes = new TextEncoder().encode(JSON.stringify(params));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

const num = (v) => (typeof v === "number" && isFinite(v) ? Math.round(v * 10) / 10 : null);

// Azure NBest[0] → the compact shape the client uses.
function normalizeAssessment(data, durationSec) {
  const best = data?.NBest?.[0];
  if (!best) return null;
  const pa = best.PronunciationAssessment || best; // scores are top-level in the short-audio API
  const words = (Array.isArray(best.Words) ? best.Words : []).slice(0, 80).map(w => {
    const wpa = w.PronunciationAssessment || w;
    const phonemes = (Array.isArray(w.Phonemes) ? w.Phonemes : []).slice(0, 40)
      .map(p => ({ ph: String(p.Phoneme || "").slice(0, 12), accuracy: num((p.PronunciationAssessment || p).AccuracyScore) }))
      .filter(p => p.ph);
    // Azure offsets are 100-ns ticks; the client wants seconds to replay one word.
    const secs = (t) => (typeof t === "number" && isFinite(t) ? Math.round(t / 1e5) / 100 : null);
    return {
      word: String(w.Word || "").slice(0, 60),
      accuracy: num(wpa.AccuracyScore),
      error: String(wpa.ErrorType || "None").slice(0, 30),
      phonemes: phonemes.length ? phonemes : null,
      start: secs(w.Offset),
      dur: secs(w.Duration),
    };
  }).filter(w => w.word);
  const pron = num(pa.PronScore);
  if (pron === null && !words.length) return null;
  return {
    recognized: String(best.Display || best.Lexical || data.DisplayText || "").slice(0, 600),
    scores: { pron, accuracy: num(pa.AccuracyScore), fluency: num(pa.FluencyScore), completeness: num(pa.CompletenessScore) },
    words,
    hasPhonemes: words.some(w => w.phonemes),
    durationSec: Math.round(durationSec * 10) / 10,
  };
}

// `meta` (optional) receives the number of attempts made.
async function callAzure(env, locale, wavBytes, referenceText, overrides, meta = {}, mode = "conversation") {
  meta.attempts = 0;
  const url = `https://${env.AZURE_SPEECH_REGION}.stt.speech.microsoft.com/speech/recognition/${mode}/cognitiveservices/v1?language=${locale}&format=detailed`;
  const attempt = () => (meta.attempts++, fetch(url, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": env.AZURE_SPEECH_KEY,
      "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
      "Accept": "application/json",
      "Pronunciation-Assessment": pronunciationHeader(referenceText, overrides),
    },
    body: wavBytes,
    signal: AbortSignal.timeout(AZURE_TIMEOUT_MS),
  }));
  try {
    const res = await attempt();
    if (res.status >= 500) { await new Promise(r => setTimeout(r, 400)); return await attempt(); }
    return res;
  } catch {
    return attempt();
  }
}

// Free recognition decides what was "said"; with EnableMiscue, a reference word
// the recognizer heard as something else (Norwegian «train» → "trin", an
// English-sounding take, a quick word) becomes an Omission scored 0, or the
// whole take comes back NoMatch. Single words are therefore always scored
// against the reference (miscue off, "interactive" mode for short utterances),
// and a sentence that comes back NoMatch or with every word omitted is tried
// once more the same way.
const isSingleWord = (text) => !/\s/.test(text.trim());
const SCORE_AGAINST_REFERENCE = { EnableMiscue: false };

function missedEverything(data) {
  if (data?.RecognitionStatus && data.RecognitionStatus !== "Success") return true;
  const words = data?.NBest?.[0]?.Words;
  if (!Array.isArray(words) || !words.length) return true;
  return words.every(w => (w.PronunciationAssessment || w).ErrorType === "Omission"
    || (w.PronunciationAssessment || w).ErrorType === "Insertion");
}

// ── Debug mode (`debug: true` in the /pronounce body) ────────────────────────
// Adds a `debug` object to the normal reply so the in-app diagnostics panel can
// show what Azure really returned. Only response bodies, statuses and timings
// are included: never the key, request headers or other secrets.

// Bounded copy of an arbitrary JSON value: short strings, short arrays, limited depth.
function trimDeep(value, depth = 0) {
  if (typeof value === "string") return value.length > 80 ? `${value.slice(0, 80)}…` : value;
  if (value === null || typeof value !== "object") return value;
  if (depth >= 7) return "…";
  if (Array.isArray(value)) {
    const out = value.slice(0, 8).map(v => trimDeep(v, depth + 1));
    if (value.length > 8) out.push(`… +${value.length - 8} more`);
    return out;
  }
  return Object.fromEntries(Object.entries(value).slice(0, 30).map(([k, v]) => [k, trimDeep(v, depth + 1)]));
}

// What the raw Azure JSON actually contains, as plain facts the panel can show.
function inspectAzureJson(data) {
  const best = data?.NBest?.[0];
  const words = Array.isArray(best?.Words) ? best.Words : [];
  const withPhonemes = words.filter(w => Array.isArray(w.Phonemes) && w.Phonemes.length);
  const phonemes = withPhonemes.flatMap(w => w.Phonemes);
  const errorTypes = [...new Set(words.map(w => (w.PronunciationAssessment || w).ErrorType).filter(Boolean))];
  const keys = (o) => (o && typeof o === "object" ? Object.keys(o).slice(0, 30) : null);
  return {
    recognitionStatus: data?.RecognitionStatus ?? null,
    topKeys: keys(data),
    nbestKeys: keys(best),
    wordKeys: keys(words[0]),
    phonemeKeys: keys(phonemes[0]),
    scoresAt: !best ? null : best.PronunciationAssessment ? "NBest[0].PronunciationAssessment" : typeof best.PronScore === "number" ? "NBest[0]" : "missing",
    words: words.length,
    wordsWithPhonemes: withPhonemes.length,
    phonemes: phonemes.length,
    phonemesWithName: phonemes.filter(p => typeof p.Phoneme === "string" && p.Phoneme).length,
    phonemesWithScore: phonemes.filter(p => typeof (p.PronunciationAssessment || p).AccuracyScore === "number").length,
    wordsWithSyllables: words.filter(w => Array.isArray(w.Syllables) && w.Syllables.length).length,
    wordsWithOffsets: words.filter(w => typeof w.Offset === "number" && typeof w.Duration === "number").length,
    errorTypes,
  };
}

// Debug only: when Azure rejects the full request (400), find out which
// parameter it objects to by retrying with simpler ones.
const DEBUG_PROBES = [
  { label: "without EnableMiscue", overrides: { EnableMiscue: undefined }, accepted: { phonemeGranularity: true, enableMiscue: false } },
  { label: "Granularity Word", overrides: { Granularity: "Word" }, accepted: { phonemeGranularity: false, enableMiscue: true } },
  { label: "Granularity Word, without EnableMiscue", overrides: { Granularity: "Word", EnableMiscue: undefined }, accepted: { phonemeGranularity: false, enableMiscue: false } },
];

async function handlePronounce(body, env, corsHeaders) {
  const startedAt = Date.now();
  const language = pronounceLanguage(body);
  const locale = language && AZURE_LOCALES[language];
  const dbg = body?.debug === true
    ? { version: 1, sent: { language: locale, region: null, ...ASSESSMENT_PARAMS }, azure: null, probes: [], audio: null }
    : null;
  const reply = (payload, status, extra) => {
    if (dbg) dbg.workerMs = Date.now() - startedAt;
    // Non-French replies name the language, so the app can tell that this Worker
    // really scored in it. French replies are unchanged.
    const tagged = language && language !== DEFAULT_PRONOUNCE_LANGUAGE ? { ...payload, language } : payload;
    return jsonResponse(dbg ? { ...tagged, debug: dbg } : tagged, status, corsHeaders, extra);
  };
  const err = (status, code, msg, extra) => reply({ error: msg, code }, status, extra);

  if (!env.AZURE_SPEECH_KEY || !/^[a-z0-9]{3,30}$/.test(env.AZURE_SPEECH_REGION || "")) {
    return err(503, "azure_unconfigured", "Pronunciation scoring is not configured");
  }

  if (!language) return err(400, "bad_request", "Unsupported language");

  const referenceText = typeof body?.referenceText === "string" ? body.referenceText.trim() : "";
  if (!referenceText || referenceText.length > MAX_REFERENCE_CHARS) {
    return err(400, "bad_request", "Invalid referenceText");
  }
  if (typeof body.audio !== "string" || !body.audio) return err(400, "bad_request", "Missing audio");

  const wav = decodeBase64(body.audio);
  const info = wav ? inspectWav(wav) : { ok: false, durationSec: 0 };
  if (dbg) {
    dbg.audio = { bytes: wav ? wav.length : 0, seconds: Math.round((info.durationSec || 0) * 100) / 100, validWav: info.ok };
    dbg.sent.region = env.AZURE_SPEECH_REGION;
  }
  if (!info.ok) return err(400, "audio_invalid", "Audio must be 16 kHz mono 16-bit WAV");
  if (info.durationSec > MAX_AUDIO_SECONDS) return err(413, "audio_too_long", `Audio longer than ${MAX_AUDIO_SECONDS} s`);
  if (info.durationSec < MIN_AUDIO_SECONDS) return err(400, "audio_too_short", "Audio too short");

  const usage = await readAzureUsage(env);
  if (usage.month.seconds + info.durationSec > AZURE_MONTHLY_SECONDS) {
    return err(429, "azure_monthly_limit", "Monthly pronunciation quota used. Scoring is back next month.", { "Retry-After": "86400" });
  }
  if (usage.day.calls >= AZURE_DAILY_CALLS || usage.day.seconds + info.durationSec > AZURE_DAILY_SECONDS) {
    return err(429, "azure_daily_limit", "Daily pronunciation limit reached. Try again tomorrow.", { "Retry-After": "86400" });
  }
  // Count the call up front so failing upstream calls can't be hammered; seconds only on success.
  await addAzureUsage(env, usage, 1, 0);

  let res;
  const meta = {};
  const azureStarted = Date.now();
  try {
    res = isSingleWord(referenceText)
      ? await callAzure(env, locale, wav, referenceText, SCORE_AGAINST_REFERENCE, meta, "interactive")
      : await callAzure(env, locale, wav, referenceText, undefined, meta);
  } catch (e) {
    if (dbg) dbg.azure = { status: null, ms: Date.now() - azureStarted, attempts: meta.attempts, failure: String(e?.name || "error").slice(0, 40) };
    return err(502, "azure_error", "Service unavailable");
  } finally {
    // The first attempt was counted up front; a retry inside callAzure is another call.
    if (meta.attempts > 1) await addAzureUsage(env, usage, meta.attempts - 1, 0);
  }
  if (dbg) {
    dbg.azure = { status: res.status, ms: Date.now() - azureStarted, attempts: meta.attempts };
    // 200 on the full request = Azure took both parameters (whether it also
    // returns phoneme data is a separate question, answered by `found`).
    dbg.accepted = res.ok ? { phonemeGranularity: true, enableMiscue: true } : null;
  }

  if (dbg && res.status === 400) {
    dbg.azure.errorBody = (await readUpstreamText(res).catch(() => "")).slice(0, 400);
    for (const probe of DEBUG_PROBES) {
      // A probe is a real Azure call: it needs room under the same caps as any call, and is counted before it is made.
      if (usage.day.calls >= AZURE_DAILY_CALLS || usage.day.seconds + info.durationSec > AZURE_DAILY_SECONDS
        || usage.month.seconds + info.durationSec > AZURE_MONTHLY_SECONDS) break;
      await addAzureUsage(env, usage, 1, 0);
      const t = Date.now();
      let r = null;
      try { r = await callAzure(env, locale, wav, referenceText, probe.overrides); } catch {}
      dbg.probes.push({ label: probe.label, status: r ? r.status : null, ms: Date.now() - t });
      if (r?.ok) { res = r; dbg.usedProbe = probe.label; dbg.accepted = probe.accepted; break; }
    }
    // The audio seconds of the probe that succeeds are added below, like any successful call.
  }
  if (!res.ok) {
    const errBody = dbg?.azure.errorBody ?? await readUpstreamText(res).catch(() => "");
    if (dbg) dbg.azure.errorBody = errBody.slice(0, 400);
    console.error(`Azure error ${res.status}:`, errBody.slice(0, 300));
    // 401/403 = bad key/region; surface as unconfigured so the client falls back quietly.
    return res.status === 401 || res.status === 403
      ? err(503, "azure_unconfigured", "Pronunciation scoring is not configured")
      : err(502, "azure_error", "Upstream error");
  }

  let data;
  try { data = await readUpstreamJson(res); } catch { return err(502, "azure_error", "Invalid upstream response"); }
  if (dbg) {
    dbg.found = inspectAzureJson(data);
    dbg.raw = trimDeep(data);
  }

  await addAzureUsage(env, usage, 0, info.durationSec);

  const hasRoom = usage.day.calls < AZURE_DAILY_CALLS && usage.day.seconds + info.durationSec <= AZURE_DAILY_SECONDS
    && usage.month.seconds + info.durationSec <= AZURE_MONTHLY_SECONDS;
  if (!isSingleWord(referenceText) && missedEverything(data) && hasRoom) {
    // One retry, scored against the reference. Counted like any call, and only under the same caps.
    let retry = null;
    try { retry = await callAzure(env, locale, wav, referenceText, SCORE_AGAINST_REFERENCE, {}, "interactive"); } catch {}
    await addAzureUsage(env, usage, 1, retry?.ok ? info.durationSec : 0);
    const retried = retry?.ok ? await readUpstreamJson(retry).catch(() => null) : null;
    if (dbg) dbg.retryWithoutMiscue = { status: retry ? retry.status : null, used: !!retried && !missedEverything(retried) };
    if (retried && !missedEverything(retried)) data = retried;
  }

  if (data.RecognitionStatus && data.RecognitionStatus !== "Success") {
    // Status name only (e.g. "NoMatch", "InitialSilenceTimeout"): tells the app
    // whether Azure heard nothing or heard something it could not match.
    const status = String(data.RecognitionStatus).replace(/[^A-Za-z]/g, "").slice(0, 40);
    return reply({ error: "No speech recognized", code: "no_speech", recognitionStatus: status }, 422);
  }
  const result = normalizeAssessment(data, info.durationSec);
  if (!result) return err(502, "azure_error", "Unexpected upstream response");
  if (language === "de-CH") {
    result.recognized = swissSpelling(result.recognized);
    for (const w of result.words) w.word = swissSpelling(w.word);
  }
  return reply({ ok: true, ...result }, 200);
}

// The app only calls the coach when Azure measured named phonemes for a weak
// word; without them there is nothing specific to say and the app uses its own
// "listen slowly and repeat" line. Length and count are enforced here in code,
// not just asked for in the prompt.
const COACH_MAX_TIP_WORDS = 12;
const COACH_STRESS_ADVICE = /\b(trykk|betoning|betont|stavelse|aksent på|stress)/i;
const coachTipBudget = (level) => {
  const l = String(level || "A1/A2").toUpperCase();
  return l.startsWith("A1") ? 1 : l.startsWith("A2") ? 2 : 3;
};

function clampCoachTip(text) {
  const clean = String(text || "").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();
  if (clean.split(" ").filter(Boolean).length <= COACH_MAX_TIP_WORDS) return clean;
  const first = clean.match(/^.+?[.!?](\s|$)/)?.[0].trim();
  const base = first && first.split(" ").length <= COACH_MAX_TIP_WORDS ? first : clean;
  const w = base.split(" ").filter(Boolean);
  return w.length <= COACH_MAX_TIP_WORDS ? base : `${w.slice(0, COACH_MAX_TIP_WORDS).join(" ").replace(/[,;:–-]+$/, "")} …`;
}

const COACH_SYSTEM = `Du er Pierre, uttalecoach for en norsk elev som lærer fransk. Eleven har dysleksi.
Du får ord med lav score fra en uttalemåler, og for hvert ord lydene (fonemer) med score 0-100.
Gi ETT kort råd per ord, på norsk, om den svakeste lyden i ordet.

Regler:
- Bare snakk om lyder som står i dataene med lav score. Ikke gjett andre feil.
- Maks 12 ord per råd. Én setning. Ingen innledning, ingen oppsummering.
- Skriv uttale med norske bokstaver, slik appen gjør: nasaler uten n (bon = bå, vin = væ), u = y, ou = u, -er på slutten = æ, ch og j = sj, oi = wa.
- Bruk lydlikheter fra norsk («som y», «som sj i sjø»). Ingen fagord, ingen IPA-tegn.
- Aldri råd om trykk, betoning eller stavelser.
- Nivå A1: helt enkle ord. Høyere nivå: litt mer presist.`;

const COACH_SYSTEM_DE = `Du er uttalecoach for en norsk elev som lærer sveitsisk standardtysk (Schweizer Hochdeutsch). Eleven har dysleksi.
Du får ord med lav score fra en uttalemåler, og for hvert ord lydene (fonemer) med score 0-100.
Gi ETT kort råd per ord, på norsk, om den svakeste lyden i ordet.

Regler:
- Bare snakk om lyder som står i dataene med lav score. Ikke gjett andre feil.
- Maks 12 ord per råd. Én setning. Ingen innledning, ingen oppsummering.
- Målet er sveitsisk standardtysk, ikke sveitsertysk dialekt. Skriv tyske ord med «ss», aldri «ß».
- Bruk lydlikheter fra norsk: ü = norsk y, ö = norsk ø, u = o i «sol», z = ts, ei = ai, ie = lang i, eu = åy, sch = sj, sp/st først i ordet = sjp/sjt, ch etter i/e = kj i «kjole», b/d/g til slutt = p/t/k.
- Ingen fagord, ingen IPA-tegn.
- Aldri råd om trykk, betoning eller stavelser.
- Nivå A1: helt enkle ord. Høyere nivå: litt mer presist.`;

const COACH_SYSTEMS = { "fr-FR": COACH_SYSTEM, "de-CH": COACH_SYSTEM_DE };

const COACH_SCHEMA = {
  type: "object",
  properties: {
    tips: {
      type: "array",
      items: {
        type: "object",
        properties: { word: { type: "string" }, tip: { type: "string" } },
        required: ["word", "tip"],
        additionalProperties: false,
      },
    },
  },
  required: ["tips"],
  additionalProperties: false,
};

async function handleCoach(body, env, ctx, corsHeaders) {
  const referenceText = typeof body?.referenceText === "string" ? body.referenceText.trim().slice(0, MAX_REFERENCE_CHARS) : "";
  const words = Array.isArray(body?.words) ? body.words.slice(0, 30).filter(w => w && typeof w.word === "string") : [];
  const language = pronounceLanguage(body);
  if (!language || !referenceText || !words.length) return jsonResponse({ error: "Bad Request" }, 400, corsHeaders);
  const system = COACH_SYSTEMS[language];
  const level = typeof body.level === "string" && /^[ABC][12](\/[ABC][12])?$/.test(body.level) ? body.level : "A1/A2";
  const budget = coachTipBudget(level);

  // Only weak words, weakest first, and only what Azure measured.
  const weak = words
    .filter(w => typeof w.accuracy === "number" && w.accuracy < 85)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, budget);
  if (!weak.length) return jsonResponse({ summary: "", tips: [] }, 200, corsHeaders);

  const lines = weak.map(w => {
    const ph = (Array.isArray(w.phonemes) ? w.phonemes : [])
      .filter(p => p && typeof p.ph === "string" && p.ph)
      .slice(0, 12)
      .map(p => `${p.ph.slice(0, 6)}:${Math.round(Number(p.accuracy) || 0)}`)
      .join(" ");
    return `${w.word.slice(0, 40)}: ${Math.round(w.accuracy)}${ph ? ` lyder [${ph}]` : " (ingen lyddata)"}`;
  }).join("\n");

  const payload = {
    model: COACH_MODEL,
    max_tokens: 200,
    system,
    messages: [{ role: "user", content: `Nivå: ${level}. Maks ${budget} råd.\nReferanse: ${referenceText}\nSvake ord:\n${lines}` }],
  };
  let response;
  try {
    // Structured outputs guarantee schema-valid JSON; if the API rejects the
    // parameter (400), retry once without it and rely on the tolerant parser below.
    response = await callAnthropic(env, { ...payload, output_config: { format: { type: "json_schema", schema: COACH_SCHEMA } } }, ctx);
    if (response.status === 400) {
      response = await callAnthropic(env, { ...payload, system: `${system}\nSvar KUN med JSON: {"tips":[{"word":"ordet","tip":"rådet"}]}` }, ctx);
    }
  } catch {
    return jsonResponse({ error: "Service unavailable" }, 502, corsHeaders);
  }
  if (!response.ok) {
    console.error(`Anthropic coach error ${response.status}`);
    return jsonResponse({ error: "Upstream error" }, 502, corsHeaders);
  }
  let data;
  try { data = await readUpstreamJson(response); } catch { return jsonResponse({ error: "Invalid upstream response" }, 502, corsHeaders); }

  if (data.usage) ctx.waitUntil(recordCost(env, COACH_MODEL, data.usage.input_tokens ?? 0, data.usage.output_tokens ?? 0));

  let tips = [];
  try {
    const text = (Array.isArray(data.content) ? data.content : []).find(b => b?.type === "text")?.text || "";
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      const parsed = JSON.parse(m[0]);
      tips = (Array.isArray(parsed.tips) ? parsed.tips : [])
        .filter(t => t && typeof t.tip === "string")
        .map(t => {
          let word = String(t.word || t.focus || "").slice(0, 40);
          let tip = clampCoachTip(t.tip.slice(0, 300));
          if (language === "de-CH") { word = swissSpelling(word); tip = swissSpelling(tip); }
          return { word, focus: word, tip }; // `focus` kept for older app builds
        })
        .filter(t => t.tip && !COACH_STRESS_ADVICE.test(t.tip))
        .slice(0, budget);
    }
  } catch {}
  return jsonResponse({ summary: "", tips }, 200, corsHeaders);
}

// ── Web Push helpers ─────────────────────────────────────────────────────

function b64urlDecode(s) {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad), c => c.charCodeAt(0));
}

function b64urlEncode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function concat(...arrays) {
  const total = arrays.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) { out.set(a, offset); offset += a.length; }
  return out;
}

async function hkdf(ikm, salt, info, length) {
  const saltKey = await crypto.subtle.importKey("raw", salt, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const prk = new Uint8Array(await crypto.subtle.sign("HMAC", saltKey, ikm));
  const prkKey = await crypto.subtle.importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const infoBytes = typeof info === "string" ? new TextEncoder().encode(info) : info;
  const T = concat(infoBytes, new Uint8Array([1]));
  const okm = new Uint8Array(await crypto.subtle.sign("HMAC", prkKey, T));
  return okm.slice(0, length);
}

export async function makeVapidJwt(endpoint, env) {
  const audience = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 43200;
  const toB64 = obj => btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  const unsignedToken = `${toB64({ typ: "JWT", alg: "ES256" })}.${toB64({ aud: audience, exp, sub: "https://peterhegg.github.io/fransk-app/" })}`;
  const pubBytes = b64urlDecode(env.VAPID_PUBLIC_KEY);
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", d: env.VAPID_PRIVATE_KEY, x: b64urlEncode(pubBytes.slice(1, 33)), y: b64urlEncode(pubBytes.slice(33, 65)) },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]
  );
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: { name: "SHA-256" } }, privateKey, new TextEncoder().encode(unsignedToken)));
  return `vapid t=${unsignedToken}.${b64urlEncode(sig)},k=${env.VAPID_PUBLIC_KEY}`;
}

export async function encryptPushPayload(payloadObj, sub) {
  const uaPub = b64urlDecode(sub.keys.p256dh);
  const authSecret = b64urlDecode(sub.keys.auth);
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));

  const ephemeralPair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const rawEphPub = new Uint8Array(await crypto.subtle.exportKey("raw", ephemeralPair.publicKey));
  const uaPubKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const sharedBits = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaPubKey }, ephemeralPair.privateKey, 256));

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyInfo = concat(new TextEncoder().encode("WebPush: info\x00"), uaPub, rawEphPub);
  const prkKey = await hkdf(sharedBits, authSecret, keyInfo, 32);
  const cek = await hkdf(prkKey, salt, "Content-Encoding: aes128gcm\x00", 16);
  const nonce = await hkdf(prkKey, salt, "Content-Encoding: nonce\x00", 12);

  // RFC 8188 aes128gcm: plaintext followed by the 0x02 last-record delimiter.
  const record = concat(payloadBytes, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, record));

  const hdr = new Uint8Array(21 + rawEphPub.length);
  hdr.set(salt, 0);
  new DataView(hdr.buffer).setUint32(16, 4096, false);
  hdr[20] = rawEphPub.length;
  hdr.set(rawEphPub, 21);

  return concat(hdr, ciphertext);
}

async function sendPush(sub, payload, env) {
  const body = await encryptPushPayload(payload, sub);
  const auth = await makeVapidJwt(sub.endpoint, env);
  return fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Authorization": auth,
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      "TTL": "86400",
    },
    body,
    // The VAPID Authorization header must never follow a redirect to another host.
    redirect: "manual",
    signal: AbortSignal.timeout(PUSH_SEND_TIMEOUT_MS),
  });
}

// Only real push services may be stored — otherwise the hourly cron would POST
// to attacker-chosen hosts.
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
];
function isPushEndpoint(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.some(r => r.test(u.hostname));
  } catch { return false; }
}

// A browser's p256dh is an uncompressed P-256 point (65 bytes) and its auth secret 16 bytes.
// Anything else could never be encrypted to, and would sit in the list until it expires.
async function validPushKeys(keys) {
  try {
    const p256dh = b64urlDecode(keys.p256dh);
    if (p256dh.length !== 65 || p256dh[0] !== 4 || b64urlDecode(keys.auth).length !== 16) return false;
    await crypto.subtle.importKey("raw", p256dh, { name: "ECDH", namedCurve: "P-256" }, false, []);
    return true;
  } catch { return false; }
}

async function handlePushSubscribe(body, env, corsHeaders) {
  if (!body?.endpoint || !body?.keys?.p256dh || !body?.keys?.auth || !isPushEndpoint(body.endpoint)
    || String(body.endpoint).length > 1000 || String(body.keys.p256dh).length > 200 || String(body.keys.auth).length > 100) {
    return new Response("Bad subscription", { status: 400, headers: corsHeaders });
  }
  const sub = {
    endpoint: body.endpoint,
    keys: { p256dh: String(body.keys.p256dh), auth: String(body.keys.auth) },
    scheduledTime: /^([01]\d|2[0-3]):00$/.test(body.scheduledTime) ? body.scheduledTime : "20:00",
    widgetUuid: /^[a-f0-9]{24}$/.test(body.widgetUuid) ? body.widgetUuid : null,
    brand: typeof body.brand === "string" ? body.brand.slice(0, 30) : "",
  };
  if (!(await validPushKeys(sub.keys))) return new Response("Bad subscription", { status: 400, headers: corsHeaders });
  const key = `push:sub:${b64urlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint))))}`;
  try {
    // At the cap the oldest subscriptions make room (endpoints rotate, so the newest one is
    // the live one). A subscription is stamped when it is stored; unstamped ones are oldest.
    const listed = await env.RATE_LIMIT_KV.list({ prefix: "push:sub:", limit: 1000 });
    const others = listed.keys.filter((k) => k.name !== key);
    if (others.length >= MAX_PUSH_SUBSCRIPTIONS) {
      others.sort((a, b) => (a.metadata?.at ?? 0) - (b.metadata?.at ?? 0));
      await Promise.all(others.slice(0, others.length - MAX_PUSH_SUBSCRIPTIONS + 1).map((k) => env.RATE_LIMIT_KV.delete(k.name)));
    }
    await env.RATE_LIMIT_KV.put(key, JSON.stringify(sub), { expirationTtl: 60 * 60 * 24 * 90, metadata: { at: Date.now() } });
  } catch {
    return new Response(JSON.stringify({ error: "Storage unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  return new Response("OK", { status: 200, headers: corsHeaders });
}

// Diagnostic: send one notification right now and report exactly where it fails.
export async function handlePushTest(body, env, corsHeaders) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (!body?.endpoint || !isPushEndpoint(body.endpoint)) return json({ ok: false, code: "bad_request" }, 400);
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return json({ ok: false, code: "no_vapid" });
  const key = `push:sub:${b64urlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.endpoint))))}`;
  let sub;
  try { const raw = await env.RATE_LIMIT_KV.get(key); sub = raw ? JSON.parse(raw) : null; } catch { return json({ ok: false, code: "storage" }, 503); }
  if (!sub) return json({ ok: false, code: "not_subscribed" });
  try {
    const res = await sendPush(sub, { title: sub.brand || "L'Atelier", body: "Testvarsel: påminnelser fungerer.", icon: "/fransk-app/icon-192.png" }, env);
    if (res.status === 404 || res.status === 410) { await env.RATE_LIMIT_KV.delete(key); return json({ ok: false, code: "expired" }); }
    if (res.status >= 200 && res.status < 300) return json({ ok: true, code: "sent" });
    return json({ ok: false, code: "push_rejected", status: res.status });
  } catch { return json({ ok: false, code: "send_failed" }); }
}

async function handlePushUnsubscribe(body, env, corsHeaders) {
  if (!body?.endpoint) return new Response("Bad request", { status: 400, headers: corsHeaders });
  const key = `push:sub:${b64urlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.endpoint))))}`;
  await env.RATE_LIMIT_KV.delete(key);
  return new Response("OK", { status: 200, headers: corsHeaders });
}

// ── Scheduled handler (runs hourly; matches each subscriber's local hour) ──

// Subscribers pick an hour in Norwegian local time (e.g. "20:00"). The cron
// fires every hour in UTC, so we resolve the current Oslo-local hour here to
// stay correct across the DST transition instead of hardcoding an offset.
function currentOsloHourLabel() {
  const hh = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Oslo", hour: "2-digit", hour12: false }).format(new Date());
  return `${hh}:00`;
}

// Keep in sync with src/habit/readiness.js (GOAL_DATE): start of the 2027 Tour de France.
const GOAL_DATE = "2027-07-02";
// Default of the cancelled interview; clients that still send it get the Tour date instead.
const OLD_INTERVIEW_DATE = "2027-05-30";

export function daysToGoal(today = osloDateStr(), date = GOAL_DATE) {
  const t = (d) => { const [y, m, day] = d.split("-").map(Number); return Date.UTC(y, m - 1, day); };
  return Math.round((t(date) - t(today)) / 86400000);
}

// Last synced widget data for a subscriber (or null). Only trusted for "today".
async function loadWidgetToday(env, widgetUuid) {
  if (!widgetUuid) return null;
  try {
    const raw = await env.RATE_LIMIT_KV.get(`widget:${widgetUuid}`);
    if (!raw) return null;
    const w = JSON.parse(raw);
    return osloDateStr(new Date(w.updatedAt)) === osloDateStr() ? w : null;
  } catch { return null; }
}

// Done = Dagens økt finished (sessionDone) or the answer goal reached.
export function dayIsDone(w) {
  return !!w && (w.sessionDone === true || (w.dailyGoal > 0 && w.todayAnswers >= w.dailyGoal));
}

// Reminder text. Varies by day so it does not read like the same nag every evening.
export function reminderBody(w, today = osloDateStr()) {
  // Widget field is still called interviewDate (client compatibility); it now holds the Tour date.
  const sent = /^\d{4}-\d{2}-\d{2}$/.test(w?.interviewDate) && w.interviewDate !== OLD_INTERVIEW_DATE ? w.interviewDate : GOAL_DATE;
  const days = daysToGoal(today, sent);
  const streak = w?.streak || 0;
  const dayNo = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86400000);
  const countdown = days > 1 ? `${days} dager til Tour de France.` : days === 1 ? "1 dag til Tour de France." : "";
  if (streak >= 2 && dayNo % 2 === 0) return `Streaken din på ${streak} dager trenger dagens økt. 10 minutter holder.`;
  if (countdown) return `${countdown} Dagens økt tar 10–15 minutter.`;
  return "Dagens økt venter. 10–15 minutter holder.";
}

async function sendStreakReminders(env) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;
  const nowLabel = currentOsloHourLabel();
  let cursor;
  do {
    const list = await env.RATE_LIMIT_KV.list({ prefix: "push:sub:", cursor });
    for (const key of list.keys) {
      const raw = await env.RATE_LIMIT_KV.get(key.name);
      if (!raw) continue;
      try {
        const sub = JSON.parse(raw);
        if ((sub.scheduledTime || "20:00") !== nowLabel) continue;
        const w = await loadWidgetToday(env, sub.widgetUuid);
        if (dayIsDone(w)) continue;
        const payload = {
          title: sub.brand || "L'Atelier",
          body: reminderBody(w),
          icon: "/fransk-app/icon-192.png",
        };
        const res = await sendPush(sub, payload, env);
        if (res.status === 404 || res.status === 410) await env.RATE_LIMIT_KV.delete(key.name);
      } catch (e) {
        console.error("Push failed for", key.name, e);
      }
    }
    cursor = list.list_complete ? undefined : list.cursor;
  } while (cursor);
}

// ── Widget ────────────────────────────────────────────────────────────────────

const isDateStr = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isDayLog = (v) => typeof v === "string" && /^[0-4]{1,120}$/.test(v);
const isWidgetId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/.test(v);

// A home screen widget's record holds either the data itself (an older link: every
// copy of the app that lists the widget writes there) or { owner }: the id of the one
// app the widget belongs to, whose own record it then reads. A widget with an owner
// cannot be written by another copy of the app, e.g. an empty one in another browser.
const widgetOwner = (raw) => {
  try { const o = JSON.parse(raw); return o && isWidgetId(o.owner) ? o.owner : null; } catch { return null; }
};

// Pairing: the app opens a window, and the first widget that asks for data in that
// time becomes its widget. Nothing is typed, and it works when the widget's own link
// opens the app in another browser than the one the app is installed from.
const WIDGET_PAIR_KEY = "widget-pair";
const WIDGET_PAIR_MINUTES = 30;
// How a copy of the app was started, sent with the first sync of each page load:
// kept apart from the data ("widget-launch:<id>"), never served by the public GET.
// From it comes the Android package of the installed app (a WebAPK names itself as the
// referrer), so that a copy in a browser can open the installed app by name.
const webApkPackage = (ref) => {
  const m = /^android-app:\/\/((?:org\.chromium|com\.sec\.android\.app\.sbrowser)\.webapk\.[A-Za-z0-9_.]{1,120})\/?$/.exec(typeof ref === "string" ? ref : "");
  return m ? m[1] : null;
};
const readLaunch = async (env, id) => {
  try { const o = JSON.parse(await env.RATE_LIMIT_KV.get(`widget-launch:${id}`)); return o && typeof o === "object" ? o : null; } catch { return null; }
};
const clip = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

// A short trail of how the widget's link was opened and what each copy of the app did
// with it. Read by hand when a tap on the widget does not arrive in the installed app.
// Never served. One key for each event ("widget-trail:<time>-<random>", 14 days): a tap
// makes several calls at once, and one shared list would lose some of them. The event is
// also the key's metadata, so that one listing of the keys shows the whole trail.
const addTrail = async (env, entry) => {
  try {
    const at = Date.now();
    const event = { at, ...entry, ...(entry.ua ? { ua: entry.ua.slice(0, 220) } : {}) };
    const key = `widget-trail:${at}-${Math.random().toString(36).slice(2, 8)}`;
    await env.RATE_LIMIT_KV.put(key, JSON.stringify(event), { expirationTtl: 60 * 60 * 24 * 14, metadata: event });
  } catch {}
};

const openWidgetPair = (raw) => {
  try {
    const p = JSON.parse(raw);
    return p && isWidgetId(p.uuid) && !p.done && p.until > Date.now() ? p : null;
  } catch { return null; }
};

async function handleWidgetSync(body, env, corsHeaders, userAgent = "") {
  const { uuid, streak, todayAnswers, dailyGoal, dagensDone, sessionDone, interviewDate, date, lastDate, freezeWeek, log, widgets, link, launch } = body || {};
  if (!uuid || !/^[a-f0-9]{24}$/.test(uuid)) {
    return new Response(JSON.stringify({ error: "Bad request" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  const data = {
    streak: Math.max(0, parseInt(streak) || 0),
    todayAnswers: Math.max(0, parseInt(todayAnswers) || 0),
    dailyGoal: Math.max(1, parseInt(dailyGoal) || DEFAULT_DAILY_GOAL),
    dagensDone: !!dagensDone,
    sessionDone: sessionDone === true,
    interviewDate: isDateStr(interviewDate) ? interviewDate : undefined,
    // The phone's own local day and streak state, so the home screen widget can
    // tell "today" from "yesterday" and a live streak from a lost one.
    date: isDateStr(date) ? date : undefined,
    lastDate: isDateStr(lastDate) ? lastDate : undefined,
    freezeWeek: /^\d{4}-W\d{2}$/.test(freezeWeek) ? freezeWeek : undefined,
    // One digit (0–4) per day, oldest first, ending with `date`: the widget's history.
    log: isDayLog(log) ? log : undefined,
    updatedAt: Date.now(),
  };
  // Home screen widgets read the same data under their own id (at most 2).
  const isWidget = (id) => isWidgetId(id) && id !== uuid && id !== WIDGET_SAMPLE_ID;
  const listed = Array.isArray(widgets) ? [...new Set(widgets)].filter(isWidget).slice(0, 2) : [];
  // "link": the person has just confirmed in this app that the widget is theirs.
  let claimed = isWidget(link) ? link : null;
  try {
    // A widget that another app holds, and that app still syncs, cannot be taken over:
    // it is free when it has no owner, the owner is this app, or the owner's data is gone.
    if (claimed) {
      const owner = widgetOwner(await env.RATE_LIMIT_KV.get(`widget:${claimed}`));
      if (owner && owner !== uuid && await env.RATE_LIMIT_KV.get(`widget:${owner}`)) claimed = null;
    }
    const json = JSON.stringify(data);
    const held = await Promise.all(listed.map((id) => (id === claimed ? null : env.RATE_LIMIT_KV.get(`widget:${id}`))));
    // A widget with an owner reads the owner's record: nothing is written under its id.
    const mirrors = listed.filter((id, i) => id !== claimed && !widgetOwner(held[i]));
    // Owner posts this app holds are renewed on every sync, so an active widget never expires.
    const renewed = listed.filter((id, i) => id !== claimed && widgetOwner(held[i]) === uuid);
    await Promise.all([
      ...[uuid, ...mirrors].map((id) => env.RATE_LIMIT_KV.put(`widget:${id}`, json, { expirationTtl: 60 * 60 * 24 * 14 })),
      ...[claimed, ...renewed].filter(Boolean).map((id) => env.RATE_LIMIT_KV.put(`widget:${id}`, JSON.stringify({ owner: uuid }), { expirationTtl: WIDGET_OWNER_TTL })),
    ]);
    if (launch && typeof launch === "object") {
      const ref = clip(launch.ref, 200);
      // The package stays known when the app is started another way the next time.
      const app = webApkPackage(ref) || (await readLaunch(env, uuid))?.app || null;
      const how = { ref, mode: clip(launch.mode, 20), via: clip(launch.via, 10), ua: clip(userAgent, 300) };
      await env.RATE_LIMIT_KV.put(`widget-launch:${uuid}`, JSON.stringify({ ...how, app, at: Date.now() }), { expirationTtl: 60 * 60 * 24 * 60 });
      await addTrail(env, { who: uuid.slice(0, 6), ev: "open", ...how });
    }
  } catch {
    return new Response(JSON.stringify({ error: "Storage unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  return new Response("OK", { status: 200, headers: corsHeaders });
}

// The app opens a pairing window ({ uuid }), asks how it went ({ uuid, check: true }),
// asks whose a widget is ({ uuid, ask }), or lets every widget go ({ uuid, forget: true }).
async function handleWidgetPair(body, env, corsHeaders) {
  const { uuid, check, ask, note, forget, widgets } = body || {};
  if (!isWidgetId(uuid)) return jsonResponse({ error: "Bad request" }, 400, corsHeaders);
  try {
    // { forget: true }: the app is about to take a new id. Its record goes, so every
    // widget that points to it (a stranger's too) reads nothing from now on and can be
    // paired again. So do the records of the widgets it lists, unless another app holds them.
    if (forget !== undefined) {
      if (forget !== true) return jsonResponse({ error: "Bad request" }, 400, corsHeaders);
      const listed = Array.isArray(widgets) ? [...new Set(widgets)].filter((id) => isWidgetId(id) && id !== uuid && id !== WIDGET_SAMPLE_ID).slice(0, 2) : [];
      const held = await Promise.all(listed.map((id) => env.RATE_LIMIT_KV.get(`widget:${id}`)));
      const own = listed.filter((id, i) => { const o = widgetOwner(held[i]); return held[i] && (!o || o === uuid); });
      await Promise.all([uuid, ...own].map((id) => env.RATE_LIMIT_KV.delete(`widget:${id}`)));
      await env.RATE_LIMIT_KV.delete(`widget-launch:${uuid}`);
      await addTrail(env, { who: uuid.slice(0, 6), ev: "forget" });
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }
    // { note: "auto-app" }: what a copy did with the widget's link, for the trail.
    if (note !== undefined) {
      if (typeof note !== "string" || !/^[a-z-]{1,24}$/.test(note)) return jsonResponse({ error: "Bad request" }, 400, corsHeaders);
      await addTrail(env, { who: uuid.slice(0, 6), ev: note });
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }
    // { ask: <widget id> }: whose widget is it? A copy of the app that the widget's link
    // opened in another browser learns here that the widget belongs to another copy.
    if (ask !== undefined) {
      if (!isWidgetId(ask)) return jsonResponse({ error: "Bad request" }, 400, corsHeaders);
      const owner = widgetOwner(await env.RATE_LIMIT_KV.get(`widget:${ask}`));
      const who = uuid.slice(0, 6);
      if (!owner || owner === uuid) {
        await addTrail(env, { who, ev: "ask", owner: owner ? "me" : "none" });
        return jsonResponse({ owner: owner ? "me" : "none" }, 200, corsHeaders);
      }
      // "app": the installed app's Android package, when its owner has told it.
      const app = (await readLaunch(env, owner))?.app || null;
      await addTrail(env, { who, ev: "ask", owner: "other", app: !!app });
      return jsonResponse({ owner: "other", app }, 200, corsHeaders);
    }
    if (check) {
      let p = null;
      try { p = JSON.parse(await env.RATE_LIMIT_KV.get(WIDGET_PAIR_KEY)); } catch {}
      const mine = !!p && p.uuid === uuid;
      return jsonResponse({ open: mine && !p.done && p.until > Date.now(), paired: mine && !!p.done }, 200, corsHeaders);
    }
    await env.RATE_LIMIT_KV.put(WIDGET_PAIR_KEY, JSON.stringify({ uuid, until: Date.now() + WIDGET_PAIR_MINUTES * 60000 }), { expirationTtl: WIDGET_PAIR_MINUTES * 60 + 60 });
    return jsonResponse({ open: true, paired: false, minutes: WIDGET_PAIR_MINUTES }, 200, corsHeaders);
  } catch {
    return jsonResponse({ error: "Storage unavailable" }, 503, corsHeaders);
  }
}

// Made-up data for checking the widget in android-widget/ before it is published,
// so that check never needs a real person's id.
const WIDGET_SAMPLE_ID = "0123456789abcdef01234567";
function widgetSample() {
  return {
    streak: 12, lastDate: osloDateStr(new Date(Date.now() - 86400000)), freezeWeek: null,
    date: osloDateStr(), todayAnswers: 12, dailyGoal: DEFAULT_DAILY_GOAL, sessionDone: false, updatedAt: Date.now(),
    log: "4403442".repeat(11).slice(0, 71) + "4".repeat(12) + "1",
  };
}

// Data for the Android home screen widget: public GET, the 24-hex id is the only key.
// Returns what the app last synced; the widget works out today, time left and streak state.
// An id that nothing was synced to answers 200 with { waiting: true }: a new widget
// asks before the app has linked it, and its phone drops a widget whose request fails.
export async function handleWidgetData(uuid, env) {
  const headers = { "Content-Type": "application/json;charset=utf-8", "Cache-Control": "no-store" };
  const reply = (o, status = 200) => new Response(JSON.stringify(o), { status, headers });
  if (uuid === WIDGET_SAMPLE_ID) return reply(widgetSample());
  let w;
  try {
    const [pairRaw, raw] = await Promise.all([env.RATE_LIMIT_KV.get(WIDGET_PAIR_KEY), env.RATE_LIMIT_KV.get(`widget:${uuid}`)]);
    let owner = widgetOwner(raw);
    let data = owner ? await env.RATE_LIMIT_KV.get(`widget:${owner}`) : raw;
    // An open pairing window: this widget now belongs to the app that opened it.
    // Not a widget that another app holds and still syncs to: anyone with the public
    // token can open a window, and would take the widget at its next request. Such a
    // widget is free again when its app lets it go ("forget") or has not synced for
    // 14 days (its record is gone).
    const pair = openWidgetPair(pairRaw);
    if (pair && pair.uuid !== uuid && !(owner && owner !== pair.uuid && data)) {
      if (owner !== pair.uuid) {
        await env.RATE_LIMIT_KV.put(`widget:${uuid}`, JSON.stringify({ owner: pair.uuid }), { expirationTtl: WIDGET_OWNER_TTL });
        data = await env.RATE_LIMIT_KV.get(`widget:${pair.uuid}`);
      }
      await env.RATE_LIMIT_KV.put(WIDGET_PAIR_KEY, JSON.stringify({ ...pair, done: uuid }), { expirationTtl: 600 });
      owner = pair.uuid;
    }
    w = data ? JSON.parse(data) : null;
  } catch {
    return reply({ error: "Storage unavailable" }, 503);
  }
  if (!w || typeof w !== "object" || w.owner) return reply({ waiting: true });
  return reply({
    streak: Math.max(0, parseInt(w.streak) || 0),
    lastDate: isDateStr(w.lastDate) ? w.lastDate : null,
    freezeWeek: typeof w.freezeWeek === "string" ? w.freezeWeek : null,
    // Older app versions did not send their local day: fall back to the Oslo day of the sync.
    date: isDateStr(w.date) ? w.date : (w.updatedAt ? osloDateStr(new Date(w.updatedAt)) : null),
    todayAnswers: Math.max(0, parseInt(w.todayAnswers) || 0),
    dailyGoal: Math.max(1, parseInt(w.dailyGoal) || DEFAULT_DAILY_GOAL),
    sessionDone: w.sessionDone === true,
    log: isDayLog(w.log) ? w.log : null,
    updatedAt: w.updatedAt || null,
  });
}

export default {
  async scheduled(event, env) {
    await sendStreakReminders(env);
  },

  async fetch(request, env, ctx) {
    try {
      return await handleRequest(request, env, ctx);
    } catch (e) {
      // Last-resort guard: never return a bare CORS-less 500 to the browser.
      console.error("Unhandled error", e);
      const origin = request.headers.get("Origin") || "";
      const allowed = [PROD_ORIGIN, env.DEV_ORIGIN].filter(Boolean).includes(origin);
      return new Response(JSON.stringify({ error: "Internal error" }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Vary": "Origin", ...(allowed ? { "Access-Control-Allow-Origin": origin } : {}) },
      });
    }
  },
};

// Reads the request body as text but gives up past maxBytes, so a chunked
// upload without Content-Length can't make the Worker buffer a huge body.
// Returns null when the cap is exceeded.
async function readBodyCapped(request, maxBytes) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch {}
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
  return new TextDecoder().decode(out);
}

// Reads an upstream (Anthropic/Azure) response body, giving up past maxBytes. The fetch
// timeout (AbortSignal.timeout) stays active until the body is read, so a stalled body
// is cut off by it too. Rejects when the body is larger than maxBytes.
async function readUpstreamBytes(res, maxBytes = MAX_UPSTREAM_BYTES) {
  if (!res.body) return new Uint8Array(0);
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch {}
      throw new Error("upstream body too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
  return out;
}
const readUpstreamText = async (res, maxBytes) => new TextDecoder().decode(await readUpstreamBytes(res, maxBytes));
const readUpstreamJson = async (res, maxBytes) => JSON.parse(await readUpstreamText(res, maxBytes));

async function handleRequest(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // Widget data: public GET, no auth or origin check needed
    if (request.method === "GET") {
      const m = pathname.match(/^\/widget\/([a-f0-9]{24})$/);
      if (m) {
        if (!memoryAllow("wg", clientKey(request.headers.get("CF-Connecting-IP") || "unknown"), WIDGET_READ_RATE_PER_MINUTE)) {
          return new Response("Too Many Requests", { status: 429, headers: { "Retry-After": "60" } });
        }
        return handleWidgetData(m[1], env);
      }
      return new Response("Not Found", { status: 404 });
    }

    const allowedOrigins = [PROD_ORIGIN];
    if (env.DEV_ORIGIN) allowedOrigins.push(env.DEV_ORIGIN);
    const origin = request.headers.get("Origin") || "";

    if (!allowedOrigins.includes(origin)) {
      return new Response("Forbidden", { status: 403 });
    }

    const corsHeaders = {
      "Access-Control-Allow-Origin": origin,
      "Vary": "Origin",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
      "Access-Control-Allow-Headers": "Content-Type, X-App-Token",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const noStore = { "Cache-Control": "no-store" };
    const caller = await identifyCaller(request, env);
    if (!caller) {
      if (!memoryAllow("auth", clientKey(request.headers.get("CF-Connecting-IP") || "unknown"), AUTH_FAIL_RATE_PER_MINUTE)) {
        return jsonResponse({ error: "Too Many Requests", code: "rate_limited" }, 429, corsHeaders, { ...noStore, "Retry-After": "60" });
      }
      const about = pathname === "/device-key" ? { deviceKeys: true, valid: false } : {};
      return jsonResponse({ error: "Device key required", code: "device_key_required", ...about }, 401, corsHeaders, noStore);
    }
    // Whether this Worker knows device keys, and whether the caller sent a good one. The
    // 401 above carries the same fields, so it can be asked without a key too.
    if (pathname === "/device-key") return jsonResponse({ deviceKeys: true, valid: caller === "device" }, 200, corsHeaders, noStore);

    const maxBody = MAX_BODY_BYTES;
    if (Number(request.headers.get("Content-Length") || 0) > maxBody) {
      return new Response(JSON.stringify({ error: "Payload too large", code: "too_large" }), { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    let body;
    try {
      const raw = await readBodyCapped(request, maxBody);
      if (raw === null) {
        return new Response(JSON.stringify({ error: "Payload too large", code: "too_large" }), { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      body = JSON.parse(raw);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!body || typeof body !== "object") {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Routes that never call the Anthropic API — dispatch before budget/rate
    // gating so they can't be blocked by AI usage limits that don't apply to them.
    if (pathname.startsWith("/push/") || pathname.startsWith("/widget/")) {
      if (!memoryAllow("pw", clientKey(request.headers.get("CF-Connecting-IP") || "unknown"), PUSH_WIDGET_RATE_PER_MINUTE)) {
        return jsonResponse({ error: "Too Many Requests", code: "rate_limited" }, 429, corsHeaders, { "Retry-After": "60" });
      }
    }
    if (pathname === "/push/subscribe") return handlePushSubscribe(body, env, corsHeaders);
    if (pathname === "/push/test") return handlePushTest(body, env, corsHeaders);
    if (pathname === "/push/unsubscribe") return handlePushUnsubscribe(body, env, corsHeaders);
    if (pathname === "/widget/sync") return handleWidgetSync(body, env, corsHeaders, request.headers.get("User-Agent") || "");
    if (pathname === "/widget/pair") return handleWidgetPair(body, env, corsHeaders);

    // Azure pronunciation scoring: not an Anthropic call, so the Claude budget and
    // the 200/day IP cap don't apply — it has its own daily audio-seconds/calls cap.
    if (pathname === "/pronounce") {
      const azureIp = clientKey(request.headers.get("CF-Connecting-IP") || "unknown");
      if (!await checkRateLimit(env, azureIp, "rlp", PRONOUNCE_RATE_PER_MINUTE)) {
        return jsonResponse({ error: "Too Many Requests", code: "rate_limited" }, 429, corsHeaders, { "Retry-After": "60" });
      }
      return handlePronounce(body, env, corsHeaders);
    }
    if (pathname === "/pronounce/usage") {
      const usageIp = clientKey(request.headers.get("CF-Connecting-IP") || "unknown");
      if (!await checkRateLimit(env, usageIp, "rlu")) {
        return jsonResponse({ error: "Too Many Requests", code: "rate_limited" }, 429, corsHeaders, { "Retry-After": "60" });
      }
      return handlePronounceUsage(env, corsHeaders);
    }
    // Azure speech for listening exercises: like /pronounce it never calls Anthropic
    // and has its own caps (characters per day and month).
    if (pathname === "/tts") {
      const ttsIp = clientKey(request.headers.get("CF-Connecting-IP") || "unknown");
      if (!await checkRateLimit(env, ttsIp, "rlt", TTS_RATE_PER_MINUTE)) {
        return jsonResponse({ error: "Too Many Requests", code: "rate_limited" }, 429, corsHeaders, { "Retry-After": "60" });
      }
      return handleTts(body, env, corsHeaders);
    }

    if (!await checkBudget(env)) {
      return new Response(JSON.stringify({ error: "Daily budget reached. Try again tomorrow." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "86400" },
      });
    }

    const ip = clientKey(request.headers.get("CF-Connecting-IP") || "unknown");
    if (!await checkRateLimit(env, ip)) {
      return new Response(JSON.stringify({ error: "Too Many Requests" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "60" },
      });
    }

    if (!await checkDailyIPLimit(env, ip)) {
      return new Response(JSON.stringify({ error: "Daily limit reached for this IP. Try again tomorrow." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "86400" },
      });
    }

    if (pathname === "/voice") {
      return handleVoice(body, env, ctx, corsHeaders);
    }

    if (pathname === "/pronounce/coach") {
      return handleCoach(body, env, ctx, corsHeaders);
    }

    // Default: general Claude proxy
    if (body.max_tokens !== undefined && !(Number.isInteger(body.max_tokens) && body.max_tokens > 0)) {
      return new Response(JSON.stringify({ error: "Bad Request" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const safeBody = {
      model: ALLOWED_MODELS.has(body.model) ? body.model : LOCKED_MODEL,
      max_tokens: Math.min(body.max_tokens === undefined ? 800 : body.max_tokens, MAX_TOKENS_LIMIT),
      system: typeof body.system === "string"
        ? body.system.slice(0, MAX_SYSTEM_LENGTH)
        : "",
      messages: Array.isArray(body.messages)
        ? normalizeMessages(body.messages.slice(-MAX_MESSAGES).filter(m => m && typeof m === "object").map(m => ({
            role: m.role === "user" ? "user" : "assistant",
            content: typeof m.content === "string"
              ? m.content.slice(0, MAX_CONTENT_LENGTH)
              : "",
          })))
        : [],
    };
    // Set here, not taken from the client.
    if (safeBody.model === LOCKED_MODEL) {
      Object.assign(safeBody, LOCKED_MODEL_OPTIONS);
      safeBody.max_tokens = Math.max(safeBody.max_tokens, LOCKED_MODEL_MIN_TOKENS);
    }

    if (safeBody.messages.length === 0) {
      return new Response(JSON.stringify({ error: "Bad Request" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let response;
    try {
      response = await callAnthropic(env, safeBody, ctx);
    } catch {
      return new Response(JSON.stringify({ error: "Service unavailable" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!response.ok && response.status >= 500) {
      return new Response(JSON.stringify({ error: "Service unavailable" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let data;
    try {
      data = await readUpstreamJson(response);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid upstream response" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Anthropic's own error body (request ids, validation details) stays in the log.
    if (!response.ok) {
      console.error(`Anthropic error ${response.status}:`, JSON.stringify(data).slice(0, 500));
      // 401/403/429 from Anthropic are this Worker's own key, billing or quota problem, not the
      // client's: they must not surface as the client's 403/429 (which the app reads as "update the app"
      // or "daily limit"). Other 4xx are request validation errors and stay as they are.
      return new Response(JSON.stringify({ error: "Upstream error" }), {
        status: [401, 403, 429].includes(response.status) ? 502 : response.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (data.usage) {
      ctx.waitUntil(recordCost(env, safeBody.model, data.usage.input_tokens ?? 0, data.usage.output_tokens ?? 0));
    }

    return new Response(JSON.stringify(data), {
      status: response.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
}
