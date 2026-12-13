import { Instruction } from "./ExerciseFrame.jsx";
import { PrimaryButton } from "./Buttons.jsx";
import { GAME_TEXT } from "./instructions.js";
import { formatScore } from "./gameRecord.js";

// Start screen for a game: what to do (one sentence), mode choice, record, Start.
// modes: [{ id, label, sub? }]; leave out for games with one mode.
export default function GameStart({ icon, title, instruction, modes, mode, onMode, record, unit = "points", onStart, startLabel = GAME_TEXT.start, children }) {
  return (
    <div style={{ flex: 1, width: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: "var(--ex-gap)", textAlign: "center" }}>
      {icon && <div aria-hidden="true" style={{ fontSize: 52, lineHeight: 1 }}>{icon}</div>}
      {title && <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "var(--font-size-3xl)", fontWeight: 500, color: "var(--text)" }}>{title}</h2>}
      {instruction && <Instruction>{instruction}</Instruction>}
      {modes?.length > 1 && (
        <div role="radiogroup" aria-label={GAME_TEXT.chooseMode} style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(modes.length, 2)}, 1fr)`, gap: 10 }}>
          {modes.map(m => (
            <button key={m.id} role="radio" aria-checked={m.id === mode} className="ex-option press" aria-pressed={m.id === mode} onClick={() => onMode?.(m.id)}>
              <span style={{ display: "block", fontWeight: 600 }}>{m.label}</span>
              {m.sub && <span style={{ display: "block", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>{m.sub}</span>}
            </button>
          ))}
        </div>
      )}
      <div data-record style={{ fontSize: "var(--ex-body-size)", color: "var(--text-muted)" }}>
        {record == null ? GAME_TEXT.noRecord : <>{GAME_TEXT.record}: <strong style={{ color: "var(--text)" }}>{formatScore(record, unit)}</strong></>}
      </div>
      {children}
      <PrimaryButton onClick={onStart}>{startLabel}</PrimaryButton>
    </div>
  );
}
