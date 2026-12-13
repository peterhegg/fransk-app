import { useRef, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useConversation } from "../hooks/useConversation.jsx";
import { useLatest } from "../hooks/useLatest.js";
import VoiceOrb from "../components/VoiceOrb.jsx";
import CorrectionCard from "../components/CorrectionCard.jsx";
import ConversationBubble from "../components/ConversationBubble.jsx";
import BottomNav from "../components/BottomNav.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";

const LANG_FLAG = getActiveLang().flag;
const LANG_NAME = langCode === "fr" ? "fransk" : "tysk";

const isSpeechSupported = !!(
  typeof window !== "undefined" &&
  (window.SpeechRecognition || window.webkitSpeechRecognition)
);

export default function VoiceScreen({ onBack, screen, showWords, onNav }) {
  const {
    history,
    status,
    currentCorrection,
    estimatedLevel,
    startListening,
    stopListening,
    interruptSpeaking,
    stopAll,
    reset,
  } = useConversation();

  const bottomRef = useRef(null);

  // Replay must not be picked up by the mic or cut off the live reply.
  const canReplay = status === "idle" || status === "error";

  // The reply is already last in history when the correction arrives, and the
  // hook clears it when the mic restarts, so keep a copy until the next reply.
  const [kept, setKept] = useState(null);
  if (currentCorrection && kept?.correction !== currentCorrection) {
    setKept({ correction: currentCorrection, index: history.length - 2 });
  }
  if (kept && history.length === 0) setKept(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, kept]);

  // Stop mic/TTS when navigating away mid-conversation — otherwise they keep
  // running detached from the unmounted screen.
  // Unmount cleanup calls the latest stopAll, not the first render's.
  const stopAllRef = useLatest(stopAll);
  useEffect(() => () => stopAllRef.current(), [stopAllRef]);

  const handleOrbClick = () => {
    if (status === "idle" || status === "error") startListening();
    else if (status === "listening") stopListening();
    else if (status === "speaking")  interruptSpeaking();
  };

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      height: "100dvh",
      background: "var(--app-bg)",
      fontFamily: "var(--font-body)",
    }}>

      {/* Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "var(--space-3) var(--space-5)",
        borderBottom: "1px solid var(--border)",
        background: "var(--surface)",
        boxShadow: "var(--shadow-sm)",
        flexShrink: 0,
      }}>
        <button onClick={onBack} style={{
          background: "none", border: "none", color: "var(--cream-deep)",
          fontSize: "var(--font-size-sm)", cursor: "pointer",
          fontFamily: "var(--font-body)", padding: "0 8px 0 0", minHeight: 44,
        }}>
          ← Tilbake
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span style={{
            fontSize: "var(--font-size-base)",
            fontWeight: "var(--font-weight-medium)",
            color: "var(--text)",
          }}>
            Samtale
          </span>
          <motion.span
            key={estimatedLevel}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            style={{
              fontSize: "var(--font-size-xs)",
              background: "rgba(230,211,168,0.1)",
              color: "var(--cream-deep)",
              borderRadius: "var(--radius-full)",
              padding: "2px 8px",
              fontWeight: "var(--font-weight-medium)",
            }}
          >
            {estimatedLevel}
          </motion.span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <ThemeToggle />
          {history.length > 0 ? (
            <button onClick={reset} style={{
              background: "none",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-sm)",
              color: "var(--text-subtle)",
              fontSize: "var(--font-size-xs)",
              padding: "4px 10px",
              minWidth: 44,
              minHeight: 44,
              cursor: "pointer",
              fontFamily: "var(--font-body)",
            }}>
              Ny
            </button>
          ) : (
            <div style={{ width: 44 }} />
          )}
        </div>
      </div>

      {/* Conversation scroll area */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        padding: "var(--space-5) var(--space-4) 0",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
        scrollbarWidth: "none",
      }}>

        {history.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30, delay: 0.1 }}
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "var(--space-4)",
              padding: "var(--space-12) var(--space-6)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 44 }}>{LANG_FLAG}</div>
            <div style={{
              fontSize: "var(--font-size-xl)",
              fontWeight: "var(--font-weight-semibold)",
              color: "var(--text)",
              letterSpacing: "-0.2px",
            }}>
              Klar til å snakke?
            </div>
            <div style={{
              fontSize: "var(--font-size-sm)",
              color: "var(--text-subtle)",
              lineHeight: "var(--line-height-relaxed)",
              maxWidth: 270,
            }}>
              Trykk på mikrofonen og si noe på {LANG_NAME}. Claude svarer på {LANG_NAME} og retter forsiktig én feil om gangen.
            </div>
            {!isSpeechSupported && (
              <div style={{
                fontSize: "var(--font-size-sm)",
                color: "var(--color-error)",
                background: "rgba(225,112,85,0.08)",
                border: "1px solid rgba(225,112,85,0.2)",
                borderRadius: "var(--radius-md)",
                padding: "12px 16px",
                maxWidth: 280,
                lineHeight: "var(--line-height-normal)",
              }}>
                Nettleseren din støtter ikke talegjenkjenning. Prøv Chrome eller Safari på iOS/Android.
              </div>
            )}
          </motion.div>
        )}

        <AnimatePresence initial={false}>
          {history.map((msg, i) => {
            const showCorrection = kept?.index === i && history.length <= i + 3;
            return (
              <motion.div
                key={i}
                layout
                style={{ display: "flex", flexDirection: "column" }}
              >
                <ConversationBubble message={msg} canReplay={canReplay} />
                <AnimatePresence>
                  {showCorrection && (
                    <CorrectionCard correction={kept.correction} canReplay={canReplay} />
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>

        <div ref={bottomRef} style={{ height: 4 }} />
      </div>

      {/* Orb area */}
      <div style={{
        padding: "var(--space-5) 0 104px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "var(--bg)",
        flexShrink: 0,
      }}>
        <VoiceOrb
          status={status}
          onClick={isSpeechSupported ? handleOrbClick : undefined}
          disabled={!isSpeechSupported || status === "thinking"}
          key={status === "error" ? "error" : "normal"}
        />
      </div>

      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}
