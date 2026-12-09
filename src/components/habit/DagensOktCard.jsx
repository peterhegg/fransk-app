import { STEP_DEFS, totalMinutes, planSession, isFinished, resolvedCount, stepCount } from "../../habit/dagensOkt.js";

const wrap = { padding: "0 22px 14px" };
const card = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 16, display: "flex", flexDirection: "column", gap: 12 };
const bigBtn = { width: "100%", minHeight: 64, border: "none", borderRadius: 16, background: "var(--cream)", color: "var(--bg)", fontFamily: "var(--font-body)", fontSize: 19, fontWeight: 700, cursor: "pointer" };
const linkBtn = { background: "none", border: "none", color: "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: 14, minHeight: 44, cursor: "pointer", textDecoration: "underline" };
const label = { fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "var(--cream-deep)" };

const stepName = (id) => STEP_DEFS.find(s => s.id === id)?.label || id;

// Compact home card: one big button for the whole daily session.
export default function DagensOktCard({ session, dueCount, dagensDone, hasQuestion, hasWords, streak, onStart, onResume, onSkip }) {
  const finished = isFinished(session);
  const running = !!session && !finished;

  if (finished) {
    return (
      <div style={wrap}>
        <div style={{ ...card, alignItems: "center", textAlign: "center" }} role="status">
          <div style={{ fontFamily: "var(--font-display)", fontSize: 26, color: "var(--cream)" }}>Ferdig for i dag ✓</div>
          <div style={{ fontSize: 15, color: "var(--text-subtle)", lineHeight: 1.5 }}>
            {streak > 0 ? `${streak} dager på rad. ` : ""}Du kan øve mer under Øv, eller komme tilbake i morgen.
          </div>
        </div>
      </div>
    );
  }

  const ids = running ? session.ids : planSession({ dueCount, dagensDone, hasWords, hasQuestion });
  const minutes = totalMinutes(ids);

  return (
    <div style={wrap}>
      <div style={card}>
        <div style={label}>Dagens økt · ca {minutes} min</div>
        {running ? (
          <>
            <ol aria-label={`Steg ${resolvedCount(session) + 1} av ${stepCount(session)}`} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {session.ids.map(id => {
                const done = session.done.includes(id);
                const skipped = session.skipped.includes(id);
                const current = id === session.current;
                return (
                  <li key={id} aria-current={current ? "step" : undefined} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, color: current ? "var(--text)" : "var(--text-subtle)", fontWeight: current ? 700 : 400 }}>
                    <span aria-hidden="true" style={{ width: 22, textAlign: "center" }}>{done ? "✓" : skipped ? "–" : current ? "▶" : "○"}</span>
                    <span>{stepName(id)}{done ? " (ferdig)" : skipped ? " (hoppet over)" : ""}</span>
                  </li>
                );
              })}
            </ol>
            <button className="press" onClick={onResume} style={bigBtn}>Fortsett: {stepName(session.current)}</button>
            <button onClick={onSkip} style={{ ...linkBtn, alignSelf: "center" }}>Hopp over dette steget</button>
          </>
        ) : (
          <>
            <div style={{ fontSize: 16, color: "var(--text-subtle)", lineHeight: 1.5 }}>
              {ids.map(stepName).join(" · ")}
            </div>
            <button className="press" onClick={onStart} style={bigBtn}>Start dagens økt</button>
          </>
        )}
      </div>
    </div>
  );
}
