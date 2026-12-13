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

// A one-off timeout with the same rule, for the auto-advance between questions: it
// holds while the dialog is open and then waits only the time that was left.
// `delay` null = nothing pending. It fires once; unmounting drops it.
export function useGameTimeout(onDone, delay) {
  const paused = useExitDialogOpen();
  const done = useRef(onDone);
  const left = useRef(delay);
  useEffect(() => { done.current = onDone; });
  useEffect(() => { left.current = delay; }, [delay]);
  useEffect(() => {
    if (paused || left.current == null) return undefined;
    const since = Date.now();
    const id = setTimeout(() => {
      left.current = null;
      done.current();
    }, left.current);
    return () => {
      clearTimeout(id);
      if (left.current != null) left.current = Math.max(0, left.current - (Date.now() - since));
    };
  }, [delay, paused]);
}
