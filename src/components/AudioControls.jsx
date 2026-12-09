import { useState } from "react";
import { LISTENING_SPEEDS, loadListeningSpeed, saveListeningSpeed } from "../tts.js";

export function AutoPlayToggle({ autoPlay, onToggle }) {
  if (!onToggle) return <div style={{ width: 40 }} />;
  return (
    <button onClick={onToggle} title={autoPlay ? "Skru av automatisk uttale" : "Skru på automatisk uttale"}
      style={{ background: "none", border: "none", cursor: "pointer", color: autoPlay ? "var(--cream)" : "var(--text-subtle)", fontSize: 20, padding: "4px", borderRadius: 8, width: 40, display: "flex", justifyContent: "flex-end" }}>
      {autoPlay ? "🔊" : "🔇"}
    </button>
  );
}

export function SpeakButton({ onClick, slow, label }) {
  const text = label ?? (slow ? "Sakte" : "Les opp");
  return (
    <button onClick={onClick}
      style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: "6px 14px", cursor: "pointer", fontSize: 13, color: "var(--text-subtle)", fontFamily: "var(--font-body)", display: "flex", alignItems: "center", gap: 5 }}>
      {slow ? "🐢" : "🔊"} <span style={{ fontSize: 11 }}>{text}</span>
    </button>
  );
}

// Slow / normal / fast toggle for listening exercises; the choice is remembered.
export function useListeningSpeed() {
  const [speed, setSpeed] = useState(loadListeningSpeed);
  const choose = (id) => { setSpeed(id); saveListeningSpeed(id); };
  return [speed, choose];
}

export function ListeningSpeedControl({ speed, onChange }) {
  return (
    <div role="radiogroup" aria-label="Taletempo" style={{ display: "flex", gap: 4, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 3 }}>
      {LISTENING_SPEEDS.map(s => {
        const active = s.id === speed;
        return (
          <button key={s.id} role="radio" aria-checked={active} onClick={() => onChange(s.id)}
            style={{ background: active ? "var(--cream)" : "none", color: active ? "var(--on-accent)" : "var(--text-subtle)", border: "none", borderRadius: 9, padding: "8px 14px", minHeight: 36, fontSize: 13, fontWeight: active ? 600 : 400, cursor: "pointer", fontFamily: "var(--font-body)" }}>
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
