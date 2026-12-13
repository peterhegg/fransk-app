import { speak as ttsSpeak, stop as ttsStop, isSpeakingText } from "../../tts.js";
import { langCode } from "../../content.js";

function defaultSpeak(text, rate) {
  if (isSpeakingText(text)) { ttsStop(); return; }
  ttsSpeak(text, { rate });
}

function SpeakerIcon({ size }) {
  return (
    <svg className="ex-speak-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" />
    </svg>
  );
}

// A foreign word or sentence you can tap to hear. Use it for every target-
// language word on screen. `speak` defaults to the shared TTS engine.
export default function SpeakableWord({ text, children, speak, rate = 0.85, lang = langCode, icon = true, iconSize = 18, className = "", style }) {
  if (!text) return children ?? null;
  const say = () => (speak ? speak(text, rate) : defaultSpeak(text, rate));
  return (
    <button type="button" className={`ex-speak ${className}`} onClick={say} aria-label={`Hør: ${text}`} style={style}>
      <span lang={lang}>{children ?? text}</span>
      {icon && <SpeakerIcon size={iconSize} />}
    </button>
  );
}
