// Shared looks for the connection card and its dialogs, from the app's design tokens.
const button = { width: "100%", borderRadius: 12, padding: "12px", minHeight: 48, fontSize: "var(--ex-body-size)", fontFamily: "var(--font-body)", cursor: "pointer", boxSizing: "border-box" };
export const primaryButton = { ...button, background: "var(--cream)", border: "none", color: "var(--on-accent)", fontWeight: 600 };
export const plainButton = { ...button, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" };
export const textButton = { ...button, background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", textDecoration: "underline", minHeight: 44, padding: "8px 12px" };
export const bodyText = { margin: 0, fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.5 };
export const hintText = { margin: 0, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.5 };
export const steps = { margin: 0, paddingLeft: 22 };
export const stack = { display: "flex", flexDirection: "column", gap: 10 };
