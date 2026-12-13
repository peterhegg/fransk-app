import { useState } from "react";
import { MASTERY_LABELS, MASTERY_COLORS, SR_INTERVALS, MASTERY_POINTS } from "../constants.js";
import { VOCAB_CAT_ORDER, VOCAB_LIST, VOCAB_CAT_MAP, STATIC_VOCAB, langCode, langNameNo } from "../content.js";
import { getWordTier } from "../utils.jsx";
import BottomNav from "../components/BottomNav.jsx";
import WordDetailModal from "../components/WordDetailModal.jsx";
import { FALLBACK_CAT, getCatForWord, isValidCategoryName, listCategories, moveCategory, withCategory, withImportedCategory } from "../wordbank/categories.js";
import { searchWords } from "../wordbank/search.js";
import { MoveSheet, SelectBar } from "../components/WordSelection.jsx";
import { speak as ttsSpeak } from "../tts.js";
import { nextWordId } from "../wordbank/ids.js";
import { sanitizeImportedWord } from "../wordbank/import.js";

const CAT_TO_GOAL = { "Tour de France": "tdf" };

const CUSTOM_CATS_KEY = "fransk-custom-cats";

const [FIRST_EXAMPLE, SECOND_EXAMPLE] = VOCAB_LIST;
const exampleLine = (v) => `✓ ${v.fr} = ${v.no}${v.phonetic ? ` (${v.phonetic})` : ""}`;

function loadCustomCats() {
  try {
    const cats = JSON.parse(localStorage.getItem(CUSTOM_CATS_KEY) || "[]");
    return Array.isArray(cats) ? cats.filter(c => typeof c === "string") : [];
  } catch { return []; }
}

function saveCustomCats(cats) {
  try { localStorage.setItem(CUSTOM_CATS_KEY, JSON.stringify(cats)); } catch {}
}

function WordCard({ w, onClick, checked }) {
  const selecting = checked !== undefined;
  const pts = w.points || 0;
  const tier = getWordTier(pts);
  const isMastered = tier === 5;
  return (
    <div onClick={onClick} {...(selecting && { role: "checkbox", "aria-checked": checked, tabIndex: 0 })}
      style={{ background: checked ? "var(--track)" : "var(--surface)", border: `1px solid ${checked || isMastered ? "var(--cream)" : "var(--border)"}`, borderRadius: 10, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: onClick ? "pointer" : "default" }}>
      {selecting && (
        <span aria-hidden="true" style={{ width: 24, height: 24, flexShrink: 0, marginRight: 10, borderRadius: 6, border: "2px solid var(--cream)", display: "grid", placeItems: "center", color: "var(--cream)", fontSize: 16 }}>{checked ? "✓" : ""}</span>
      )}
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.5, overflowWrap: "break-word" }}>
        <div>
          <span lang={langCode} style={{ fontSize: "var(--ex-body-size)", color: "var(--text)" }}>{w.fr}</span>
          {w.no && <span style={{ color: "var(--text-subtle)", fontSize: "var(--ex-body-size)" }}> = {w.no}</span>}
          {w.phonetic && <span style={{ color: "var(--text-subtle)", fontSize: "var(--ex-small-size)" }}> ({w.phonetic})</span>}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 12px", fontSize: "var(--ex-small-size)" }}>
          <span style={{ color: "var(--text)", fontWeight: isMastered ? "bold" : "normal" }}>
            <span style={{ color: MASTERY_COLORS[tier] }}>{isMastered ? "★" : "●"}</span> {MASTERY_LABELS[tier]}
          </span>
          <span style={{ color: "var(--text-subtle)" }}>{pts} / {MASTERY_POINTS} poeng</span>
        </div>
      </div>
      <button aria-label={`Hør ${w.fr}`} onClick={e => { e.stopPropagation(); ttsSpeak(w.fr, { rate: 0.9 }); }}
        style={{ background: "none", border: "1px solid var(--border)", borderRadius: 10, width: 44, height: 44, flexShrink: 0, marginLeft: 8, cursor: "pointer", fontSize: 18 }}>
        🔊
      </button>
    </div>
  );
}

