import { useState, useEffect } from "react";
import { fetchAzureUsage, usageView, STATE_LABEL } from "../pronunciation/usage.js";

function Line({ row }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span>{row.text}</span>
        {row.state !== "ok" && <span style={{ fontWeight: 700, color: "var(--text)" }}>{STATE_LABEL[row.state]}</span>}
      </div>
      <div aria-hidden="true" style={{ height: 6, borderRadius: 3, background: "var(--border)", overflow: "hidden", marginTop: 4 }}>
        <div style={{ width: `${Math.round(row.fraction * 100)}%`, minWidth: row.fraction > 0 ? 3 : 0, height: "100%", background: "var(--accent)" }} />
      </div>
    </div>
  );
}

// Discreet meter for the Worker's own count of Azure pronunciation audio.
// Renders nothing until the numbers are in, and nothing at all against a Worker
// without the usage route. `onlyWhenLow` shows it only when a limit is close or reached.
export default function AzureUsageMeter({ onlyWhenLow = false, style }) {
  const [usage, setUsage] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchAzureUsage().then((u) => { if (alive) setUsage(u); });
    return () => { alive = false; };
  }, []);

  if (!usage) return null;
  const view = usageView(usage);
  if (onlyWhenLow && view.month.state === "ok" && view.today.state === "ok") return null;

  return (
    <div role="group" aria-label="Bruk av uttalemåleren"
      style={{ width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 8, fontSize: 14, lineHeight: 1.5, color: "var(--text-subtle)", textAlign: "left", ...style }}>
      <Line row={view.month} />
      <Line row={view.today} />
      {view.warning && <div role="status" style={{ color: "var(--text)", fontWeight: 600 }}>{view.warning}</div>}
      {!onlyWhenLow && <div style={{ fontSize: 13 }}>Appens egen telling. Kan avvike litt fra Azure.</div>}
    </div>
  );
}
