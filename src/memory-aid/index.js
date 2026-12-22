// "Huskehjelp" (memory aid) prototype — off by default, toggled in Profil.
// When the profile flag is off every function here is inert: nothing is shown,
// nothing is logged, nothing is fetched.
import { MEMORY_AIDS } from "./aids.js";
import { getActiveLang } from "../languages/index.js";
import { CORE_AID_ROWS } from "./pregenerated-core.js";
import { TDF_AID_ROWS } from "./pregenerated-tdf.js";
import { CORE2_AID_ROWS } from "./pregenerated-core2.js";
import { INTERVIEW_AID_ROWS } from "./pregenerated-interview.js";
import { proxyFetch, SERVICE_UNREACHABLE_MSG, apiErrorText } from "../api.js";

export { MEMORY_AIDS };

// Pre-written aids for core, Tour de France, core2 and author-interview words.
// Hand-made MEMORY_AIDS win over these; gender comes from the vocab forms.
export const PREGENERATED_AIDS = Object.fromEntries(
  [...CORE_AID_ROWS, ...TDF_AID_ROWS, ...CORE2_AID_ROWS, ...INTERVIEW_AID_ROWS]
    .map(([fr, emoji, keyword, scene]) => [fr, { emoji, keyword, scene, reviewed: false }])
);

const PROFILE_KEY = "fransk-user-profile";       // global key, shared with utils.jsx
const CUSTOM_KEY = "fransk-memory-aid-custom";   // user-edited hooks: { [fr]: "text" }
const CACHE_KEY = "fransk-memory-aid-cache";     // AI-generated aids: { [fr]: aid }
export const LOG_KEY = "fransk-memory-aid-log";  // { [fr]: { aidShown, aided:{c,t}, unaided:{c,t} } }

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

// "__proto__" can't be a plain-object key, so such a word simply has no aid.
const wordKey = (fr) => { const k = String(fr || "").trim().normalize("NFC"); return k === "__proto__" ? "" : k; };
// Own-property lookup: a word like "constructor" must not hit Object.prototype.
const own = (obj, k) => (obj && Object.hasOwn(obj, k) ? obj[k] : undefined);

// Pre-written hooks and le/la/l' are French only. Other languages share
// spellings (Taxi, Sprint), so a lookup by spelling alone is not enough.
const hasBuiltinAids = () => getActiveLang().builtinMemoryAids;

export function isMemoryAidEnabled() {
  return readJson(PROFILE_KEY, {})?.memoryAid === true;
}

// ── Gender ──────────────────────────────────────────────────────────────────
const startsWithVowelSound = (w) => /^[aeiouyhàâæéèêëîïôœûù]/i.test(w);

// Returns { gender: "m"|"f", article: "le"|"la"|"l'" } or null when unknown
// or when the active language is not French.
// Colour is never the only signal: the article text is always rendered with it.
export function wordGender(card, aid = null) {
  const fr = wordKey(card?.fr);
  if (!hasBuiltinAids() || !fr || fr.includes(" ")) return null;
  let gender = aid?.gender || MEMORY_AIDS[fr]?.gender || null;
  if (!gender) {
    const forms = Array.isArray(card?.forms) ? card.forms : [];
    const sing = forms.find(f => Array.isArray(f) && f[1] === "n");
    const head = String(sing?.[0] || "").toLowerCase();
    if (head.startsWith("le ") || head.startsWith("un ")) gender = "m";
    else if (head.startsWith("la ") || head.startsWith("une ")) gender = "f";
  }
  if (gender !== "m" && gender !== "f") return null;
  const article = startsWithVowelSound(fr) ? "l'" : gender === "m" ? "le" : "la";
  return { gender, article };
}

// ── Lookup ──────────────────────────────────────────────────────────────────
// Returns { emoji, keyword, scene, gender, source, reviewed, customText } or null.
export function getMemoryAid(card) {
  const fr = wordKey(card?.fr);
  if (!fr) return null;
  const builtinAids = hasBuiltinAids();
  const builtin = builtinAids ? own(MEMORY_AIDS, fr) : null;
  const pregenerated = builtinAids ? own(PREGENERATED_AIDS, fr) : null;
  const generated = own(readJson(CACHE_KEY, {}), fr);
  const base = builtin ? { ...builtin, source: "builtin" }
    : pregenerated ? { ...pregenerated, source: "pregenerated" }
    : generated ? { ...generated, source: "generated" } : null;
  if (!base) return null;
  const customText = own(readJson(CUSTOM_KEY, {}), fr);
  return { ...base, emoji: base.emoji || "", customText: typeof customText === "string" && customText.trim() ? customText : null };
}

export function hookText(aid) {
  if (!aid) return "";
  if (aid.customText) return aid.customText;
  return aid.keyword ? `«${aid.keyword}» – ${aid.scene}` : aid.scene || "";
}

export function saveCustomHook(fr, text) {
  const k = wordKey(fr);
  if (!k) return;
  const store = readJson(CUSTOM_KEY, {});
  if (text && text.trim()) store[k] = text.trim().slice(0, 300);
  else delete store[k];
  writeJson(CUSTOM_KEY, store);
}

// Goals whose words have no fixed list (AI-generated at runtime), so their aids
// are generated automatically the first time a word is shown.
export const AUTO_GENERATE_GOALS = new Set(["core3"]);

