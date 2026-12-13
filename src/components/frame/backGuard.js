import { useEffect, useRef } from "react";

// The phone's back button (App.jsx popstate) asks the newest open screen part
// first: a word card closes, an exercise asks «Vil du avslutte …?». A handler
// returns true when it took care of the back press.
const handlers = [];

export function handleBackPress() {
  for (let i = handlers.length - 1; i >= 0; i--) {
    if (handlers[i].current?.()) return true;
  }
  return false;
}

export function useBackHandler(handler, active = true) {
  const ref = useRef(handler);
  useEffect(() => { ref.current = handler; });
  useEffect(() => {
    if (!active) return undefined;
    handlers.push(ref);
    return () => { const i = handlers.indexOf(ref); if (i >= 0) handlers.splice(i, 1); };
  }, [active]);
}
