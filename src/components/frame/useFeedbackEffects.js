import { useEffect, useRef } from "react";
import { playFeedback } from "./effects.js";

// Plays sound/vibration once each time `kind` or `key` changes to a new pair.
// The ref guard keeps React StrictMode's double effect run from playing twice.
export function useFeedbackEffects(kind, key, enabled = true) {
  const last = useRef(null);
  useEffect(() => {
    if (!enabled || !kind) return;
    const sig = `${kind}|${key ?? ""}`;
    if (last.current === sig) return;
    last.current = sig;
    playFeedback(kind);
  }, [kind, key, enabled]);
}