function CatManageModal({ onClose, customCats, onChange, words, setWords }) {
  const [newCatName, setNewCatName] = useState("");
  const [renamingCat, setRenamingCat] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [message, setMessage] = useState("");

  const builtInCats = VOCAB_CAT_ORDER;
  const allCats = listCategories(words, customCats);

  const addCat = () => {
    const name = newCatName.trim();
    if (!name) return;
    if (!isValidCategoryName(name)) { setMessage("Bruk ikke [ eller ] i navnet."); return; }
    if (allCats.includes(name)) { setMessage("Navnet finnes allerede."); return; }
    onChange([...customCats, name]);
    setNewCatName(""); setMessage("");
  };

  const startRename = (cat) => { setRenamingCat(cat); setRenameValue(cat); setMessage(""); };

  const confirmRename = (oldName) => {
    const newName = renameValue.trim();
    if (!newName || newName === oldName) { setRenamingCat(null); return; }
    if (!isValidCategoryName(newName)) { setMessage("Bruk ikke [ eller ] i navnet."); return; }
    if (allCats.includes(newName)) { setMessage("Navnet finnes allerede."); return; }
    setWords(prev => moveCategory(prev, oldName, newName));
    onChange([...customCats.filter(c => c !== oldName), newName]);
    setRenamingCat(null); setMessage("");
  };

  const deleteCat = (cat) => {
    const count = words.filter(w => getCatForWord(w) === cat).length;
    if (count && !window.confirm(`Slette «${cat}»? ${count} ord flyttes til «${FALLBACK_CAT}».`)) return;
    setWords(prev => moveCategory(prev, cat, FALLBACK_CAT));
    onChange(customCats.filter(c => c !== cat));
  };

  const inputStyle = { background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "8px 12px", minHeight: 44, outline: "none", flex: 1, minWidth: 0 };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 500, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(26,26,46,0.4)", backdropFilter: "blur(4px)" }} onClick={onClose} />
      <div style={{ position: "relative", background: "var(--surface-solid)", borderRadius: "24px 24px 0 0", padding: "24px 20px 40px", boxShadow: "0 -4px 32px rgba(0,0,0,0.4)", maxHeight: "80dvh", display: "flex", flexDirection: "column", overflowX: "hidden", width: "100%" }}>
        <div style={{ width: 36, height: 4, background: "var(--border)", borderRadius: 99, margin: "0 auto 20px" }} />
        <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text)", marginBottom: 16 }}>Administrer kategorier</div>

        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
          {allCats.map(cat => {
            const isBuiltIn = builtInCats.includes(cat);
            const count = words.filter(w => getCatForWord(w) === cat).length;
            return (
              <div key={cat} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                {renamingCat === cat ? (
                  <>
                    <input value={renameValue} onChange={e => setRenameValue(e.target.value)} onKeyDown={e => e.key === "Enter" && confirmRename(cat)} autoFocus style={inputStyle} />
                    <button onClick={() => confirmRename(cat)} style={{ background: "var(--cream)", border: "none", borderRadius: 8, color: "var(--bg)", fontSize: "var(--ex-body-size)", padding: "0 12px", minWidth: 44, minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)", whiteSpace: "nowrap" }}>OK</button>
                    <button onClick={() => setRenamingCat(null)} style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", width: 44, height: 44, flexShrink: 0, cursor: "pointer", fontFamily: "var(--font-body)" }}>✕</button>
                  </>
                ) : (
                  <>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.4, color: "var(--text)", overflowWrap: "break-word" }}>{cat}</div>
                      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{count} ord{isBuiltIn ? " · innebygd" : ""}</div>
                    </div>
                    <button onClick={() => startRename(cat)} style={{ background: "var(--track)", border: "none", borderRadius: 8, color: "var(--cream)", fontSize: "var(--ex-body-size)", padding: "0 12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)", whiteSpace: "nowrap", flexShrink: 0 }}>Endre</button>
                    {cat !== FALLBACK_CAT && (!isBuiltIn || count > 0) && (
                      <button onClick={() => deleteCat(cat)} style={{ background: "none", border: "1px solid rgba(225,112,85,0.4)", borderRadius: 8, color: "var(--color-error)", fontSize: "var(--ex-body-size)", width: 44, height: 44, marginLeft: 8, cursor: "pointer", fontFamily: "var(--font-body)", flexShrink: 0 }}>✕</button>
                    )}
                  </>
                )}
              </div>
            );
          })}

          <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 8 }}>Legg til ny kategori</div>
            <div style={{ display: "flex", gap: 8 }}>
              <input value={newCatName} onChange={e => setNewCatName(e.target.value)} onKeyDown={e => e.key === "Enter" && addCat()} placeholder="Kategorinavn…" style={inputStyle} />
              <button onClick={addCat} disabled={!newCatName.trim()} style={{ background: newCatName.trim() ? "var(--cream)" : "var(--track)", border: "none", borderRadius: 8, color: newCatName.trim() ? "var(--bg)" : "var(--text-subtle)", fontSize: "var(--ex-body-size)", padding: "0 14px", minHeight: 44, cursor: newCatName.trim() ? "pointer" : "default", fontFamily: "var(--font-body)", whiteSpace: "nowrap" }}>+ Legg til</button>
            </div>
          </div>
        </div>

        {message && <div role="status" style={{ marginTop: 10, fontSize: "var(--ex-body-size)", color: "var(--color-error)" }}>{message}</div>}

        <button onClick={onClose} style={{ marginTop: 16, width: "100%", background: "var(--cream)", border: "none", borderRadius: 12, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 15, minHeight: 48, cursor: "pointer" }}>
          Ferdig
        </button>
      </div>
    </div>
  );
}

