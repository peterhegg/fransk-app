import { NAV_H } from "../GameUI.jsx";
import ProgressBar from "./ProgressBar.jsx";
import { useExitConfirm } from "./ExerciseFrame.jsx";
import { BUTTON_TEXT, GAME_EXIT_TEXT } from "./instructions.js";

// Lighter shell for games: same top bar parts, colours, buttons and feedback as
// ExerciseFrame, but the game owns its layout. Leaving mid-round asks first
// («Runden blir ikke lagret.»), timed games too; start/result screens pass confirmExit={false}.
export default function GameShell({
  title, icon, onBack, right, progress, answered = 0, confirmExit = true, bottomNav, children,
}) {
  const [requestBack, dialog] = useExitConfirm(onBack, answered, confirmExit, GAME_EXIT_TEXT);
  return (
    <div style={{ minHeight: "100dvh", background: "var(--bg)", display: "flex", flexDirection: "column", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: `calc(${NAV_H}px + var(--game-nav-gap) + env(safe-area-inset-bottom, 0px))` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "calc(env(safe-area-inset-top, 20px) + var(--game-top-pad)) 12px var(--game-top-pad-bottom)", flexShrink: 0 }}>
        <button onClick={requestBack} className="ex-btn" style={{ flexShrink: 0, minWidth: 64, minHeight: 44, padding: "0 4px", background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", fontFamily: "var(--font-body)", cursor: "pointer", textAlign: "left", whiteSpace: "nowrap" }}>
          ← {BUTTON_TEXT.back}
        </button>
        <h1 style={{ margin: 0, flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, minWidth: 0, textAlign: "center", lineHeight: 1.4, fontFamily: "var(--font-display)", fontSize: "var(--ex-instruction-size)", fontWeight: 500, color: "var(--text)" }}>
          {icon && <span aria-hidden="true">{icon}</span>}
          <span lang="no" style={{ minWidth: 0, overflowWrap: "anywhere", hyphens: "auto" }}>{title}</span>
        </h1>
        <div style={{ flexShrink: 0, minWidth: 44, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8 }}>{right}</div>
      </div>
      {progress && <ProgressBar done={progress.done} total={progress.total} />}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "var(--game-pad)", gap: "var(--ex-gap)" }}>{children}</div>
      {bottomNav}
      {dialog}
    </div>
  );
}
