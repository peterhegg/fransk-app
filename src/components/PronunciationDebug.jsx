import { useState } from "react";
import { diagnosticRows, diagnosticsJson, copyText } from "../pronunciation/debug.js";
import AzureUsageMeter from "./AzureUsageMeter.jsx";

const STATE_ICON = { ok: "✓", bad: "✗", info: "·" };
const STATE_COLOR = { ok: "var(--color-success)", bad: "var(--color-error)", info: "var(--text-subtle)" };

const smallBtn = {
  minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1.5px solid var(--border)", background: "var(--bg)",
  color: "var(--text)", fontFamily: "var(--font-body)", fontSize: 15, fontWeight: 600, cursor: "pointer",
};

// Hidden diagnostics panel (see src/pronunciation/debug.js for how it is switched on).
export default function PronunciationDebug({ diag, onTurnOff }) {
  const [copied, setCopied] = useState(null); // null | "ok" | "manual"
  const [json, setJson] = useState("");
  const rows = diag ? diagnosticRows(diag) : [];
  const raw = diag?.worker?.raw;

  const copy = async () => {
    const text = diagnosticsJson();
    setJson(text);
    setCopied((await copyText(text)) ? "ok" : "manual");
  };

  return (
    <section aria-label="Diagnostikk for uttalemåling"
      style={{ width: "100%", boxSizing: "border-box", textAlign: "left", border: "1.5px dashed var(--border)", borderRadius: 12, padding: 12, fontSize: 14, lineHeight: 1.5, color: "var(--text)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6 }}>🛠 Diagnostikk</div>
      {!diag ? (
        <div style={{ color: "var(--text-subtle)" }}>Ta opp et ord eller en setning. Tallene vises her etterpå.</div>
      ) : (
        <>
          <div style={{ color: "var(--text-subtle)", marginBottom: 6, wordBreak: "break-word" }}>«{diag.referenceText}»</div>
          <dl style={{ margin: 0 }}>
            {rows.map((r, i) => (
              <div key={i} style={{ display: "flex", gap: 8, padding: "4px 0", borderTop: i ? "1px solid var(--border)" : "none" }}>
                <span aria-hidden="true" style={{ color: STATE_COLOR[r.state], fontWeight: 700, width: 14, flexShrink: 0 }}>{STATE_ICON[r.state]}</span>
                <dt style={{ flex: "0 0 42%", fontWeight: 600, wordBreak: "break-word" }}>{r.label}</dt>
                <dd style={{ margin: 0, flex: 1, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 13, wordBreak: "break-word" }}>{r.value}</dd>
              </div>
            ))}
          </dl>
          {raw && (
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: "pointer", minHeight: 32, fontWeight: 600 }}>Rå Azure-felt (trimmet)</summary>
              <pre style={{ margin: "6px 0 0", maxHeight: 260, overflow: "auto", fontSize: 12, lineHeight: 1.4, whiteSpace: "pre-wrap", wordBreak: "break-word", background: "var(--surface)", padding: 8, borderRadius: 8 }}>
                {JSON.stringify(raw, null, 1)}
              </pre>
            </details>
          )}
        </>
      )}
      <AzureUsageMeter style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
        {diag && <button onClick={copy} style={{ ...smallBtn, flex: 1 }}>📋 Kopier diagnostikk</button>}
        <button onClick={onTurnOff} style={smallBtn}>Slå av</button>
      </div>
      {copied === "ok" && <div role="status" style={{ marginTop: 8, fontWeight: 600 }}>Kopiert ✓ Lim inn i chatten.</div>}
      {copied === "manual" && (
        <div style={{ marginTop: 8 }}>
          <div role="status">Kunne ikke kopiere automatisk. Marker alt i feltet og kopier.</div>
          <textarea readOnly value={json} onFocus={(e) => e.target.select()} aria-label="Diagnostikk som tekst"
            style={{ width: "100%", boxSizing: "border-box", height: 120, marginTop: 6, fontSize: 12, fontFamily: "ui-monospace, Menlo, monospace" }} />
        </div>
      )}
    </section>
  );
}
