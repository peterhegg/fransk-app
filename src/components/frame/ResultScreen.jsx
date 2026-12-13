import { StatCard } from "../GameUI.jsx";
import { RESULT_TEXT, GAME_TEXT } from "./instructions.js";
import { formatScore } from "./gameRecord.js";
import { PrimaryButton, GhostButton } from "./Buttons.jsx";

// End-of-round screen, used inside ExerciseFrame or GameShell.
// stats: [{ label, value, tone: "success" | "error" | "accent" | "neutral" }]
// record: optional { isRecord, previous, score } from submitScore (games).
export default function ResultScreen({ icon = "🎯", title = RESULT_TEXT.title, subtitle, stats = [], primary, secondary, record, unit = "points", children }) {
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--ex-gap)", textAlign: "center" }}>
      <div aria-hidden="true" style={{ fontSize: 52, lineHeight: 1, animation: "celebrate 0.5s var(--ease-spring) both" }}>{icon}</div>
      <div>
        <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "var(--font-size-3xl)", fontWeight: 500, color: "var(--text)" }}>{title}</h2>
        {subtitle && <p style={{ margin: "8px 0 0", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.5 }}>{subtitle}</p>}
      </div>
      {stats.length > 0 && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
          {stats.map(s => <StatCard key={s.label} {...s} />)}
        </div>
      )}
      {record && (
        <div data-record style={{ fontSize: "var(--ex-body-size)", fontWeight: record.isRecord ? 700 : 400, color: record.isRecord ? "var(--fb-correct)" : "var(--text-muted)" }}>
          {record.isRecord ? GAME_TEXT.newRecord : record.previous == null ? GAME_TEXT.noRecord : <>{GAME_TEXT.record}: {formatScore(record.previous, unit)}</>}
        </div>
      )}
      {children}
      <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        {primary && <PrimaryButton reveal onClick={primary.onClick}>{primary.label}</PrimaryButton>}
        {secondary && <GhostButton onClick={secondary.onClick}>{secondary.label}</GhostButton>}
      </div>
    </div>
  );
}
