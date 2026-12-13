import { useState } from "react";
import ProgressBar from "./ProgressBar.jsx";
import ExitConfirm from "./ExitConfirm.jsx";
import { BUTTON_TEXT } from "./instructions.js";

// Top bar: back · icon + title · right slot (e.g. the auto-play toggle).
export function FrameTopBar({ title, icon, onBack, right, backLabel = BUTTON_TEXT.back }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "10px 12px", paddingTop: "max(10px, env(safe-area-inset-top, 0px))", borderBottom: "1px solid var(--border)", background: "var(--surface)", flexShrink: 0 }}>
      <button onClick={onBack} className="ex-btn" style={{ minWidth: 64, minHeight: 44, padding: "0 8px", background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", fontFamily: "var(--font-body)", cursor: "pointer", textAlign: "left", whiteSpace: "nowrap" }}>
        ← {backLabel}
      </button>
      <h1 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, minWidth: 0, fontSize: "var(--ex-instruction-size)", fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-body)" }}>
        {icon && <span aria-hidden="true" style={{ color: "var(--cream)", display: "flex" }}>{icon}</span>}
        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
      </h1>
      <div style={{ minWidth: 64, display: "flex", justifyContent: "flex-end", alignItems: "center" }}>{right}</div>
    </div>
  );
}

// Back handler that asks "Vil du avslutte øvelsen?" once at least one answer is given.
export function useExitConfirm(onBack, answered, enabled = true) {
  const [open, setOpen] = useState(false);
  const requestBack = () => (enabled && answered > 0 ? setOpen(true) : onBack());
  const dialog = open ? <ExitConfirm onStay={() => setOpen(false)} onLeave={() => { setOpen(false); onBack(); }} /> : null;
  return [requestBack, dialog];
}

// The one frame for ordinary exercises:
// top bar → thin progress line → instruction → answer area / feedback / Next.
// progress: { done, total } (done = answered cards) or null for no line.
export default function ExerciseFrame({
  title, icon, onBack, right, progress, instruction, answered = 0, confirmExit = true,
  bottomNav, children,
}) {
  const [requestBack, dialog] = useExitConfirm(onBack, answered, confirmExit);
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)" }}>
      <FrameTopBar title={title} icon={icon} onBack={requestBack} right={right} />
      {progress && <ProgressBar done={progress.done} total={progress.total} />}
      <main style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "24px 16px 32px" }}>
        <div style={{ width: "100%", maxWidth: "var(--ex-max-width)", margin: "auto 0", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--ex-gap)" }}>
          {instruction && <Instruction>{instruction}</Instruction>}
          {children}
        </div>
      </main>
      {bottomNav}
      {dialog}
    </div>
  );
}

export function Instruction({ children }) {
  return <p style={{ margin: 0, textAlign: "center", fontSize: "var(--ex-instruction-size)", lineHeight: "var(--ex-line)", fontWeight: 500, color: "var(--text)" }}>{children}</p>;
}

// The card that holds the word or sentence being asked.
export function PromptCard({ children, style }) {
  return (
    <div data-prompt style={{ width: "100%", background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-feature)", padding: "24px 20px", textAlign: "center", boxShadow: "var(--shadow-md)", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, ...style }}>
      {children}
    </div>
  );
}

// Big prompt text (the asked word). Put a SpeakableWord inside for target-language words.
export function PromptText({ children, lang }) {
  return <div lang={lang} style={{ fontSize: "var(--ex-prompt-size)", lineHeight: 1.2, color: "var(--text)", fontFamily: "var(--font-display)", overflowWrap: "anywhere" }}>{children}</div>;
}

export function Phonetic({ children }) {
  if (!children) return null;
  return <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>({children})</div>;
}

export function EmptyState({ icon, message }) {
  return (
    <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {icon && <div aria-hidden="true" style={{ fontSize: 36, color: "var(--text-subtle)" }}>{icon}</div>}
      <p style={{ margin: 0, color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", lineHeight: "var(--ex-line)" }}>{message}</p>
    </div>
  );
}

// Answer options before checking. Selection only; feedback comes from FeedbackBox.
export function ChoiceGrid({ options, selected, onSelect, lang }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%" }}>
      {options.map((opt, i) => (
        <button key={i} lang={lang} className="ex-option press" aria-pressed={selected === opt} onClick={() => onSelect(opt)}>{opt}</button>
      ))}
    </div>
  );
}

// Text answer field: no autocorrect/autocapitalise (spelling is what is trained).
export function AnswerInput({ value, onChange, onSubmit, placeholder, lang, inputRef, autoFocus = true, label }) {
  return (
    <input ref={inputRef} value={value} onChange={e => onChange(e.target.value)}
      onKeyDown={e => { if (e.key === "Enter" && value.trim()) onSubmit(); }}
      placeholder={placeholder} aria-label={label || placeholder} lang={lang} className="ex-input"
      autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} autoFocus={autoFocus} />
  );
}
