import { useEffect } from "react";

// Focuses the frame's fixed bottom button once an answer is shown, so Enter moves
// on. Delayed one tick: the Enter that submitted the answer must not press it too.
export function useFocusPrimary(active, key) {
  useEffect(() => {
    if (!active) return undefined;
    const t = setTimeout(() => document.querySelector("[data-action-bar] button")?.focus({ preventScroll: true }), 0);
    return () => clearTimeout(t);
  }, [active, key]);
}
