// AI-made "Tour-kommentar" lines that reuse words from the learner's word bank.
// Generated through the Worker proxy (same model as Huskehjelp), cached locally and
// mixed into rounds by buildRound(). Without network, or when the proxy fails, rounds
// simply use the hand-written lines: nothing here is required for the exercise to work.
import { proxyFetch } from "../api.js";
import { selectExerciseWords } from "../utils.jsx";
import { isLearning } from "./progress.js";

export const TOUR_GEN_KEY = "fransk-tour-generated";
const CACHE_MAX = 120;
export const GEN_BATCH = 4;
const LEVEL_HINT = {
  1: "5-7 ord, én opplysning, presens",
  2: "7-11 ord, to opplysninger (f.eks. hvem + hvor), presens",
  3: "11-18 ord, flere opplysninger med tall eller tidsavstand, naturlig rask TV-kommentar",
};

export function loadGenerated() {
  try {
    const v = JSON.parse(localStorage.getItem(TOUR_GEN_KEY));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

function saveGenerated(items) {
  try { localStorage.setItem(TOUR_GEN_KEY, JSON.stringify(items.slice(-CACHE_MAX))); } catch { /* quota or private mode */ }
}

// Up to `n` bank words to build lines around: Tour de France words first, then words
// still being learned (selectExerciseWords already favours low points and due words).
export function pickPromptWords(words, n = 8) {
  const learning = (words || []).filter(w => w && w.fr && isLearning(w));
  const tdf = learning.filter(w => w.goal === "tdf");
  const rest = learning.filter(w => w.goal !== "tdf");
  const picked = [...selectExerciseWords(tdf, n), ...selectExerciseWords(rest, n)];
  return picked.slice(0, n);
}

export function buildPrompt(level, words) {
  const list = words.map(w => `${w.fr} = ${w.no}`).join(", ");
  return `Lag ${GEN_BATCH} korte franske setninger slik en TV-kommentator sier dem under Tour de France, for en norsk A2-elev med dysleksi.
Bruk minst ett ord fra ORDBANK i hver setning: ${list}
Lengde: ${LEVEL_HINT[level] || LEVEL_HINT[2]}. Ord på A2-nivå, men naturlig kommentatorfransk (échappée, peloton, maillot jaune, écart, col, sprint, attaque ...). Bruk tall og tidsavstander der det passer. Ikke bruk ekte rytternavn; bruk nasjonalitet eller trøyefarge (le Norvégien, le maillot jaune).
For hver setning:
- "no": naturlig norsk oversettelse
- "p": norsk lydskrift med små bokstaver: nasalvokal uten n/m (an/en/on -> å, in/ain/un -> æ), ch/j -> sj, ou -> u, u -> y, oi -> wa, eu -> ø, stum slutt-e skrives ikke, aldri bokstavene c, q, x, h
- "q": ett enkelt forståelsesspørsmål på norsk (hvem angriper, avstanden, hvor i løpet ...)
- "correct": riktig svar på norsk (kort)
- "wrong": 3 korte, plausible feil svar på norsk
- "words": hvilke ord fra ORDBANK setningen bruker (fransk grunnform)
Svar KUN med JSON-array, ingen markdown:
[{"fr":"...","no":"...","p":"...","q":"...","correct":"...","wrong":["...","...","..."],"words":["..."]}]`;
}

// Parses and validates the model answer. Returns cleaned items (may be empty).
export function parseGenerated(text, level, now = Date.now()) {
  const m = String(text || "").match(/\[[\s\S]*\]/);
  if (!m) return [];
  let arr;
  try { arr = JSON.parse(m[0]); } catch { return []; }
  if (!Array.isArray(arr)) return [];
  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  return arr.map((o, n) => {
    const fr = str(o?.fr, 220), no = str(o?.no, 220), q = str(o?.q, 140), correct = str(o?.correct, 80);
    const p = str(o?.p, 260).toLowerCase();
    const wrong = [...new Set((Array.isArray(o?.wrong) ? o.wrong : []).map(w => str(w, 80)).filter(w => w && w !== correct))].slice(0, 3);
    if (!fr || !no || !p || !q || !correct || wrong.length < 2) return null;
    return { id: `g${now}-${n}`, level, fr, no, p, q, correct, wrong, reviewed: false, source: "ai", generatedAt: now };
  }).filter(Boolean);
}

// Fetches one batch for `level`, appends it to the cache and returns the new items.
// Throws on network/proxy failure; callers ignore it and keep the hand-written lines.
export async function generateCommentary(level, words, { signal } = {}) {
  const promptWords = pickPromptWords(words);
  if (!promptWords.length) return [];
  const res = await proxyFetch({
    model: "claude-sonnet-5-6", // same model as Huskehjelp, so the proxy accepts it
    max_tokens: 3000,
    system: "You write French Tour de France commentary exercises. Respond only with a valid JSON array, no markdown.",
    messages: [{ role: "user", content: buildPrompt(level, promptWords) }],
  }, { signal, timeoutMs: 30000, background: true });
  if (!res.ok) throw new Error(`proxy ${res.status}`);
  const data = await res.json();
  const text = data?.content?.find?.(b => b.type === "text")?.text || "";
  const items = parseGenerated(text, level);
  if (items.length) saveGenerated([...loadGenerated(), ...items]);
  return items;
}

// True when the cache has fewer than one batch of not-yet-heard lines on this level.
export function needsGeneration(level, answers = []) {
  const heard = new Set((answers || []).map(a => a.id));
  return loadGenerated().filter(i => i.level === level && !heard.has(i.id)).length < GEN_BATCH;
}
