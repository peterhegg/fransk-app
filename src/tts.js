// Single text-to-speech engine for the whole app (browser speechSynthesis).
// Every screen goes through here so voice choice, Android quirks and long-text
// handling live in one place. Listening exercises may ask for a neural voice clip
// (`neural`); when there is none, the device voice speaks as before.
import { speechLocale, voicePrefix } from "./content.js";
import { hasNeural, getClip, prefetchClips, voiceFor } from "./tts-clips.js";

let voices = [];
let voicesBound = false;
let current = null; // { done, text, chunks, i, utt, fallback, keepAlive, audio, url }
const listeners = new Set();

function loadVoices() {
  voices = window.speechSynthesis?.getVoices() || [];
}

function bindVoices() {
  if (voicesBound || !window.speechSynthesis) return;
  voicesBound = true;
  loadVoices();
  window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
}

// Android Chrome reports voice.lang as "fr_FR"; iOS/desktop use "fr-FR".
const norm = (l) => (l || "").replace("_", "-").toLowerCase();
const QUALITY = /google|enhanced|premium|natural|neural/i;

export function pickVoice() {
  bindVoices();
  if (!voices.length) loadVoices();
  const exact = voices.filter(v => norm(v.lang) === norm(speechLocale));
  const pool = exact.length ? exact : voices.filter(v => norm(v.lang).startsWith(voicePrefix.toLowerCase()));
  return pool.find(v => QUALITY.test(v.name)) || pool[0] || null;
}

function cleanText(text) {
  return String(text || "")
    .replace(/\*\*?(.+?)\*\*?/g, "$1")
    .replace(/[✓✗][^:]*:/g, "")
    .replace(/\n+/g, " ")
    .trim();
}

