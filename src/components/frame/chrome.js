import { useEffect, useSyncExternalStore } from "react";

// While an exercise shows its fixed button row (ActionBar), the bottom menu
// steps aside, so the two never overlap. No screen list to keep up to date.
let actionBars = 0;
const listeners = new Set();
const emit = () => listeners.forEach(l => l());
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const snapshot = () => actionBars > 0;

export function useActionBarMounted() {
  useEffect(() => {
    actionBars++; emit();
    return () => { actionBars--; emit(); };
  }, []);
}

export function useActionBarShown() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
