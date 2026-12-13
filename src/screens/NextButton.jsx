import { useEffect, useRef } from "react";
import { PrimaryButton } from "../components/frame/index.js";

// Primary "next" button that takes focus, so Enter moves on. Focus is delayed one
// tick: the Enter that submitted the answer must not also press this button.
export default function NextButton({ children, onClick }) {
  const ref = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.querySelector("button")?.focus({ preventScroll: true }), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <div ref={ref} style={{ width: "100%", display: "flex", justifyContent: "center" }}>
      <PrimaryButton reveal onClick={onClick}>{children}</PrimaryButton>
    </div>
  );
}
