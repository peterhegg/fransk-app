// Answer feedback effects: sound + vibration, each behind its own switch in the
// user profile (fxSound / fxVibration; animation is fxAnimation, applied as a
// CSS class by FeedbackBox). Sound is generated with WebAudio (no files, works
// offline) and is skipped while text-to-speech is talking.
import { loadUserProfile } from "../../utils.jsx";
import { isSpeaking } from "../../tts.js";

export const FEEDBACK_KINDS = ["correct", "wrong", "close", "retry"];

export function effectPrefs(profile = loadUserProfile()) {
  return {
    animation: profile.fxAnimation !== false,
    sound: profile.fxSound !== false,
    vibration: profile.fxVibration !== false,
  };
}

// Short, soft patterns. "retry" (first wrong attempt) uses the wrong pattern.
const VIBRATION = { correct: [18], wrong: [45, 35, 45], retry: [45, 35, 45], close: [18] };
const TONES = {
  correct: [{ f: 660, t: 0 }, { f: 880, t: 0.09 }],
  close: [{ f: 600, t: 0 }],
  wrong: [{ f: 300, t: 0 }, { f: 240, t: 0.12 }],
  retry: [{ f: 300, t: 0 }, { f: 240, t: 0.12 }],
};

// Moving things (confetti, pulses, bounces) need both: the animation switch on
// and no "reduce motion" setting on the phone.
export function motionAllowed(profile) {
  if (!effectPrefs(profile).animation) return false;
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// Lets the stylesheet stop CSS animations when the switch is off.
export function applyEffectsMode(profile) {
  document.documentElement.setAttribute("data-fx", effectPrefs(profile).animation ? "on" : "off");
}

export function canVibrate() {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export function vibrate(kind) {
  if (!canVibrate() || !VIBRATION[kind]) return false;
  try { return navigator.vibrate(VIBRATION[kind]); } catch { return false; }
}

let ctx = null;
function audioContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!ctx) { try { ctx = new Ctx(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume?.().catch(() => {});
  return ctx;
}

export function playTone(kind) {
  const tones = TONES[kind];
  if (!tones || isSpeaking()) return false;
  const ac = audioContext();
  if (!ac) return false;
  try {
    const start = ac.currentTime + 0.01;
    for (const { f, t } of tones) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, start + t);
      gain.gain.exponentialRampToValueAtTime(0.12, start + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + t + 0.16);
      osc.connect(gain).connect(ac.destination);
      osc.start(start + t);
      osc.stop(start + t + 0.18);
    }
    return true;
  } catch { return false; }
}

// Plays sound + vibration for one answer, as the switches allow.
export function playFeedback(kind, prefs = effectPrefs()) {
  if (!FEEDBACK_KINDS.includes(kind)) return { sound: false, vibration: false };
  return {
    sound: prefs.sound ? playTone(kind) : false,
    vibration: prefs.vibration ? vibrate(kind) : false,
  };
}
