import { useState } from "react";
import { MASTERY_LABELS, MASTERY_COLORS, SR_INTERVALS, MASTERY_POINTS } from "../constants.js";
import { GRAMMAR_TOPICS } from "../content.js";
import { getWordTier } from "../utils.jsx";
import { nextWordId } from "../wordbank/ids.js";
import BottomNav from "../components/BottomNav.jsx";
import { FrameTopBar, EmptyState, SpeakableWord } from "../components/frame/index.js";

function GrammarWordCard({ w, speak }) {
  const pts = w.points || 0;
  const tier = getWordTier(pts);
  const isMastered = tier === 5;
  return (
    <div style={{ background: "var(--surface)", border: `1px solid ${isMastered ? "var(--cream)" : "var(--border)"}`, borderRadius: 10, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.5, overflowWrap: "break-word" }}>
        <div>
          <span style={{ color: "var(--cream-deep)", marginRight: 6 }}>◐</span>
          <SpeakableWord text={w.fr} speak={speak} style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", textAlign: "left" }} />
          {w.no && <span style={{ color: "var(--text-subtle)", fontSize: "var(--ex-body-size)" }}> = {w.no}</span>}
          {w.phonetic && <span style={{ color: "var(--text-subtle)", fontSize: "var(--ex-small-size)" }}> ({w.phonetic})</span>}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 12px", fontSize: "var(--ex-small-size)" }}>
          <span style={{ color: "var(--text)", fontWeight: isMastered ? "bold" : "normal" }}>
            <span style={{ color: MASTERY_COLORS[tier] }}>{isMastered ? "★" : "●"}</span> {isMastered ? "mestret" : MASTERY_LABELS[tier]}
          </span>
          <span style={{ color: "var(--text-subtle)" }}>{pts} / {MASTERY_POINTS} poeng</span>
        </div>
      </div>
    </div>
  );
}

