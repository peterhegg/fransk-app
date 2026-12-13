import { proxyFetch, apiErrorText } from "../api.js";
import { useState, useRef, useEffect } from "react";

const NO_ANSWER_MSG = "Fikk ikke svar. Prøv igjen.";

// Reusable "request explanation on wrong answer" button + result display.
// Used by every text-answer exercise (vocab, grammar, sentence games) so the
// learner can ask Pierre WHY an answer was wrong — specific to the exact words,
// not generic rules. Caller supplies a buildPrompt() that returns the user
// message; the model must answer {"forklaring":"...","huskeregel":"..."}.
export default function AiFeedback({ isOnline, resetKey, buildPrompt, label = "💡 Få tilbakemelding", style }) {
  const [hint, setHint] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef(null);

  useEffect(() => {
    setHint(null);
    setLoading(false);
    setError("");
    abortRef.current?.abort();
  }, [resetKey]);

  const request = () => {
    if (!isOnline || loading || hint) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError("");
    proxyFetch({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 240,
        system: "Respond only with a valid JSON object, no markdown.",
        messages: [{ role: "user", content: buildPrompt() }],
      }, { signal: controller.signal })
      .then(async r => {
        const data = await r.json().catch(() => ({}));
        if (controller.signal.aborted) return;
        if (r.ok === false) { setError(apiErrorText(data, r.status)); return; }
        const text = data.content?.find(b => b.type === "text")?.text || "";
        const start = text.indexOf("{"), end = text.lastIndexOf("}");
        const parsed = start >= 0 && end > start ? JSON.parse(text.slice(start, end + 1)) : null;
        const asText = (v) => (typeof v === "string" ? v : "");
        const next = { forklaring: asText(parsed?.forklaring), huskeregel: asText(parsed?.huskeregel) };
        if (next.forklaring || next.huskeregel) setHint(next);
        else setError(NO_ANSWER_MSG);
      })
      .catch(() => { if (!controller.signal.aborted) setError(NO_ANSWER_MSG); })
      .finally(() => setLoading(false));
  };

  if (!isOnline) return null;

  if (!hint && !loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        {error && <div role="alert" style={{ fontSize: "var(--ex-small-size)", lineHeight: "var(--ex-line)", color: "var(--text)", textAlign: "center" }}>{error}</div>}
        <button
          onClick={request}
          style={{ background: "none", border: "1px solid var(--border)", borderRadius: 10, padding: "7px 14px", minHeight: 44, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", cursor: "pointer", fontFamily: "var(--font-body)", ...style }}
        >
          {label}
        </button>
      </div>
    );
  }

  return (
    <div style={{ background: "var(--accent-bg)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px 16px", width: "100%", maxWidth: 360, ...style }}>
      {loading ? (
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center" }}>🤔 Analyserer…</div>
      ) : (
        <>
          {hint.forklaring && (
            <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.65, marginBottom: hint.huskeregel ? 8 : 0 }}>{hint.forklaring}</div>
          )}
          {hint.huskeregel && (
            <>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 4 }}>Huskeregel</div>
              <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.65 }}>{hint.huskeregel}</div>
            </>
          )}
        </>
      )}
    </div>
  );
}
