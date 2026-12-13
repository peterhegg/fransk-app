import { STEP_DEFS, totalMinutes, planSession, isFinished, resolvedCount, stepCount } from "../../habit/dagensOkt.js";

const wrap = { padding: "0 var(--space-5) var(--space-3)" };
const card = { background: "var(--surface)", border: "1px solid var(--cream)", borderRadius: "var(--radius-feature)", padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)", boxShadow: "var(--shadow-md)" };
const linkBtn = { background: "none", border: "none", color: "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-base)", minHeight: "var(--touch-min)", cursor: "pointer", textDecoration: "underline" };

const stepName = (id) => STEP_DEFS.find(s => s.id === id)?.label || id;

// Compact home card: one big button for the whole daily session.
export default function DagensOktCard({ session, dueCount, dagensDone, hasWords, streak, onStart, onResume, onSkip }) {
  const finished = isFinished(session);
  const running = !!session && !finished;

  if (finished) {
    return (
      <div style={wrap}>
        <div style={{ ...card, alignItems: "center", textAlign: "center" }} role="status">
          <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--font-size-2xl)", color: "var(--text)" }}>Ferdig for i dag ✓</div>
          <div style={{ fontSize: "var(--font-size-md)", color: "var(--text-subtle)", lineHeight: 1.5 }}>
            {streak > 0 ? `${streak} ${streak === 1 ? "dag" : "dager"} på rad. ` : ""}Du kan øve mer under Øv, eller komme tilbake i morgen.
          </div>
        </div>
      </div>
    );
  }

  const ids = running ? session.ids : planSession({ dueCount, dagensDone, hasWords });
  const minutes = totalMinutes(ids);

  return (
    <div style={wrap}>
      <div style={card}>
        <div className="home-label" style={{ textTransform: "none", letterSpacing: 0 }}>Dagens økt · ca {minutes} min</div>
        {running ? (
          <>
            <ol aria-label={`Steg ${resolvedCount(session) + 1} av ${stepCount(session)}`} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 2 }}>
              {session.ids.map(id => {
                const done = session.done.includes(id);
                const skipped = session.skipped.includes(id);
                const current = id === session.current;
                return (
                  <li key={id} aria-current={current ? "step" : undefined} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 32, fontSize: "var(--font-size-md)", color: current ? "var(--text)" : "var(--text-subtle)", fontWeight: current ? 700 : 400 }}>
                    <span aria-hidden="true" style={{ width: 22, textAlign: "center" }}>{done ? "✓" : skipped ? "–" : current ? "▶" : "○"}</span>
                    <span>{stepName(id)}{done ? " (ferdig)" : skipped ? " (hoppet over)" : ""}</span>
                  </li>
                );
              })}
            </ol>
            <button className="press home-primary" onClick={onResume}>Fortsett: {stepName(session.current)}</button>
            <button onClick={onSkip} style={{ ...linkBtn, alignSelf: "center" }}>Hopp over dette steget</button>
          </>
        ) : (
          <>
            <div style={{ fontSize: "var(--font-size-md)", color: "var(--text-subtle)", lineHeight: 1.5 }}>
              {ids.map(stepName).join(" · ")}
            </div>
            <button className="press home-primary" onClick={onStart}>Start dagens økt</button>
          </>
        )}
      </div>
    </div>
  );
}
