import { useEffect, useRef } from "react";
import { useExitDialogOpen } from "./chrome.js";

// The clock for every timed game: calls onTick once a second while `running`,
// and stands still while a «Vil du avslutte?» dialog is open. The part of a
// second already spent is kept, so opening the dialog gives no free time.
export function useGameClock(onTick, running = true, every = 1000) {
  const paused = useExitDialogOpen();
  const tick = useRef(onTick);
  const left = useRef(every);
  useEffect(() => { tick.current = onTick; });
  useEffect(() => {
    if (!running || paused) return undefined;
    let since = Date.now();
    let id = setTimeout(function fire() {
      left.current = every;
      since = Date.now();
      id = setTimeout(fire, every);
      tick.current();
    }, left.current);
    return () => {
      clearTimeout(id);
      left.current = Math.max(0, left.current - (Date.now() - since));
    };
  }, [running, paused, every]);
}
