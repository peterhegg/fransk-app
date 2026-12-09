import { useRef } from "react";

// Ref that always holds the latest value, for callbacks used from effects or listeners
// that should not re-run when the callback's identity changes.
export function useLatest(value) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
