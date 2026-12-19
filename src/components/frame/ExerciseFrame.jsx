import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ProgressBar from "./ProgressBar.jsx";
import { useBackHandler } from "./backGuard.js";
import { useActionBarMounted, useActionBarShown } from "./chrome.js";
import { NAV_H } from "../GameUI.jsx";
import ExitConfirm from "./ExitConfirm.jsx";
import { PrimaryButton } from "./Buttons.jsx";
import { BUTTON_TEXT } from "./instructions.js";

// Top bar: back · icon + title · right slot (e.g. the auto-play toggle).
export function FrameTopBar({ title, icon, onBack, right, backLabel = BUTTON_TEXT.back }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "var(--ex-top-pad) 12px", paddingTop: "max(var(--ex-top-pad), env(safe-area-inset-top, 0px))", borderBottom: "1px solid var(--border)", background: "var(--surface)", flexShrink: 0 }}>
      <button onClick={onBack} className="ex-btn" style={{ flexShrink: 0, minWidth: 64, minHeight: 44, padding: "0 4px", background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", fontFamily: "var(--font-body)", cursor: "pointer", textAlign: "left", whiteSpace: "nowrap" }}>
        ← {backLabel}
      </button>
      <h1 style={{ margin: 0, flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minWidth: 0, textAlign: "center", lineHeight: 1.4, fontSize: "var(--ex-title-size, var(--ex-instruction-size))", fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-body)" }}>
        {icon && <span aria-hidden="true" className="ex-title-icon" style={{ color: "var(--cream)", display: "flex" }}>{icon}</span>}
        <span style={{ minWidth: 0, overflowWrap: "anywhere", hyphens: "auto" }} lang="no">{title}</span>
      </h1>
      <div style={{ flexShrink: 0, minWidth: 44, display: "flex", justifyContent: "flex-end", alignItems: "center" }}>{right}</div>
    </div>
  );
}

// Back handler that asks "Vil du avslutte øvelsen?" once at least one answer is given.
// Back (on screen or the phone's own button): asks only once an answer is given.
// text: { title, body } — games pass GAME_EXIT_TEXT («Runden blir ikke lagret.»).
export function useExitConfirm(onBack, answered, enabled = true, text = null) {
  const [open, setOpen] = useState(false);
  const requestBack = () => (enabled && answered > 0 ? setOpen(true) : onBack());
  useBackHandler(() => {
    if (open) { setOpen(false); return true; }
    requestBack();
    return true;
  });
  const dialog = open ? <ExitConfirm title={text?.title} body={text?.body} onStay={() => setOpen(false)} onLeave={() => { setOpen(false); onBack(); }} /> : null;
  return [requestBack, dialog];
}

// Fixed button row at the bottom (Peter's decision 17): «Sjekk svar», «Neste» and
// «Se resultat» sit on the same spot in every state, so the thumb can rest there.
// primary: { label, onClick, disabled } or null (keeps the space, no jump).
// primary.enter: the Enter key also presses it (used for «Neste»/«Se resultat»
// once the answer is shown; focus is on the page, not in a field or on a button).
export function ActionBar({ primary }) {
  useActionBarMounted();
  const latest = useRef(primary);
  useEffect(() => { latest.current = primary; });
  useEffect(() => {
    const onKey = (e) => {
      const p = latest.current;
      if (e.key !== "Enter" || e.repeat || !p?.enter || p.disabled || e.target !== document.body) return;
      if (document.querySelector("[role=dialog], [role=alertdialog]")) return;
      e.preventDefault();
      p.onClick();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div data-action-bar style={{ flexShrink: 0, width: "100%", display: "flex", justifyContent: "center", padding: "var(--ex-bar-pad-top) 16px calc(var(--ex-bar-pad-bottom) + env(safe-area-inset-bottom, 0px))", borderTop: "1px solid var(--border)", background: "var(--app-bg)" }}>
      <div style={{ width: "100%", maxWidth: "var(--ex-max-width)", minHeight: "var(--ex-touch)" }}>
        {primary && <PrimaryButton onClick={primary.onClick} disabled={primary.disabled}>{primary.label}</PrimaryButton>}
      </div>
    </div>
  );
}

// The one frame for ordinary exercises:
// top bar → thin progress line → instruction → answer area / feedback / Next.
// progress: { done, total } (done = answered cards) or null for no line.
export default function ExerciseFrame({
  title, icon, onBack, right, progress, instruction, answered = 0, confirmExit = true,
  bottomNav, primary, exitText, children,
}) {
  const [requestBack, dialog] = useExitConfirm(onBack, answered, confirmExit, exitText);
  // No button row (result, empty bank): the bottom menu may show, so keep room for it.
  const barShown = useActionBarShown();
  const roomForNav = !!bottomNav && primary === undefined && !barShown;
  // Checking an answer and moving on start at the top again: the prompt and the
  // feedback are there, whatever was scrolled to before.
  const mainRef = useRef(null);
  const step = primary?.label;
  useLayoutEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [step]);
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: roomForNav ? `calc(${NAV_H}px + env(safe-area-inset-bottom, 0px))` : 0, boxSizing: "border-box" }}>
      <FrameTopBar title={title} icon={icon} onBack={requestBack} right={right} />
      {progress && <ProgressBar done={progress.done} total={progress.total} />}
      <main ref={mainRef} style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "var(--ex-main-pad)" }}>
        {/* With a button row the content hangs from the top, so nothing moves when the keyboard opens. */}
        <div style={{ width: "100%", maxWidth: "var(--ex-max-width)", margin: primary === undefined ? "auto 0" : 0, display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--ex-gap)" }}>
          {instruction && <Instruction>{instruction}</Instruction>}
          {children}
        </div>
      </main>
      {primary !== undefined && <ActionBar primary={primary} />}
      {bottomNav}
      {dialog}
    </div>
  );
}

export function Instruction({ children }) {
  return <p className="ex-instruction" style={{ margin: 0, textAlign: "center", fontSize: "var(--ex-instruction-size)", lineHeight: "var(--ex-line)", fontWeight: 500, color: "var(--text)" }}>{children}</p>;
}

// The card that holds the word or sentence being asked.
export function PromptCard({ children, style }) {
  return (
    <div data-prompt style={{ width: "100%", background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-feature)", padding: "var(--ex-card-pad)", textAlign: "center", boxShadow: "var(--shadow-md)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--ex-card-gap)", flexShrink: 0, ...style }}>
      {children}
    </div>
  );
}

// Big prompt text (the asked word). Put a SpeakableWord inside for target-language words.
export function PromptText({ children, lang }) {
  return <div lang={lang} style={{ fontSize: "var(--ex-prompt-size)", lineHeight: 1.2, color: "var(--text)", fontFamily: "var(--font-display)", overflowWrap: "anywhere" }}>{children}</div>;
}

// One line under the word: pronunciation and the listen buttons side by side,
// so the answer field stays above the keyboard. Wraps on narrow screens.
export function PromptRow({ children }) {
  return <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: "4px 12px", maxWidth: "100%" }}>{children}</div>;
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
