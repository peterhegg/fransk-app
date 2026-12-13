// Correct = check, wrong = cross, close = tilde. Colour comes from currentColor.
export default function FeedbackIcon({ kind, size = 22 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false, style: { flexShrink: 0 } };
  if (kind === "correct") return <svg {...common}><circle cx="12" cy="12" r="10" strokeWidth="2" /><path d="M7.5 12.5l3 3 6-6.5" /></svg>;
  if (kind === "wrong" || kind === "retry") return <svg {...common}><circle cx="12" cy="12" r="10" strokeWidth="2" /><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="10" strokeWidth="2" /><path d="M7.5 13c1.2-1.6 2.6-1.6 3.8-.6s2.6 1 3.8-.6" /></svg>;
}
