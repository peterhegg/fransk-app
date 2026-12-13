// Decides what the coach says after an attempt: one short, level-adapted line
// driven only by what Azure actually measured. Pure functions, no React.
//
// Rules (pedagogy for an A1/A2 Norwegian learner with dyslexia):
// - score ≥ 85: short praise, no tips.
// - 60–84: ONE line about the word that pulled the score down most.
// - < 60: one line + "listen slowly and try again".
// - Extra lines only behind "Vis mer" (closed by default), and only as many as
//   the learner's level allows.
// - Never invent a sound error: a sound tip needs phoneme names from Azure
//   (or a word-level Omission). Without them the tip is "listen and repeat".
// - Never give word-stress advice: French has no Norwegian-like word stress,
//   and Azure does not measure stress for German either.
import { soundsOfWord, soundOfPhoneme, SOUNDS } from "./sounds.js";
import { activeLocale } from "./locale.js";

export const PRAISE_SCORE = 85;
export const MAX_TIP_WORDS = 12;

// Profile level ("A1", "A1/A2", "A2", "A2/B1", "B1", …) → how many tips in total.
// A mixed level counts as the lower one: the default profile is "A1/A2".
export function tipBudget(level) {
  const l = String(level || "A1/A2").toUpperCase();
  if (l.startsWith("A1")) return 1;
  if (l.startsWith("A2")) return 2;
  return 3;
}

// Advice the coach must never show, whoever wrote it.
const STRESS_ADVICE = /\b(trykk|betoning|betont|stavelse|aksent på|stress)/i;

const words = (s) => String(s || "").trim().split(/\s+/).filter(Boolean);

// One short line: at most MAX_TIP_WORDS words, no line breaks, no markdown.
export function clampTip(text, maxWords = MAX_TIP_WORDS) {
  const clean = String(text || "").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (words(clean).length <= maxWords) return clean;
  // Too long: prefer the first sentence when it fits on its own.
  const first = clean.match(/^.+?[.!?](\s|$)/)?.[0].trim();
  const base = first && words(first).length <= maxWords ? first : clean;
  const w = words(base);
  if (w.length <= maxWords) return base;
  return `${w.slice(0, maxWords).join(" ").replace(/[,;:–-]+$/, "")} …`;
}

export const isUsableTip = (text) => !!text && !STRESS_ADVICE.test(text);

const strip = (w) => String(w || "").toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");

// The word that pulled the score down most (lowest accuracy, omissions first).
export function weakestWord(result) {
  const list = (result?.words || []).filter(w => w && w.word);
  if (!list.length) return null;
  const rank = (w) => (w.error === "Omission" ? -1 : typeof w.accuracy === "number" ? w.accuracy : 0);
  return [...list].sort((a, b) => rank(a) - rank(b))[0];
}

// The lowest-scoring NAMED phoneme of a word, if Azure gave any.
export function weakestPhoneme(word) {
  const named = (word?.phonemes || []).filter(p => p && p.ph && typeof p.accuracy === "number");
  if (!named.length) return null;
  return [...named].sort((a, b) => a.accuracy - b.accuracy)[0];
}

// What the data actually supports saying about one word.
export function evidenceFor(word, locale = activeLocale()) {
  if (!word) return { kind: "none" };
  if (word.error === "Omission") return { kind: "omitted" };
  const ph = weakestPhoneme(word);
  if (ph && ph.accuracy < PRAISE_SCORE) {
    const sound = soundOfPhoneme(ph.ph, locale);
    return sound ? { kind: "sound", sound, phoneme: ph.ph } : { kind: "phoneme", phoneme: ph.ph };
  }
  return { kind: "word" }; // only a word score: we know THAT it was off, not WHY
}

// Locally built line for the weakest word. `phonetic` is the app's own
// Norwegian spelling of the whole reference (only used for single words).
export function localTip({ word, evidence, phonetic, kind }) {
  const w = strip(word.word);
  const say = kind === "word" && phonetic ? ` Si: ${phonetic}.` : "";
  if (evidence.kind === "omitted") return `Du hoppet over «${w}». Si hele setningen rolig.`;
  if (evidence.kind === "sound") return `«${w}»: ${SOUNDS[evidence.sound].short}`;
  return `Hør «${w}» sakte, og si det etter.${say}`;
}

// Typical Norwegian pitfalls in this word, from spelling. Not measured, so it
// is only offered behind "Vis mer" and worded as general advice.
export function typicalHint(word, exclude, locale = activeLocale()) {
  const id = soundsOfWord(word?.word || "", locale).find(s => s !== exclude && SOUNDS[s]?.short);
  return id ? `Vanlig for nordmenn i «${strip(word.word)}»: ${SOUNDS[id].short}` : null;
}

// Previous score for the same text in this session or the log, for "66 → 80".
export function improvement(previousPron, pron) {
  if (typeof previousPron !== "number" || typeof pron !== "number") return null;
  const from = Math.round(previousPron), to = Math.round(pron);
  if (to > from) return { from, to, text: `Bedre enn sist: ${from} → ${to}` };
  return null;
}

/**
 * Everything the result view shows, as plain data.
 * @param result   Azure result (normalized by the Worker)
 * @param summary  from scoring.summarize
 * @param level    profile level string
 * @param kind     "word" | "sentence"
 * @param phonetic optional app phonetic for a single word
 * @param coach    optional Claude reply { tips: [{ word, tip }] } (already validated by the Worker)
 * @param previousPron score of the last attempt at the same text, if any
 */
export function buildFeedback({ result, summary, level, kind = "word", phonetic, coach, previousPron, locale = activeLocale() }) {
  const pron = summary.pron;
  const budget = tipBudget(level);
  const better = improvement(previousPron, pron);

  if (summary.level === "good") {
    return { tone: "good", main: null, more: [], listenAgain: false, improvement: better, retryFirst: false };
  }

  const weak = weakestWord(result);
  const evidence = evidenceFor(weak, locale);
  const coachTips = (coach?.tips || []).map(t => clampTip(t.tip)).filter(isUsableTip);
  // Claude only adds something when Azure measured sounds; otherwise the local line is the honest one.
  const measured = evidence.kind === "sound" || evidence.kind === "phoneme";
  const main = weak ? (measured && coachTips[0]) || localTip({ word: weak, evidence, phonetic, kind }) : null;

  const more = [];
  if (budget > 1) for (const t of coachTips.slice(measured ? 1 : 0)) if (more.length < budget - 1 && t !== main) more.push(t);
  const hint = weak && typicalHint(weak, evidence.sound, locale);
  if (hint && more.length < Math.max(1, budget - 1)) more.push(hint);

  return {
    tone: summary.level, // "ok" | "bad"
    main: main ? clampTip(main) : null,
    more: more.map(t => clampTip(t)),
    listenAgain: summary.level === "bad",
    improvement: better,
    retryFirst: true, // under 85: "Prøv igjen" is the main button
  };
}

// Headline: three steps, words first, score small. Starts with ✓ / Nesten / ✗ so a11y-live announces it.
export function headline(summary) {
  if (summary.pron === null) return { title: "Fikk ikke score", score: null };
  const score = `${Math.round(summary.pron)} av 100`;
  if (summary.level === "good") return { title: "✓ Bra!", score };
  if (summary.level === "ok") return { title: "Nesten!", score };
  return { title: "✗ Øv mer", score };
}

export const PRAISE = ["Flott uttale!", "Det satt!", "Godt jobbet!", "Helt riktig klang!"];
export const praiseFor = (pron) => PRAISE[Math.abs(Math.round(pron || 0)) % PRAISE.length];
