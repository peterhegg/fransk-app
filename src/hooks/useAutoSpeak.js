import { useEffect } from "react";

// Speak `text` after `delay` ms whenever it becomes enabled or the text changes.
// Shared by the exercise screens for "auto-play the word" and "speak the answer once checked".
export function useAutoSpeak(speak, text, enabled, delay = 400) {
  useEffect(() => {
    if (!enabled || !text) return;
    const t = setTimeout(() => speak(text), delay);
    return () => clearTimeout(t);
  }, [speak, text, enabled, delay]);
}
