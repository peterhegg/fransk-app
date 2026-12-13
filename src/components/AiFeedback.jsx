import { proxyFetch } from "../api.js";
import { useState, useRef, useEffect } from "react";

// Reusable "request explanation on wrong answer" button + result display.
// Used by every text-answer exercise (vocab, grammar, sentence games) so the
// learner can ask Pierre WHY an answer was wrong — specific to the exact words,
// not generic rules. Caller supplies a buildPrompt() that returns the user
// message; the model must answer {"forklaring":"...","huskeregel":"..."}.
export default function AiFeedback({ isOnline, resetKey, buildPrompt, label = "💡 Få tilbakemelding", style }) {
  const [hint, setHint] = useState(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  useEffect(() => {
    setHint(null);
    setLoading(false);
    abortRef.current?.abort();
  }, [resetKey]);

  const request = () => {
    if (!isOnline || loading || hint) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    proxyFetch({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 240,
        system: "Respond only with a valid JSON object, no markdown.",
        messages: [{ role: "user", content: buildPrompt() }],
      }, { signal: controller.signal })
      .then(r => r.json())
      .then(data => {
        const text = data.content?.find(b => b.type === "text")?.text || "";
        const match = text.match(/\{[\s\S]*?\}/);
        if (match) setHint(JSON.parse(match[0]));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  if (!isOnline) return null;

  if (!hint && !loading) {
    return (
      <button
        onClick={request}
        style={{ background: "none", border: "1px solid var(--border)", borderRadius: 10, padding: "7px 14px", minHeight: 44, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", cursor: "pointer", fontFamily: "var(--font-body)", ...style }}
      >
        {label}
      </button>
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
              <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.65, fontStyle: "italic" }}>{hint.huskeregel}</div>
            </>
          )}
        </>
      )}
    </div>
  );
}