export default function WordsScreen({ words, setWords, onBack, onClearWords, screen, showWords, onNav }) {
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [addFr, setAddFr] = useState("");
  const [addNo, setAddNo] = useState("");
  const [addPhonetic, setAddPhonetic] = useState("");
  const [addMessage, setAddMessage] = useState("");
  const [importText, setImportText] = useState("");
  const [importResult, setImportResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [filterTier, setFilterTier] = useState(null);
  const [openSections, setOpenSections] = useState(new Set());
  const [selectedWord, setSelectedWord] = useState(null);
  const [customCats, setCustomCats] = useState(loadCustomCats);
  const [catManageOpen, setCatManageOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(null); // Set of words while selecting several, else null
  const [moveOpen, setMoveOpen] = useState(false);
  const [moved, setMoved] = useState(null); // { text, previous } after a bulk move

  const allCats = listCategories(words, customCats);
  const changeCustomCats = (cats) => { setCustomCats(cats); saveCustomCats(cats); };

  const toggleSection = (cat) => setOpenSections(prev => {
    const next = new Set(prev);
    next.has(cat) ? next.delete(cat) : next.add(cat);
    return next;
  });

  const searching = !!query.trim();
  const matches = searchWords(words, query);
  const shown = filterTier === null ? matches : matches.filter(w => getWordTier(w.points || 0) === filterTier);

  const startSelecting = () => { setPicked(new Set()); setMoved(null); setAddOpen(false); setImportOpen(false); };
  const togglePicked = (word) => setPicked(prev => {
    const next = new Set(prev);
    next.has(word) ? next.delete(word) : next.add(word);
    return next;
  });
  const moveTo = (cat) => {
    const previous = new Map([...picked].map(w => [withCategory(w, cat), w]));
    const next = new Map([...previous].map(([after, before]) => [before, after]));
    setWords(prev => prev.map(w => next.get(w) || w));
    setMoved({ text: `${previous.size} ord flyttet til «${cat}».`, previous });
    setPicked(null); setMoveOpen(false);
  };
  const undoMove = () => {
    setWords(prev => prev.map(w => moved.previous.get(w) || w));
    setMoved(null);
  };

  const addWord = () => {
    if (!addFr.trim()) return;
    if (words.some(w => w.fr === addFr.trim())) { setAddMessage("Ordet finnes allerede."); return; }
    setAddMessage("");
    const nw = { id: nextWordId(), fr: addFr.trim(), no: addNo.trim(), phonetic: addPhonetic.trim(), level: 0, nextReview: Date.now() + SR_INTERVALS[0] * 86400000, added: Date.now() };
    setWords(prev => prev.some(w => w.fr === nw.fr) ? prev : [...prev, nw]);
    setAddFr(""); setAddNo(""); setAddPhonetic(""); setAddOpen(false);
  };

  const importWords = () => {
    const text = importText.trim();
    let added = 0, updated_count = 0;

    if (text.startsWith("[")) {
      let parsed;
      try { parsed = JSON.parse(text); } catch { setImportResult({ error: "Ugyldig JSON" }); return; }
      if (!Array.isArray(parsed)) { setImportResult({ error: "Forventet JSON-array" }); return; }
      setWords(prev => {
        let updated = [...prev];
        for (const raw of parsed) {
          const w = sanitizeImportedWord(raw);
          if (!w) continue;
          const existing = updated.find(e => e.fr === w.fr);
          if (existing) {
            updated = updated.map(e => e.fr !== w.fr ? e : withImportedCategory({
              ...e,
              no: w.no ?? e.no, phonetic: w.phonetic ?? e.phonetic,
              forms: w.forms?.length ? w.forms : e.forms,
              level: w.level ?? e.level, nextReview: w.nextReview ?? e.nextReview,
              points: w.points ?? e.points, goal: w.goal ?? e.goal,
            }, w.cat));
            updated_count++;
          } else {
            updated.push(withImportedCategory({
              id: nextWordId(),
              fr: w.fr, no: w.no || "", phonetic: w.phonetic || "",
              forms: w.forms || [], level: w.level ?? 0,
              nextReview: w.nextReview ?? Date.now() + SR_INTERVALS[0] * 86400000,
              added: w.added ?? Date.now(), points: w.points || 0,
              goal: w.goal || "core",
            }, w.cat));
            added++;
          }
        }
        return updated;
      });
    } else {
      const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
      setWords(prev => {
        let updated = [...prev];
        for (const line of lines) {
          const clean = line.replace(/^[✓✗•\-*]\s*/, "").trim();
          const eqIdx = clean.indexOf(" = ");
          if (eqIdx === -1) continue;
          const fr = clean.slice(0, eqIdx).trim();
          if (!fr) continue;
          let rest = clean.slice(eqIdx + 3).trim();
          const catMatch = rest.match(/\[cat:([^\]]+)\]\s*$/);
          const importedCat = catMatch ? catMatch[1].trim() : null;
          if (catMatch) rest = rest.slice(0, catMatch.index).trim();
          const goalMatch = rest.match(/\[goal:([^\]]+)\]\s*$/);
          if (goalMatch) rest = rest.slice(0, goalMatch.index).trim();
          const importedGoal = goalMatch
            ? goalMatch[1].trim()
            : (importedCat ? (CAT_TO_GOAL[importedCat] || CAT_TO_GOAL[VOCAB_CAT_MAP[fr]] || "core") : "core");
          const ptsMatch = rest.match(/\[pts:([\d.]+)\]\s*$/);
          const parsedPoints = ptsMatch ? parseFloat(ptsMatch[1]) : NaN;
          const importedPoints = Number.isFinite(parsedPoints) ? parsedPoints : null;
          if (ptsMatch) rest = rest.slice(0, ptsMatch.index).trim();
          const pm = rest.match(/\(([^)]+)\)\s*$/);
          const phonetic = pm ? pm[1].trim() : "";
          const no = pm ? rest.slice(0, pm.index).trim() : rest;
          const existing = updated.find(w => w.fr === fr);
          if (existing) {
            if (importedPoints !== null || importedCat !== null) {
              updated = updated.map(w => {
                if (w.fr !== fr) return w;
                return withImportedCategory({ ...w, ...(importedPoints !== null ? { points: importedPoints } : {}) }, importedCat);
              });
              updated_count++;
            }
            continue;
          }
          updated.push(withImportedCategory({ id: nextWordId(), fr, no, phonetic, forms: [], level: 0, nextReview: Date.now() + SR_INTERVALS[0] * 86400000, added: Date.now(), points: importedPoints ?? 0, goal: importedGoal }, importedCat));
          added++;
        }
        return updated;
      });
    }

    setImportResult({ added, updated: updated_count });
    if (added + updated_count > 0) { setImportText(""); setTimeout(() => { setImportOpen(false); setImportResult(null); }, 1800); }
  };

  const copyWords = () => {
    if (!words.length) return;
    const lines = words.map(w => {
      const pts = w.points || 0;
      const ph = w.phonetic || w.p || "";
      const goal = w.goal || "core";
      const cat = getCatForWord(w);
      return `✓ ${w.fr} = ${w.no}${ph ? ` (${ph})` : ""} [pts:${pts}] [goal:${goal}] [cat:${cat}]`;
    });
    navigator.clipboard.writeText(lines.join("\n"))
      .then(() => { setCopyFailed(false); setCopied(true); setTimeout(() => setCopied(false), 2500); })
      .catch(() => setCopyFailed(true));
  };

  const downloadStaticVocab = () => {
    const normFr = fr => (fr || "").replace(/^(le |la |les |l')/i, "").trim().toLowerCase();
    const learnedFr = new Set();
    for (const w of words) {
      const base = normFr(w.fr);
      learnedFr.add(base);
      if (base.includes("/")) base.split("/").forEach(p => { const t = p.trim(); if (t) learnedFr.add(t); });
    }
    const lines = ["STATISK VOKABULAR I APPEN", "=".repeat(50), ""];
    for (const [section, entries] of [["vocab_list", VOCAB_LIST], ...Object.entries(STATIC_VOCAB)]) {
      lines.push(`\n[${section.toUpperCase()}] — ${entries.length} ord`);
      lines.push("-".repeat(40));
      for (const v of entries) {
        const fr = normFr(v.fr);
        const known = learnedFr.has(fr) ? " ✓" : "";
        const ph = v.phonetic || v.p || "";
        lines.push(`${v.fr} = ${v.no}${ph ? `  (${ph})` : ""}${known}`);
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "app-vokabular.txt"; a.click();
    URL.revokeObjectURL(url);
  };

  const downloadWords = () => {
    if (!words.length) return;
    const lines = words
      .slice()
      .sort((a, b) => (a.fr || "").localeCompare(b.fr || ""))
      .map(w => {
        const pts = w.points || 0;
        const ph = w.phonetic || w.p || "";
        const goal = w.goal || "core";
        const cat = getCatForWord(w);
        return `✓ ${w.fr} = ${w.no}${ph ? ` (${ph})` : ""} [pts:${pts}] [goal:${goal}] [cat:${cat}]`;
      });
    const text = `Ordbank — ${words.length} ord\n${"=".repeat(40)}\n\n` + lines.join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "ordbank.txt"; a.click();
    URL.revokeObjectURL(url);
  };

  const clearWords = () => {
    if (!window.confirm("Slette hele ordbanken? Dette kan ikke angres. Lag en sikkerhetskopi i profilen først.")) return;
    onClearWords?.();
  };

  const panelBg = "var(--track)";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 66 }}>
      <div style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 16px" }}>
          <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: "0 8px 0 0" }}>← Banken</button>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
            <span style={{ color: "var(--cream)" }}>◈</span> Ordbanken
          </div>
          <div style={{ width: 70 }} />
        </div>
        <div style={{ display: "flex", gap: 6, padding: "0 16px 8px" }}>
          <button onClick={() => setCatManageOpen(true)}
            style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", padding: "0 6px", flex: "1 1 auto", minHeight: 44, whiteSpace: "nowrap", cursor: "pointer", fontFamily: "var(--font-body)" }}>Kategorier</button>
          <button onClick={() => { setImportOpen(o => !o); setAddOpen(false); }}
            style={{ background: importOpen ? "var(--track)" : "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", padding: "0 6px", flex: "1 1 auto", minHeight: 44, whiteSpace: "nowrap", cursor: "pointer", fontFamily: "var(--font-body)" }}>↑ Import/eksport</button>
          <button onClick={() => { setAddOpen(o => !o); setImportOpen(false); }}
            style={{ background: addOpen ? "var(--track)" : "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", padding: "0 6px", flex: "1 1 auto", minHeight: 44, whiteSpace: "nowrap", cursor: "pointer", fontFamily: "var(--font-body)" }}>+ Legg til</button>
        </div>
        {words.length > 0 && (
          <div style={{ display: "flex", gap: 6, padding: "0 16px 8px" }}>
            <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8 }}>
              <input value={query} onChange={e => setQuery(e.target.value)} aria-label="Søk i ordbanken" placeholder="Søk etter ord…" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                style={{ flex: 1, minWidth: 0, minHeight: 44, background: "none", border: "none", outline: "none", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "0 12px" }} />
              {query && <button aria-label="Tøm søk" onClick={() => setQuery("")} style={{ width: 44, height: 44, flexShrink: 0, background: "none", border: "none", color: "var(--text-subtle)", fontSize: 16, cursor: "pointer" }}>✕</button>}
            </div>
            {!picked && <button onClick={startSelecting}
              style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", padding: "0 12px", minHeight: 44, whiteSpace: "nowrap", cursor: "pointer", fontFamily: "var(--font-body)" }}>Velg flere</button>}
          </div>
        )}
        {moved && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "0 16px 12px" }}>
            <span role="status" style={{ fontSize: "var(--ex-body-size)", color: "var(--text)" }}>{moved.text}</span>
            <button onClick={undoMove} style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontSize: "var(--ex-body-size)", padding: "0 14px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>Angre</button>
          </div>
        )}
      </div>

      {importOpen && (
        <div style={{ background: panelBg, borderBottom: "1px solid var(--border)", padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.5 }}>Ett ord per linje: <span style={{ color: "var(--text)" }}>{exampleLine(FIRST_EXAMPLE)}</span></div>
          <textarea placeholder={`${exampleLine(FIRST_EXAMPLE)}\n${exampleLine(SECOND_EXAMPLE)}`} value={importText} onChange={e => { setImportText(e.target.value); setImportResult(null); }} rows={5}
            style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", lineHeight: 1.5, padding: "10px 12px", outline: "none", resize: "vertical" }} />
          {importResult?.error && (
            <div role="alert" style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, color: "var(--fb-wrong)" }}>
              ✗ Teksten kunne ikke leses. Skriv ett ord per linje.
            </div>
          )}
          {importResult && !importResult.error && (
            <div role="status" style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, fontWeight: "bold", color: (importResult.added + importResult.updated) > 0 ? "var(--fb-correct)" : "var(--text)" }}>
              {importResult.added === 0 && importResult.updated === 0
                ? "Ingen nye ord funnet."
                : [
                    importResult.added > 0 && `✓ ${importResult.added} nye ord lagt til`,
                    importResult.updated > 0 && `${importResult.updated} oppdatert`,
                  ].filter(Boolean).join(", ") + "."}
            </div>
          )}
          <button onClick={importWords} disabled={!importText.trim()} className={importText.trim() ? "btn-shine" : ""}
            style={{ background: importText.trim() ? "var(--cream)" : "var(--track)", border: "none", borderRadius: 14, color: importText.trim() ? "var(--bg)" : "var(--text-subtle)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: "var(--ex-body-size)", padding: "10px", minHeight: 48, cursor: importText.trim() ? "pointer" : "default" }}>
            Importer ord
          </button>
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
            <button onClick={downloadStaticVocab}
              style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", padding: "8px 14px", minHeight: 44, cursor: "pointer", textAlign: "left" }}>
              ↓ Last ned app-vokabular
            </button>
            <button onClick={downloadWords}
              style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream-deep)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", padding: "8px 14px", minHeight: 44, cursor: "pointer", textAlign: "left" }}>
              ↓ Last ned min ordbank
            </button>
          </div>
        </div>
      )}

      {addOpen && (
        <div style={{ background: panelBg, borderBottom: "1px solid var(--border)", padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
          <input placeholder={`Ord på ${langNameNo} *`} lang={langCode} value={addFr} onChange={e => { setAddFr(e.target.value); setAddMessage(""); }} style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "8px 12px", minHeight: 44, outline: "none" }} />
          <input placeholder="Norsk oversettelse" value={addNo} onChange={e => setAddNo(e.target.value)} style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "8px 12px", minHeight: 44, outline: "none" }} />
          <input placeholder={`Uttale (f.eks. ${FIRST_EXAMPLE.phonetic})`} value={addPhonetic} onChange={e => setAddPhonetic(e.target.value)} onKeyDown={e => e.key === "Enter" && addWord()}
            style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "8px 12px", minHeight: 44, outline: "none" }} />
          {addMessage && <div role="status" style={{ fontSize: "var(--ex-body-size)", color: "var(--color-error)" }}>{addMessage}</div>}
          <button onClick={addWord} disabled={!addFr.trim()} className={addFr.trim() ? "btn-shine" : ""}
            style={{ background: addFr.trim() ? "var(--cream)" : "var(--track)", border: "none", borderRadius: 14, color: addFr.trim() ? "var(--bg)" : "var(--text-subtle)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: "var(--ex-body-size)", padding: "10px", minHeight: 48, cursor: addFr.trim() ? "pointer" : "default" }}>
            Lagre ord
          </button>
        </div>
      )}

      <div style={{ padding: "8px 16px 24px", flex: 1, overflowY: "auto" }}>
        {words.length === 0 ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "30vh" }}>
            <div style={{ fontSize: 40, opacity: 0.3, marginBottom: 16 }}>◎</div>
            <p style={{ color: "var(--text-subtle)", textAlign: "center", lineHeight: 1.9 }}>Ingen ord lagret ennå.<br />Gjør «Dagens fem gloser», så kommer ordene hit.</p>
          </div>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4, marginBottom: 8 }}>
              {MASTERY_LABELS.map((label, i) => {
                const count = words.filter(w => getWordTier(w.points || 0) === i).length;
                const active = filterTier === i;
                return (
                  <button key={i} onClick={() => setFilterTier(active ? null : i)} aria-pressed={active}
                    style={{ background: active ? MASTERY_COLORS[i] + "22" : "none", border: `1px solid ${active ? MASTERY_COLORS[i] : "transparent"}`, borderRadius: 20, padding: "4px 2px", minHeight: 44, whiteSpace: "nowrap", lineHeight: 1.3, cursor: "pointer", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", fontWeight: active ? 600 : 400, color: active ? "var(--text)" : "var(--text-subtle)" }}>
                    <span style={{ color: MASTERY_COLORS[i] }}>{active ? "✓" : "●"}</span> {label}<span style={{ display: "block" }}>({count})</span>
                  </button>
                );
              })}
              {filterTier !== null && (
                <button onClick={() => setFilterTier(null)} style={{ gridColumn: "1 / -1", background: "none", border: "1px solid var(--border)", borderRadius: 20, padding: "3px 12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>✕ Vis alle</button>
              )}
            </div>

            {searching && !shown.length && (
              <p role="status" style={{ color: "var(--text-subtle)", textAlign: "center", marginBottom: 24 }}>Ingen ord passer søket.</p>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 24 }}>
              {allCats.map(cat => {
                const catWords = shown
                  .filter(w => getCatForWord(w) === cat)
                  .sort((a, b) => (a.points || 0) - (b.points || 0));
                if (!catWords.length) return null;
                const open = searching || openSections.has(cat);
                return (
                  <div key={cat}>
                    <button onClick={() => toggleSection(cat)} disabled={searching}
                      style={{ width: "100%", background: "none", border: "none", borderBottom: "1px solid var(--border)", padding: "6px 0", minHeight: 44, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontFamily: "var(--font-body)", color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", lineHeight: 1.4, textAlign: "left", gap: 8, marginBottom: open ? 8 : 0 }}>
                      <span>{cat} <span>({catWords.length})</span></span>
                      <span aria-hidden="true" style={{ fontSize: "var(--ex-small-size)" }}>{open ? "▾" : "▸"}</span>
                    </button>
                    {open && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {catWords.map((w, i) => (
                          <WordCard key={`${w.id}-${w.fr}`} w={w} checked={picked ? picked.has(w) : undefined} onClick={() => picked ? togglePicked(w) : setSelectedWord(w)} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
        {words.length > 0 && !picked && !searching && (
          <div style={{ paddingBottom: 24, display: "flex", flexDirection: "column", gap: 10 }}>
            <button onClick={copyWords}
              style={{ background: copied ? "var(--fb-correct-bg)" : "none", border: `1px solid ${copied ? "var(--fb-correct-border)" : "var(--border)"}`, borderRadius: 8, color: copied ? "var(--fb-correct)" : "var(--cream-deep)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "12px 20px", cursor: "pointer", width: "100%", transition: "all 0.3s", fontWeight: copied ? "bold" : "normal" }}>
              {copied ? "✓ Kopiert!" : "Kopier ordlisten min"}
            </button>
            {copyFailed && (
              <div role="alert" style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, color: "var(--fb-wrong)" }}>✗ Kunne ikke kopiere. Last ned ordbanken i stedet.</div>
            )}
            <button onClick={clearWords}
              style={{ background: "none", border: "1px solid rgba(225,112,85,0.4)", borderRadius: 8, color: "var(--color-error)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "12px 20px", cursor: "pointer", width: "100%" }}>
              Nullstill ordbanken
            </button>
          </div>
        )}
      </div>

      {picked
        ? <SelectBar count={picked.size} onCancel={() => setPicked(null)} onMove={() => setMoveOpen(true)} />
        : <BottomNav screen={screen} showWords={showWords} onNav={onNav} />}
      {moveOpen && <MoveSheet categories={allCats} onPick={moveTo} onClose={() => setMoveOpen(false)} />}

      {selectedWord && (
        <WordDetailModal
          word={selectedWord}
          extraCats={allCats}
          words={words}
          onClose={() => setSelectedWord(null)}
          onSave={updated => {
            setWords(prev => prev.map(w => w === selectedWord ? updated : w));
            setSelectedWord(null);
          }}
          onDelete={toDelete => {
            setWords(prev => prev.filter(w => w !== toDelete));
          }}
        />
      )}

      {catManageOpen && (
        <CatManageModal
          customCats={customCats}
          words={words}
          setWords={setWords}
          onChange={changeCustomCats}
          onClose={() => setCatManageOpen(false)}
        />
      )}
    </div>
  );
}