export function shouldAutoGenerate(card) {
  return isMemoryAidEnabled() && AUTO_GENERATE_GOALS.has(card?.goal) && !getMemoryAid(card)
    && (typeof navigator === "undefined" || navigator.onLine !== false);
}

// ── Generation (Sonnet via proxy) ────────────────────────────────────────────
export function buildAidPrompt(card) {
  const p = card.phonetic || card.p || "";
  const lang = getActiveLang();
  return `${lang.nameEn} word: "${card.fr}" = Norwegian "${card.no}".${p ? ` Pronounced (Norwegian spelling): ${p}.` : ""}
Make a keyword-method memory hook for a Norwegian A1 learner with dyslexia.
keyword: a Norwegian word or short phrase that SOUNDS like the ${lang.nameEn} word.${lang.promptExamples.memoryNote}
scene: one short, vivid Norwegian sentence (max 14 words) linking the keyword to the meaning.
emoji: one emoji picturing the meaning ONLY if it is a concrete thing, else "".
gender: "m" or "f" if it is a noun, else "".
Reply ONLY JSON: {"keyword":"","scene":"","emoji":"","gender":""}`;
}

export function parseAidResponse(text) {
  const match = String(text || "").match(/\{[\s\S]*\}/);
  if (!match) return null;
  let obj;
  try { obj = JSON.parse(match[0]); } catch { return null; }
  const keyword = String(obj.keyword || "").trim().slice(0, 40);
  const scene = String(obj.scene || "").trim().slice(0, 160);
  if (!keyword || !scene) return null;
  const emoji = String(obj.emoji || "").trim();
  return {
    keyword, scene,
    // Only keep a short pictographic string; anything else is dropped (no fake pictures).
    emoji: emoji && emoji.length <= 8 && !/[a-z0-9]/i.test(emoji) ? emoji : "",
    gender: obj.gender === "m" || obj.gender === "f" ? obj.gender : "",
    reviewed: false,
  };
}

export async function generateMemoryAid(card, { signal, background } = {}) {
  let res;
  try {
    res = await proxyFetch({
      model: "claude-sonnet-5-6", // same model ChatScreen uses, so the proxy accepts it
      max_tokens: 1000,
      system: "Respond only with a valid JSON object, no markdown.",
      messages: [{ role: "user", content: buildAidPrompt(card) }],
    }, { signal, timeoutMs: 20000, background });
  } catch {
    throw new Error(SERVICE_UNREACHABLE_MSG);
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON body */ }
  // No JSON body (or 404) means we never reached the Worker proxy.
  if (!res.ok) throw new Error(data && res.status !== 404 ? apiErrorText(data, res.status) : SERVICE_UNREACHABLE_MSG);
  const text = data?.content?.find?.(b => b.type === "text")?.text || "";
  const aid = parseAidResponse(text);
  if (!aid) throw new Error("Fikk ikke laget huskehjelp. Prøv igjen.");
  const key = wordKey(card.fr);
  if (key) {
    const store = readJson(CACHE_KEY, {});
    store[key] = { ...aid, generatedAt: Date.now() };
    writeJson(CACHE_KEY, store);
  }
  return getMemoryAid(card);
}

// ── Measurement ─────────────────────────────────────────────────────────────
const emptyEntry = () => ({ aidShown: false, aided: { correct: 0, total: 0 }, unaided: { correct: 0, total: 0 } });

export function markAidShown(fr) {
  if (!isMemoryAidEnabled()) return;
  const k = wordKey(fr);
  if (!k) return;
  const log = readJson(LOG_KEY, {});
  const entry = own(log, k) || emptyEntry();
  if (entry.aidShown) return;
  entry.aidShown = true;
  entry.firstShown = Date.now();
  log[k] = entry;
  writeJson(LOG_KEY, log);
}

// Called from logWordAnswer. An answer counts as aided when the word's aid was
// shown before it. "close" counts as correct, matching how exercises pass it.
export function recordAidAnswer(fr, result) {
  if (!isMemoryAidEnabled()) return;
  const k = wordKey(fr);
  if (!k || !result) return;
  const log = readJson(LOG_KEY, {});
  const entry = own(log, k) || emptyEntry();
  const bucket = entry.aidShown ? entry.aided : entry.unaided;
  bucket.total += 1;
  if (result !== "wrong") bucket.correct += 1;
  log[k] = entry;
  writeJson(LOG_KEY, log);
}

export function aidStats() {
  const log = readJson(LOG_KEY, {});
  const sum = { aided: { correct: 0, total: 0 }, unaided: { correct: 0, total: 0 } };
  for (const e of Object.values(log)) {
    for (const b of ["aided", "unaided"]) {
      sum[b].correct += e?.[b]?.correct || 0;
      sum[b].total += e?.[b]?.total || 0;
    }
  }
  const rate = ({ correct, total }) => (total ? Math.round((correct / total) * 100) : null);
  return {
    aided: { ...sum.aided, rate: rate(sum.aided) },
    unaided: { ...sum.unaided, rate: rate(sum.unaided) },
  };
}

export function formatAidStats(stats = aidStats()) {
  const f = (s) => (s.rate == null ? "–" : `${s.rate} %`);
  return `Ord med huskehjelp: ${f(stats.aided)} riktig · uten: ${f(stats.unaided)}`;
}
