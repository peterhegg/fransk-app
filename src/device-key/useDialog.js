import { useEffect, useRef } from "react";
import { useBackHandler } from "../components/frame/backGuard.js";

// What a dialog on top of the app needs: the phone's back button and Escape close it (and
// only it, not the sheet underneath), Tab stays inside, and focus goes back afterwards.
export function useDialog(onClose) {
  const ref = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useBackHandler(() => { close.current(); return true; });

  useEffect(() => {
    const opener = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      // A dialog opened on top of this one is outside it, and takes its own keys.
      const dialogs = document.querySelectorAll("[data-key-dialog]");
      if (dialogs[dialogs.length - 1] !== ref.current) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); return; }
      if (e.key !== "Tab") return;
      const items = [...ref.current.querySelectorAll("button, input")].filter((el) => !el.disabled);
      if (!items.length) return;
      const [first, last] = [items[0], items[items.length - 1]];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    // Captured, so it comes before the listeners of the screen underneath.
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (opener?.isConnected) opener.focus?.({ preventScroll: true });
    };
  }, []);
  return ref;
}
