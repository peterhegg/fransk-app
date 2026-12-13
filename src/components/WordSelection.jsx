// "Select several" in the word bank: the bar that replaces the bottom navigation
// and the sheet with the target categories.
const button = { minHeight: 48, borderRadius: 12, fontFamily: "var(--font-body)", fontSize: 15, cursor: "pointer" };

export function SelectBar({ count, onCancel, onMove }) {
  return (
    <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 100, display: "flex", alignItems: "center", gap: 10, padding: "9px 16px calc(9px + env(safe-area-inset-bottom))", background: "var(--surface-solid)", borderTop: "1px solid var(--border)" }}>
      <button onClick={onCancel} style={{ ...button, background: "none", border: "1px solid var(--border)", color: "var(--text)", padding: "0 16px" }}>Avbryt</button>
      <span role="status" style={{ flex: 1, textAlign: "center", fontSize: 15, color: "var(--text-subtle)" }}>{count} valgt</span>
      <button onClick={onMove} disabled={!count}
        style={{ ...button, background: count ? "var(--cream)" : "var(--track)", border: "none", color: count ? "var(--bg)" : "var(--text-subtle)", fontWeight: 600, padding: "0 20px" }}>Flytt til …</button>
    </div>
  );
}

export function MoveSheet({ categories, onPick, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 500, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(26,26,46,0.4)", backdropFilter: "blur(4px)" }} onClick={onClose} />
      <div style={{ position: "relative", background: "var(--surface-solid)", borderRadius: "24px 24px 0 0", padding: "20px 20px calc(20px + env(safe-area-inset-bottom))", maxHeight: "80dvh", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text)" }}>Flytt til</div>
        <div style={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {categories.map(cat => (
            <button key={cat} onClick={() => onPick(cat)}
              style={{ ...button, flexShrink: 0, textAlign: "left", padding: "0 14px", background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>{cat}</button>
          ))}
        </div>
        <button onClick={onClose} style={{ ...button, flexShrink: 0, background: "none", border: "1px solid var(--border)", color: "var(--text-subtle)" }}>Avbryt</button>
      </div>
    </div>
  );
}