export default function GrammatikkbankenScreen({ grammarWords, setGrammarWords, onBack, onClearGrammar, speak, screen, showWords, onNav }) {
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importResult, setImportResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [filterTier, setFilterTier] = useState(null);
  const [openSections, setOpenSections] = useState(new Set());

  const toggleSection = (id) => setOpenSections(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const grammarByTopic = GRAMMAR_TOPICS
    .map(topic => ({
      topic,
      words: grammarWords.filter(w => w.topicId === topic.id && (filterTier === null || getWordTier(w.points || 0) === filterTier)),
    }))
    .filter(g => g.words.length > 0);

  const ungroupedGrammar = grammarWords.filter(
    w => !GRAMMAR_TOPICS.some(t => t.id === w.topicId) && (filterTier === null || getWordTier(w.points || 0) === filterTier)
  );

  const copyGrammarWords = () => {
    if (!grammarWords.length) return;
    const lines = grammarWords.map(w => {
      const pts = w.points || 0;
      const ph = w.phonetic || "";
      const topic = w.topicId ? ` [topic:${w.topicId}]` : "";
      return `◐ ${w.fr}${w.no ? ` = ${w.no}` : ""}${ph ? ` (${ph})` : ""} [pts:${pts}]${topic}`;
    });
    navigator.clipboard.writeText(lines.join("\n"))
      .then(() => { setCopyFailed(false); setCopied(true); setTimeout(() => setCopied(false), 2500); })
      .catch(() => setCopyFailed(true));
  };

  const downloadGrammarWords = () => {
    if (!grammarWords.length) return;
    const sorted = grammarWords.slice().sort((a, b) => (a.fr || "").localeCompare(b.fr || ""));
    const lines = sorted.map(w => {
      const pts = w.points || 0;
      const ph = w.phonetic || "";
      const topic = w.topicId ? ` [topic:${w.topicId}]` : "";
      return `◐ ${w.fr}${w.no ? ` = ${w.no}` : ""}${ph ? ` (${ph})` : ""} [pts:${pts}]${topic}`;
    });
    const text = `Grammatikkbank — ${grammarWords.length} ord\n${"=".repeat(40)}\n\n` + lines.join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "grammatikkbank.txt"; a.click();
    URL.revokeObjectURL(url);
  };

  const importGrammarWords = () => {
    if (!setGrammarWords) return;
    const lines = importText.split("\n").map(l => l.trim()).filter(Boolean);
    let added = 0, updated_count = 0;
    setGrammarWords(prev => {
      let updated = [...prev];
      for (const line of lines) {
        const clean = line.replace(/^[◐✓✗•\-*]\s*/, "").trim();
        const eqIdx = clean.indexOf(" = ");
        if (eqIdx === -1) continue;
        const fr = clean.slice(0, eqIdx).trim();
        if (!fr) continue;
        let rest = clean.slice(eqIdx + 3).trim();
        const topicMatch = rest.match(/\[topic:([^\]]+)\]\s*$/);
        const importedTopic = topicMatch ? topicMatch[1].trim() : null;
        if (topicMatch) rest = rest.slice(0, topicMatch.index).trim();
        const ptsMatch = rest.match(/\[pts:([\d.]+)\]\s*$/);
        const importedPoints = ptsMatch ? parseFloat(ptsMatch[1]) : null;
        if (ptsMatch) rest = rest.slice(0, ptsMatch.index).trim();
        const pm = rest.match(/\(([^)]+)\)\s*$/);
        const phonetic = pm ? pm[1].trim() : "";
        const no = pm ? rest.slice(0, pm.index).trim() : rest;
        const existing = updated.find(w => w.fr === fr);
        if (existing) {
          if (importedPoints !== null || importedTopic !== null) {
            updated = updated.map(w => {
              if (w.fr !== fr) return w;
              const patch = {};
              if (importedPoints !== null) patch.points = importedPoints;
              if (importedTopic !== null) patch.topicId = importedTopic;
              return { ...w, ...patch };
            });
            updated_count++;
          }
          continue;
        }
        const topicProp = importedTopic ? { topicId: importedTopic } : {};
        updated.push({ id: nextWordId(), fr, no, phonetic, level: 0, nextReview: Date.now() + SR_INTERVALS[0] * 86400000, added: Date.now(), points: importedPoints ?? 0, ...topicProp });
        added++;
      }
      return updated;
    });
    const total = added + updated_count;
    setImportResult({ added, updated: updated_count });
    if (total > 0) { setImportText(""); setTimeout(() => { setImportOpen(false); setImportResult(null); }, 1800); }
  };

  const panelBg = "var(--track)";
  const importExample = (GRAMMAR_TOPICS[0]?.pairs || []).slice(0, 2)
    .map(p => `◐ ${p.fr} = ${p.no} (${p.phonetic}) [pts:5] [topic:${GRAMMAR_TOPICS[0].id}]`);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 66 }}>
      <div style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
        <FrameTopBar title="Grammatikkbanken" onBack={onBack} backLabel="Banken" />
        <div style={{ display: "flex", gap: 8, padding: "12px 16px" }}>
          <button onClick={() => setImportOpen(o => !o)}
            style={{ background: importOpen ? "var(--track)" : "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", padding: "5px 14px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>↑ Importer/eksporter</button>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
      {importOpen && (
        <div style={{ background: panelBg, borderBottom: "1px solid var(--border)", padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.5, overflowWrap: "break-word" }}>Format: <span style={{ color: "var(--text)" }}>{importExample[0]}</span>. Merkene i klammer er valgfrie.</div>
          <textarea
            value={importText}
            onChange={e => { setImportText(e.target.value); setImportResult(null); }}
            placeholder={importExample.join("\n")}
            rows={5}
            style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", lineHeight: 1.5, padding: "10px 12px", outline: "none", resize: "vertical" }}
          />
          {importResult !== null && (
            <div role="status" style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, fontWeight: "bold", color: (importResult.added + importResult.updated) > 0 ? "var(--fb-correct)" : "var(--text)" }}>
              {importResult.added === 0 && importResult.updated === 0
                ? "Ingen nye ord funnet."
                : [
                    importResult.added > 0 && `✓ ${importResult.added} nye lagt til`,
                    importResult.updated > 0 && `${importResult.updated} oppdatert`,
                  ].filter(Boolean).join(", ") + "."}
            </div>
          )}
          <button onClick={importGrammarWords} disabled={!importText.trim()} className={importText.trim() ? "btn-shine" : ""}
            style={{ background: importText.trim() ? "var(--cream)" : "var(--track)", border: "none", borderRadius: 14, color: importText.trim() ? "var(--bg)" : "var(--text-subtle)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: "var(--ex-body-size)", padding: "10px", minHeight: 44, cursor: importText.trim() ? "pointer" : "default" }}>
            Importer grammatikk
          </button>
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
            <button onClick={downloadGrammarWords}
              style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", padding: "8px 14px", minHeight: 44, cursor: "pointer", textAlign: "left" }}>
              ↓ Last ned min grammatikkbank
            </button>
          </div>
        </div>
      )}

      <div style={{ padding: "24px 16px" }}>
        {grammarWords.length === 0 ? (
          <EmptyState icon="◐" message="Ingen grammatikk lagret ennå. Gjør Daglig grammatikk for å fylle banken." />
        ) : (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
              {MASTERY_LABELS.map((label, i) => {
                const count = grammarWords.filter(w => getWordTier(w.points || 0) === i).length;
                const active = filterTier === i;
                return (
                  <button key={i} onClick={() => setFilterTier(active ? null : i)} aria-pressed={active}
                    style={{ background: active ? MASTERY_COLORS[i] + "22" : "none", border: `1px solid ${active ? MASTERY_COLORS[i] : "transparent"}`, borderRadius: 20, padding: "3px 12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", fontWeight: active ? 600 : 400, color: active ? "var(--text)" : "var(--text-subtle)" }}>
                    <span style={{ color: MASTERY_COLORS[i] }}>{active ? "✓" : "●"}</span> {label} ({count})
                  </button>
                );
              })}
              {filterTier !== null && (
                <button onClick={() => setFilterTier(null)} style={{ background: "none", border: "1px solid var(--border)", borderRadius: 20, padding: "3px 12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>✕ Vis alle</button>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 24 }}>
              {grammarByTopic.map(({ topic, words: gw }) => {
                const sortedGw = [...gw].sort((a, b) => (a.points || 0) - (b.points || 0));
                const open = openSections.has(topic.id);
                return (
                  <div key={topic.id}>
                    <button onClick={() => toggleSection(topic.id)}
                      style={{ width: "100%", background: "none", border: "none", borderBottom: "1px solid var(--border)", padding: "6px 0", minHeight: 44, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontFamily: "var(--font-body)", color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", lineHeight: 1.4, textAlign: "left", gap: 8, marginBottom: open ? 8 : 0 }}>
                      <span>{topic.title} <span>({sortedGw.length})</span></span>
                      <span aria-hidden="true" style={{ fontSize: "var(--ex-small-size)" }}>{open ? "▾" : "▸"}</span>
                    </button>
                    {open && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {sortedGw.map((w, i) => <GrammarWordCard key={w.id || i} w={w} speak={speak} />)}
                      </div>
                    )}
                  </div>
                );
              })}
              {ungroupedGrammar.length > 0 && (
                <div>
                  <button onClick={() => toggleSection("_ungrouped")}
                    style={{ width: "100%", background: "none", border: "none", borderBottom: "1px solid var(--border)", padding: "6px 0", minHeight: 44, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontFamily: "var(--font-body)", color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", lineHeight: 1.4, textAlign: "left", gap: 8, marginBottom: openSections.has("_ungrouped") ? 8 : 0 }}>
                    <span>Andre <span>({ungroupedGrammar.length})</span></span>
                    <span aria-hidden="true" style={{ fontSize: "var(--ex-small-size)" }}>{openSections.has("_ungrouped") ? "▾" : "▸"}</span>
                  </button>
                  {openSections.has("_ungrouped") && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {[...ungroupedGrammar].sort((a, b) => (a.points || 0) - (b.points || 0)).map((w, i) => (
                        <GrammarWordCard key={w.id || i} w={w} speak={speak} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
      </div>

      {grammarWords.length > 0 && (
        <div style={{ padding: "0 16px 24px", display: "flex", flexDirection: "column", gap: 10 }}>
          <button onClick={copyGrammarWords}
            style={{ background: copied ? "var(--fb-correct-bg)" : "none", border: `1px solid ${copied ? "var(--fb-correct-border)" : "var(--border)"}`, borderRadius: 8, color: copied ? "var(--fb-correct)" : "var(--cream-deep)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "10px 20px", minHeight: 44, cursor: "pointer", width: "100%", transition: "all 0.3s", fontWeight: copied ? "bold" : "normal" }}>
            {copied ? "✓ Kopiert!" : "Kopier grammatikklisten min"}
          </button>
          {copyFailed && (
            <div role="alert" style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, color: "var(--fb-wrong)" }}>✗ Kunne ikke kopiere. Last ned grammatikkbanken i stedet.</div>
          )}
          <button onClick={() => { if (window.confirm("Slette hele grammatikkbanken? Dette kan ikke angres.")) onClearGrammar?.(); }}
            style={{ background: "none", border: "1px solid rgba(225,112,85,0.4)", borderRadius: 8, color: "var(--color-error)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "10px 20px", minHeight: 44, cursor: "pointer", width: "100%" }}>
            Nullstill grammatikkbanken
          </button>
        </div>
      )}

      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}
