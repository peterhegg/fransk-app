import { EmptyState } from "./ExerciseFrame.jsx";
import { GhostButton } from "./Buttons.jsx";
import { EMPTY_TEXT, BUTTON_TEXT } from "./instructions.js";

const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

// Shared message when a bank has no or too few words. Put it inside
// ExerciseFrame or GameShell instead of the round (no clock, no empty board).
export default function NotEnoughWords({ icon = "📚", have = 0, need = 1, message, onBack }) {
  const text = message || (have === 0 ? EMPTY_TEXT.none : fill(EMPTY_TEXT.needWords, { need, have }));
  return (
    <div data-empty style={{ flex: 1, width: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 16 }}>
      <EmptyState icon={icon} message={`${text} ${EMPTY_TEXT.howTo}`} />
      {onBack && <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>}
    </div>
  );
}
