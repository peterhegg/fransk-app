import { useState } from "react";
import FeedbackIcon from "./FeedbackIcon.jsx";
import { FEEDBACK_TEXT } from "./instructions.js";
import { effectPrefs } from "./effects.js";
import { useFeedbackEffects } from "./useFeedbackEffects.js";
import SpeakableWord from "./SpeakableWord.jsx";
import { langCode } from "../../content.js";

const TONE = {
  correct: { fg: "var(--fb-correct)", bg: "var(--fb-correct-bg)", bd: "var(--fb-correct-border)", anim: "fb-anim-correct" },
  wrong:   { fg: "var(--fb-wrong)",   bg: "var(--fb-wrong-bg)",   bd: "var(--fb-wrong-border)",   anim: "fb-anim-wrong" },
  retry:   { fg: "var(--fb-wrong)",   bg: "var(--fb-wrong-bg)",   bd: "var(--fb-wrong-border)",   anim: "fb-anim-wrong" },
  close:   { fg: "var(--fb-close)",   bg: "var(--fb-close-bg)",   bd: "var(--fb-close-border)",   anim: "" },
};

// The one correct / wrong / close box. Plays the answer effects when it appears
// (and again when kind or effectKey changes). `silent` skips sound/vibration.
export default function FeedbackBox({ kind, title, children, effectKey, silent = false, style }) {
  const [prefs] = useState(effectPrefs);
  useFeedbackEffects(kind, effectKey, !silent);
  const t = TONE[kind] || TONE.close;
  return (
    <div className={prefs.animation ? t.anim : ""} data-feedback={kind}
      style={{
        width: "100%", background: t.bg, border: `1.5px solid ${t.bd}`, borderRadius: "var(--radius-card)",
        padding: "var(--ex-feedback-pad)", textAlign: "center", color: "var(--text)",
        fontSize: "var(--ex-body-size)", lineHeight: "var(--ex-line)", ...style,
      }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: t.fg, fontWeight: 700, fontSize: "var(--ex-instruction-size)" }}>
        <FeedbackIcon kind={kind} />
        <span>{title ?? FEEDBACK_TEXT[kind]}</span>
      </div>
      {children && <div style={{ marginTop: "var(--ex-card-gap)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--ex-card-gap)" }}>{children}</div>}
    </div>
  );
}

// "Du svarte: …" / "Riktig svar: …" lines used inside a FeedbackBox.
// The target-language correct answer can be tapped to hear it (never played by
// itself). `speak` turns it on for other lines holding a real word, such as a
// chosen option; a misspelled typed answer stays silent.
export function AnswerLine({ label, children, strong = false, lang, speak = strong }) {
  const speakable = speak && lang === langCode && typeof children === "string" && /\p{L}/u.test(children);
  return (
    <div style={{ fontSize: "var(--ex-body-size)" }}>
      <span style={{ color: "var(--text-subtle)" }}>{label} </span>
      {speakable
        ? <SpeakableWord text={children} lang={lang} style={{ fontWeight: strong ? 700 : 400 }} />
        : <span lang={lang} style={{ fontWeight: strong ? 700 : 400 }}>{children}</span>}
    </div>
  );
}
