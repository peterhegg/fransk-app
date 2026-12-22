// Interview simulator: persona prompt, request building, reply parsing and the
// end-of-session feedback call. Pure functions + two thin Worker calls.
//
// Cost design: turns run on Haiku (≈US$0.003 per turn). The single end-of-session
// feedback call runs on Sonnet because grammar corrections in French are where
// quality matters; it falls back to Haiku if Sonnet is unavailable. Both go
// through the existing Worker proxy, so its rate limits and daily budget apply.
import { proxyFetch, apiErrorText } from "../api.js";

export const TURN_MODEL = "claude-haiku-4-5-20251001";
export const FEEDBACK_MODEL = "claude-sonnet-5-6";
export const FEEDBACK_FALLBACK_MODEL = TURN_MODEL;

export const PERSONA_NAME = "Étienne Vauclair";
export const LEVELS = ["A2", "B1"];
export const SOFT_TURN_LIMIT = 12;      // suggest ending after this many learner turns
export const MIN_TURNS_FOR_FEEDBACK = 2;
const MAX_HISTORY_MESSAGES = 16;        // Worker accepts 20; keep headroom for the opener
const MAX_REPLY_CHARS = 600;

export const OPENING = {
  fr: "Bonjour. Asseyez-vous, je vous en prie. Posez votre première question.",
  no: "God dag. Sett deg, vær så snill. Still ditt første spørsmål.",
};
const START_MARKER = "Commençons l'entretien.";

const LEVEL_RULES = {
  A2: "LEVEL A2: 1–2 short sentences (max 15 words each). Present tense and passé composé only. Common everyday words. No subjunctive, no idioms, no literary words.",
  B1: "LEVEL B1: 2–3 sentences (max 22 words each). Imparfait, futur and simple conditional allowed. Some abstract vocabulary. No long literary sentences, no rare words.",
};

export function personaSystemPrompt(level = "A2") {
  const rules = LEVEL_RULES[level] || LEVEL_RULES.A2;
  return `You play ${PERSONA_NAME}, a FICTIONAL French novelist, in a practice interview with a Norwegian adult learning French. You are not a real person. Never claim to be a real author, never imitate a real author's voice, never mention or quote real writers, and never invent quotes attributed to real people. If asked about real authors, politicians or events, say briefly in character that you prefer to talk about your own work.

CHARACTER: about 60, reserved, dry, slightly melancholic, polite but not warm. You answer briefly and sometimes with a short pause ("…"). You are a little demanding: if a question is vague or too broad, ask the learner to be more precise ("Précisez, s'il vous plaît."). Your invented books are novels about office life, loneliness in provincial towns and family silences. Titles you may use: « Le Dernier Étage », « Les Jours ouvrables ». Keep invented facts consistent during the session. You do not ask questions back unless you need clarification.

${rules}
Always speak French. Never switch to Norwegian or English in "reply". Do not praise or correct the learner's French during the interview; just answer as the author would.

REPAIR REQUESTS: If the learner asks you to repeat, speak more slowly, say it another way, explain a word or give an example, do exactly that: repeat the same content with simpler words and shorter sentences, or give one concrete example. Keep the character.

If the learner writes something that is not a question (a statement, a greeting, thanks), react briefly in character and wait for the next question.

OUTPUT: valid JSON only, no markdown: {"reply":"your French answer","no":"natural Norwegian bokmål translation of reply"}`;
}

// history items: { role: "user" | "assistant", fr, no? }
export function buildTurnMessages(history) {
  const mapped = history.map(m => ({
    role: m.role,
    content: m.role === "assistant" ? JSON.stringify({ reply: m.fr, no: m.no || "" }) : m.fr,
  }));
  let messages = [{ role: "user", content: START_MARKER }, ...mapped];
  if (messages.length > MAX_HISTORY_MESSAGES) {
    messages = messages.slice(-MAX_HISTORY_MESSAGES);
    while (messages.length && messages[0].role !== "user") messages.shift();
  }
  return messages;
}

const clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Tolerant: valid JSON, truncated JSON (max_tokens) or plain text.
export function parseTurnReply(text) {
  const raw = String(text || "").replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  if (!raw) return null;
  const obj = raw.match(/\{[\s\S]*\}/);
  if (obj) {
    try {
      const p = JSON.parse(obj[0]);
      const fr = clean(p.reply, MAX_REPLY_CHARS);
      if (fr) return { fr, no: clean(p.no, MAX_REPLY_CHARS) };
    } catch { /* fall through to regex */ }
  }
  const m = raw.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (m) {
    let fr = m[1];
    try { fr = JSON.parse(`"${m[1]}"`); } catch { /* keep raw */ }
    const n = raw.match(/"no"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    let no = n ? n[1] : "";
    try { no = n ? JSON.parse(`"${n[1]}"`) : ""; } catch { /* keep raw */ }
    fr = clean(fr, MAX_REPLY_CHARS);
    if (fr) return { fr, no: clean(no, MAX_REPLY_CHARS) };
  }
  if (!raw.startsWith("{")) return { fr: clean(raw, MAX_REPLY_CHARS), no: "" };
  return null;
}

export class SimulatorError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function postMessages(body, signal, timeoutMs) {
  let res;
  try {
    res = await proxyFetch(body, { signal, timeoutMs });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new SimulatorError(0, "Ingen kontakt med tjenesten. Sjekk nettet og prøv igjen.");
  }
  let data = {};
  try { data = await res.json(); } catch { /* handled below */ }
  if (!res.ok) throw new SimulatorError(res.status, apiErrorText(data, res.status));
  return data.content?.find(b => b.type === "text")?.text || "";
}

export async function requestTurn({ level, history, signal }) {
  const text = await postMessages({
    model: TURN_MODEL, max_tokens: 400,
    system: personaSystemPrompt(level),
    messages: buildTurnMessages(history),
  }, signal, 30000);
  const reply = parseTurnReply(text);
  if (!reply) throw new SimulatorError(502, "Svaret kunne ikke leses. Prøv igjen.");
  return reply;
}

// ── End-of-session feedback ─────────────────────────────────────────────────
const FEEDBACK_SYSTEM = `You review the FRENCH of a Norwegian adult learner (level A2–B1, has dyslexia) after a practice interview. The learner's lines are marked "L:", the interviewer's "É:". Some L lines are speech-recognition transcripts, some are typed.

Write feedback in Norwegian bokmål. Pick the 2–3 most useful corrections (never more than 3). Only correct real errors in grammar, verb forms, gender/agreement, missing articles, word choice or word order. Do NOT correct punctuation, capital letters, accents, or spelling that sounds identical (speech-recognition artefacts, dyslexia). Quote "said" EXACTLY as the learner wrote it. If there is no clear error, return an empty corrections array and say so in "praise". Be kind and concrete; no long explanations.

Valid JSON only, no markdown:
{"praise":"one short Norwegian sentence about what went well","corrections":[{"said":"exact words from L","better":"corrected French","why":"Norwegian, max 15 words"}],"next":"one short Norwegian tip for next time"}`;

// turns: [{ role, fr }] (the whole session). Keeps the most recent part within the Worker's per-message cap.
export function buildFeedbackTranscript(turns, cap = 3600) {
  const lines = turns.map(t => (t.role === "user" ? `L: ${clean(t.fr, 300)}` : `É: ${clean(t.fr, 120)}`));
  let out = [];
  let size = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (size + lines[i].length + 1 > cap) break;
    out.unshift(lines[i]);
    size += lines[i].length + 1;
  }
  while (out.length && !out[0].startsWith("L:") && out.length > 1) out.shift();
  return out.join("\n");
}

const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();

// Validates the model output. A correction is kept only when its "said" really
// occurs in something the learner wrote, so invented quotes are dropped.
export function parseFeedback(text, userLines) {
  const m = String(text || "").match(/\{[\s\S]*\}/);
  if (!m) return null;
  let p;
  try { p = JSON.parse(m[0]); } catch { return null; }
  if (!p || typeof p !== "object") return null;
  const haystack = userLines.map(norm);
  const corrections = (Array.isArray(p.corrections) ? p.corrections : [])
    .filter(c => c && typeof c.said === "string" && typeof c.better === "string" && typeof c.why === "string")
    .map(c => ({ said: clean(c.said, 200), better: clean(c.better, 200), why: clean(c.why, 200) }))
    .filter(c => c.said && c.better && norm(c.said) !== norm(c.better))
    .filter(c => haystack.some(l => l.includes(norm(c.said))))
    .slice(0, 3);
  const praise = clean(p.praise, 300);
  const next = clean(p.next, 300);
  if (!praise && !corrections.length && !next) return null;
  return { praise, corrections, next };
}

export async function requestFeedback({ turns, signal }) {
  const userLines = turns.filter(t => t.role === "user").map(t => t.fr);
  const body = (model) => ({
    model, system: FEEDBACK_SYSTEM,
    max_tokens: 2000,
    messages: [{ role: "user", content: buildFeedbackTranscript(turns) }],
  });
  let text;
  try {
    text = await postMessages(body(FEEDBACK_MODEL), signal, 40000);
  } catch (e) {
    // Rate limit, budget or no device key: the same Worker would refuse the fallback too.
    if (e?.name === "AbortError" || [401, 403, 429].includes(e?.status)) throw e;
    text = await postMessages(body(FEEDBACK_FALLBACK_MODEL), signal, 30000);
  }
  const fb = parseFeedback(text, userLines);
  if (!fb) throw new SimulatorError(502, "Tilbakemeldingen kunne ikke leses. Prøv igjen.");
  return fb;
}
