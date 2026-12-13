import { motion } from "framer-motion";
import { motionAllowed } from "./frame/effects.js";

const MicIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
    <line x1="12" y1="19" x2="12" y2="23"/>
    <line x1="8"  y1="23" x2="16" y2="23"/>
  </svg>
);

const WaveformBars = ({ moving }) => {
  const bars = [
    { height: 12, delay: 0.00 },
    { height: 22, delay: 0.10 },
    { height: 16, delay: 0.20 },
    { height: 24, delay: 0.05 },
    { height: 10, delay: 0.15 },
  ];
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
      {bars.map((b, i) => (
        <motion.div
          key={i}
          style={{ width: 3, height: b.height, borderRadius: 2, background: "white", originY: 0.5 }}
          animate={moving ? { scaleY: [0.3, 1, 0.3] } : { scaleY: 1 }}
          transition={moving ? { repeat: Infinity, duration: 0.65, delay: b.delay, ease: "easeInOut" } : { duration: 0 }}
        />
      ))}
    </div>
  );
};

const orbAnimations = {
  // No pulse at rest: constant movement steals attention from the text.
  idle: {
    animate: { scale: 1 },
    transition: { duration: 0.2 },
  },
  listening: {
    animate: { scale: 1.06 },
    transition: { type: "spring", stiffness: 400, damping: 30 },
  },
  thinking: {
    animate: { opacity: [1, 0.68, 1], scale: [1, 0.96, 1] },
    transition: { repeat: Infinity, duration: 1.1, ease: "easeInOut" },
  },
  speaking: {
    animate: { scale: [1, 1.03, 1] },
    transition: { repeat: Infinity, duration: 0.75, ease: "easeInOut" },
  },
  error: {
    animate: { scale: [1, 1.04, 1] },
    transition: { repeat: Infinity, duration: 0.5, ease: "easeInOut" },
  },
};

const shadows = {
  idle:      "0 8px 32px rgba(46,107,230,0.35)",
  listening: "0 8px 40px rgba(46,107,230,0.60)",
  thinking:  "0 8px 24px rgba(46,107,230,0.25)",
  speaking:  "0 8px 40px rgba(46,107,230,0.50)",
  error:     "0 8px 32px rgba(200,58,58,0.45)",
};

const labels = {
  idle:      "Trykk for å snakke",
  listening: "Lytter…",
  thinking:  "Tenker…",
  speaking:  "Trykk for å avbryte",
  error:     "Noe gikk galt — prøv igjen",
};

export default function VoiceOrb({ status, onClick, disabled, errorText }) {
  const moving = motionAllowed();
  const anim = moving ? orbAnimations[status] || orbAnimations.idle : orbAnimations.idle;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <div style={{ position: "relative", width: 88, height: 88 }}>

        {status === "listening" && (
          <>
            <span className="voice-ring voice-ring-1" />
            <span className="voice-ring voice-ring-2" />
            <span className="voice-ring voice-ring-3" />
          </>
        )}

        <motion.button
          onClick={onClick}
          disabled={disabled}
          aria-label={status === "listening" ? "Slutt å lytte" : status === "speaking" ? "Avbryt opplesingen" : "Start å snakke"}
          animate={anim.animate}
          transition={anim.transition}
          whileTap={!disabled ? { scale: 0.93 } : {}}
          style={{
            position: "relative",
            zIndex: 1,
            width: 88,
            height: 88,
            borderRadius: "50%",
            border: "none",
            cursor: disabled ? "default" : "pointer",
            background: status === "listening"
              ? "linear-gradient(135deg, #8B7FF0, var(--accent))"
              : status === "error"
              ? "linear-gradient(135deg, #c83a3a, #e05555)"
              : "linear-gradient(135deg, var(--accent), var(--accent-light))",
            boxShadow: shadows[status] || shadows.idle,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "box-shadow 0.3s ease, background 0.3s ease",
            opacity: disabled ? 0.5 : 1,
          }}
        >
          {status === "speaking" ? <WaveformBars moving={moving} /> : <MicIcon />}
        </motion.button>
      </div>

      <motion.div
        key={status}
        role={errorText ? "alert" : undefined}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        style={{
          fontSize: "var(--ex-small-size)",
          color: errorText ? "var(--text)" : "var(--text-subtle)",
          fontFamily: "var(--font-body)",
          lineHeight: 1.45,
          minHeight: 22,
          maxWidth: 320,
          padding: "0 16px",
          textAlign: "center",
        }}
      >
        {errorText || labels[status] || ""}
      </motion.div>
    </div>
  );
}
