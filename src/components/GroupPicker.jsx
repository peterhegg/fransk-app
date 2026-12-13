import { useState } from "react";

// Bottom sheet listing the groups (vocab goals / grammar topics) with word counts.
function GroupPickerSheet({ groups, selected, onChange, onClose, wordCounts }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 500, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(26,26,46,0.45)", backdropFilter: "blur(4px)" }} onClick={onClose} />
      <div style={{ position: "relative", background: "var(--surface-solid)", borderRadius: "24px 24px 0 0", padding: "20px 20px 40px", boxShadow: "0 -4px 32px rgba(0,0,0,0.4)", maxHeight: "70dvh", display: "flex", flexDirection: "column", overflowX: "hidden", width: "100%" }}>
        <div style={{ width: 36, height: 4, background: "var(--border)", borderRadius: 99, margin: "0 auto 18px" }} />
        <div style={{ fontSize: "var(--ex-small-size)", fontWeight: 600, color: "var(--text-subtle)", marginBottom: 12, fontFamily: "var(--font-body)" }}>Velg gruppe</div>
        <div style={{ flex: 1, overflowY: "auto" }}>
          {[{ id: null, label: "Alle grupper", count: wordCounts.total }].concat(groups.map(g => ({ ...g, count: wordCounts[g.id] || 0 }))).map(g => {
            const active = selected === g.id;
            const name = g.label || g.title;
            return (
              <button key={g.id ?? "_all"} onClick={() => { onChange(g.id); onClose(); }}
                style={{ width: "100%", background: active ? "var(--accent-bg)" : "none", border: `1px solid ${active ? "var(--cream)" : "var(--border)"}`, borderRadius: 12, minHeight: 48, gap: 12, flexShrink: 0, padding: "12px 14px", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", fontFamily: "var(--font-body)", textAlign: "left" }}>
                <span style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.4, color: "var(--text)", fontWeight: active ? 600 : 400 }}>{active ? "✓ " : ""}{name}</span>
                <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", whiteSpace: "nowrap" }}>{g.count} ord</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Compact "focus group" selector. Opens the sheet on tap.
export default function GroupButton({ groups, selected, onChange, wordCounts }) {
  const [open, setOpen] = useState(false);
  if (!groups.length) return null;
  const current = groups.find(g => g.id === selected);
  const label = selected ? (current?.label || current?.title || "Gruppe") : "Alle grupper";
  return (
    <>
      <div style={{ padding: "0 24px 16px" }}>
        <button onClick={() => setOpen(true)}
          style={{ background: selected ? "var(--accent-bg)" : "none", border: `1px solid ${selected ? "var(--cream)" : "var(--border)"}`, borderRadius: 10, padding: "7px 14px", minHeight: 44, maxWidth: "100%", textAlign: "left", cursor: "pointer", fontFamily: "var(--font-body)", display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Gruppe:</span>
          <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text)", fontWeight: selected ? 600 : 400 }}>{label}</span>
          <span aria-hidden="true" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>▾</span>
        </button>
      </div>
      {open && <GroupPickerSheet groups={groups} selected={selected} onChange={onChange} onClose={() => setOpen(false)} wordCounts={wordCounts} />}
    </>
  );
}
