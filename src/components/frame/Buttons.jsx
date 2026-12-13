import { revealOnMount } from "../../reveal.js";

const base = {
  width: "100%", maxWidth: "var(--ex-max-width)", minHeight: "var(--ex-touch)", padding: "0 20px",
  borderRadius: "var(--radius-control)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", cursor: "pointer",
};

// Main action (Sjekk svar / Neste). `reveal` scrolls it into view when it appears.
export function PrimaryButton({ children, onClick, disabled, reveal = false, style }) {
  return (
    <button ref={reveal ? revealOnMount : undefined} onClick={onClick} disabled={disabled} className="ex-btn press"
      style={{ ...base, border: "none", fontWeight: 700, background: "var(--cream)", color: "var(--on-accent)", opacity: disabled ? 0.45 : 1, cursor: disabled ? "default" : "pointer", ...style }}>
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, style }) {
  return (
    <button onClick={onClick} className="ex-btn press"
      style={{ ...base, background: "var(--surface-solid)", color: "var(--text)", border: "1.5px solid var(--border)", fontWeight: 500, ...style }}>
      {children}
    </button>
  );
}