// Chrome cuts long utterances (~15 s) — speak sentence-sized chunks in turn.
function chunkText(text, max = 220) {
  const sentences = text.replace(/([.!?…])\s+/g, "$1\n").split("\n");
  const chunks = [];
  let buf = "";
  for (const s of sentences) {
    if (buf && (buf + " " + s).length > max) { chunks.push(buf); buf = s; }
    else buf = buf ? buf + " " + s : s;
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function notify(speaking) {
  listeners.forEach(fn => fn(speaking));
}

export function subscribeSpeaking(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const isSpeaking = () => !!current;
export const isSpeakingText = (text) => !!current && current.text === cleanText(text);

function clearCall(call) {
  call.done = true;
  clearTimeout(call.fallback);
  clearInterval(call.keepAlive);
  if (call.audio) { call.audio.onended = call.audio.onerror = null; call.audio.pause(); call.audio = null; }
  if (call.url) { URL.revokeObjectURL(call.url); call.url = null; }
  if (current === call) current = null;
}

function playNext(call, rate, onEnd) {
  const synth = window.speechSynthesis;
  if (call.done) return;
  if (call.i >= call.chunks.length) {
    clearCall(call);
    notify(false);
    onEnd?.();
    return;
  }
  const chunk = call.chunks[call.i++];
  const utt = new SpeechSynthesisUtterance(chunk);
  utt.lang = speechLocale;
  utt.rate = rate;
  const voice = pickVoice();
  if (voice) utt.voice = voice;
  call.utt = utt;

  // Fallback if onend never fires (Chrome/Safari bug).
  clearTimeout(call.fallback);
  const estimatedMs = Math.max(chunk.split(/\s+/).length / (2.5 * rate) * 1000, 2000) + 5000;
  call.fallback = setTimeout(() => {
    if (call.done || call.utt !== utt) return;
    synth.cancel();
    playNext(call, rate, onEnd);
  }, estimatedMs);

  utt.onend = () => { if (call.utt === utt) playNext(call, rate, onEnd); };
  // "interrupted" = our own cancel() from stop()/the next speak(); the caller
  // that interrupted drives what happens next, so don't fire onEnd for it.
  utt.onerror = (e) => {
    if (call.done || call.utt !== utt || e.error === "interrupted") return;
    clearCall(call);
    notify(false);
    onEnd?.();
  };
  synth.speak(utt);
}

// Device voice for a call that is already `current`.
function startDevice(call, rate, onEnd) {
  const synth = window.speechSynthesis;
  if (!synth) { clearCall(call); notify(false); onEnd?.(); return; }
  bindVoices();
  synth.cancel();

  // Chrome Android pauses TTS after ~1 s — poll to resume immediately.
  call.keepAlive = setInterval(() => { if (synth.paused) synth.resume(); }, 250);

  // Chrome Android needs a brief pause after cancel before speak works.
  setTimeout(() => playNext(call, rate, onEnd), 50);
}

// Neural clip for a call that is already `current`; any problem hands over to the device voice.
function startNeural(call, rate, onEnd, voice) {
  const device = () => { if (!call.done) startDevice(call, rate, onEnd); };
  window.speechSynthesis?.cancel();
  getClip(call.text, voice || voiceFor(call.text)).then((blob) => {
    if (call.done) return;
    if (!blob) return device();
    call.url = URL.createObjectURL(blob);
    const audio = new Audio(call.url);
    call.audio = audio;
    audio.preservesPitch = true;
    audio.playbackRate = rate;
    audio.onended = () => { if (call.done) return; clearCall(call); notify(false); onEnd?.(); };
    const failed = () => {
      if (call.done || call.audio !== audio) return;
      audio.onended = audio.onerror = null;
      audio.pause();
      call.audio = null;
      device();
    };
    audio.onerror = failed;
    Promise.resolve(audio.play()).catch(failed);
  }, device);
}

// `neural`: true, or a voice name from tts-clips.js. Rate 1.0 is natural pace for both kinds of voice.
export function speak(text, { rate = 0.85, onEnd, neural = false } = {}) {
  const clean = cleanText(text);
  const useNeural = !!neural && hasNeural();
  if ((!window.speechSynthesis && !useNeural) || !clean) { onEnd?.(); return; }

  if (current) clearCall(current);
  const call = { done: false, text: clean, chunks: chunkText(clean), i: 0, utt: null, fallback: null, keepAlive: null, audio: null, url: null };
  current = call;
  notify(true);

  if (useNeural) startNeural(call, rate, onEnd, typeof neural === "string" ? neural : null);
  else startDevice(call, rate, onEnd);
}

// Fetch neural clips ahead of time for lines about to be played ({ text, voice? } or plain strings).
export function prefetchSpeech(items) {
  if (!hasNeural()) return;
  prefetchClips((items || []).map((it) => (typeof it === "string" ? { text: cleanText(it) } : { ...it, text: cleanText(it?.text) }))).catch(() => {});
}

export function stop() {
  if (current) clearCall(current);
  window.speechSynthesis?.cancel();
  notify(false);
}

// --- Listening speed (user preference for listening exercises) ---
// Browser TTS rate 1.0 is the voice's natural pace; "slow" is for first listens.
export const LISTENING_SPEEDS = [
  { id: "slow", label: "Sakte", rate: 0.7 },
  { id: "normal", label: "Normal", rate: 1.0 },
  { id: "fast", label: "Rask", rate: 1.2 },
];
const LISTENING_SPEED_KEY = "fransk-listening-speed";

export function loadListeningSpeed() {
  try {
    const id = localStorage.getItem(LISTENING_SPEED_KEY);
    if (LISTENING_SPEEDS.some(s => s.id === id)) return id;
  } catch { /* storage unavailable */ }
  return "normal";
}

export function saveListeningSpeed(id) {
  try { localStorage.setItem(LISTENING_SPEED_KEY, id); } catch { /* storage unavailable */ }
}

export const listeningRate = (id) => LISTENING_SPEEDS.find(s => s.id === id)?.rate ?? 1.0;
