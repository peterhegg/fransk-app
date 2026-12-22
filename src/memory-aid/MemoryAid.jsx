import { useEffect, useRef, useState } from "react";
import { getMemoryAid, hookText, saveCustomHook, generateMemoryAid, markAidShown, wordGender, shouldAutoGenerate } from "./index.js";

// French word with its article, coloured by gender. The article text is always
// rendered, so colour is never the only signal.
export function GenderedWord({ card }) {
  const g = wordGender(card, getMemoryAid(card));
  if (!g) return <>{card.fr}</>;
  const label = g.gender === "m" ? "hankjønn" : "hunkjønn";
  return (
    <span className={`ma-gender ma-gender-${g.gender}`} aria-label={`${g.article} ${card.fr}, ${label}`}>
      <span className="ma-article">{g.article}{g.article.endsWith("'") ? "" : " "}</span>{card.fr}
    </span>
  );
}

export function MemoryAidPicture({ card }) {
  const aid = getMemoryAid(card);
  if (!aid?.emoji) return null;
  return <div className="ma-picture" role="img" aria-label={`Bilde: ${card.no}`}>{aid.emoji}</div>;
}

export function MemoryAidHook({ card, onAidChange }) {
  const [aid, setAid] = useState(() => getMemoryAid(card));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef(null);

  useEffect(() => {
    setAid(getMemoryAid(card)); setEditing(false); setError(""); setLoading(false);
    return () => abortRef.current?.abort();
  }, [card.fr]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (aid) markAidShown(card.fr); }, [aid, card.fr]);

  const generate = async (background = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true); setError("");
    try {
      const next = await generateMemoryAid(card, { signal: controller.signal, background });
      if (controller.signal.aborted) return;
      setAid(next); onAidChange?.(next);
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  // Words from goals without a fixed list (avansert 2) get their aid generated
  // once, automatically. On failure the button and error stay; no retry loop.
  useEffect(() => {
    if (shouldAutoGenerate(card)) generate(true);
  }, [card.fr]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => { saveCustomHook(card.fr, draft); setAid(getMemoryAid(card)); setEditing(false); };

  if (!aid) {
    return (
      <div className="ma-hook ma-hook-empty">
        <button type="button" className="ma-btn" onClick={() => generate()} disabled={loading}>
          {loading ? "Lager huskehjelp …" : "✦ Lag huskehjelp"}
        </button>
        {error && <div role="alert" className="ma-error">{error}</div>}
      </div>
    );
  }

  return (
    <div className="ma-hook">
      <div className="ma-head">
        <div className="ma-label">Huskehjelp{aid.source === "generated" ? " · laget av AI" : ""}</div>
        {!editing && <button type="button" className="ma-btn ma-btn-ghost" onClick={() => { setDraft(hookText(aid)); setEditing(true); }}>Endre</button>}
      </div>
      {editing ? (
        <>
          <textarea className="ma-textarea" value={draft} onChange={e => setDraft(e.target.value)} rows={3} maxLength={300}
            aria-label="Din egen huskehjelp" autoFocus />
          <div className="ma-row">
            <button type="button" className="ma-btn" onClick={save}>Lagre</button>
            <button type="button" className="ma-btn ma-btn-ghost" onClick={() => setEditing(false)}>Avbryt</button>
          </div>
        </>
      ) : (
        <div className="ma-text">{hookText(aid)}</div>
      )}
    </div>
  );
}
