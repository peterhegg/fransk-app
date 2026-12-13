import { LISTENING_SPEEDS } from "../tts.js";

export function AutoPlayToggle({ autoPlay, onToggle }) {
  if (!onToggle) return <div style={{ width: 44 }} />;
  return (
    <button onClick={onToggle} title={autoPlay ? "Skru av automatisk uttale" : "Skru på automatisk uttale"}
      style={{ background: "none", border: "none", cursor: "pointer", color: autoPlay ? "var(--cream)" : "var(--text-subtle)", fontSize: 20, padding: "4px", borderRadius: 8, width: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
      {autoPlay ? "🔊" : "🔇"}
    </button>
  );
}

export function SpeakButton({ onClick, slow, label }) {
  const text = label ?? (slow ? "Sakte" : "Les opp");
  return (
    <button onClick={onClick}
      style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: "6px 14px", minHeight: 44, cursor: "pointer", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontFamily: "var(--font-body)", display: "flex", alignItems: "center", gap: 5 }}>
      {slow ? "🐢" : "🔊"} <span>{text}</span>
    </button>
  );
}

// Slow / normal / fast toggle for listening exercises (state: hooks/useListeningSpeed.js).
// `large` gives 44px touch targets (opt-in so existing screens keep their look).
export function ListeningSpeedControl({ speed, onChange, large = false }) {
  return (
    <div role="radiogroup" aria-label="Taletempo" style={{ display: "flex", gap: 4, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 3 }}>
      {LISTENING_SPEEDS.map(s => {
        const active = s.id === speed;
        return (
          <button key={s.id} role="radio" aria-checked={active} onClick={() => onChange(s.id)}
            style={{ background: active ? "var(--cream)" : "none", color: active ? "var(--on-accent)" : "var(--text-subtle)", border: "none", borderRadius: 9, padding: "8px 14px", minHeight: large ? 44 : 36, fontSize: "var(--ex-small-size)", fontWeight: active ? 600 : 400, cursor: "pointer", fontFamily: "var(--font-body)" }}>
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
