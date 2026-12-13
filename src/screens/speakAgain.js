import { isSpeakingText, stop } from "../tts.js";

// The app's speak() is an on/off switch: the same text again while it plays stops it.
// A listen button must never stop the sound, it plays the word, or plays it again from the start.
// Wrap the speak prop once (useMemo) and hand the wrapper to the buttons and to SpeakableWord.
export function restartable(speak) {
  if (typeof speak !== "function") return speak;
  if (speak.restarts) return speak;
  const wrapped = (text, rate) => {
    if (isSpeakingText(text)) stop();
    speak(text, rate);
  };
  wrapped.restarts = true;
  return wrapped;
}
