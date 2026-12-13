import { motion } from "framer-motion";
import { ReplayButton } from "./ConversationBubble.jsx";
import { langCode } from "../content.js";

export default function CorrectionCard({ correction, canReplay }) {
  if (!correction) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ type: "spring", stiffness: 400, damping: 32 }}
      style={{
        background: "var(--surface-solid)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        padding: "10px 14px",
        marginTop: 6,
        maxWidth: "82%",
        alignSelf: "flex-end",
      }}
    >
      <div style={{
        fontSize: "0.8125rem",
        color: "var(--text-subtle)",
        letterSpacing: 1.5,
        textTransform: "uppercase",
        marginBottom: 6,
        fontFamily: "var(--font-body)",
        fontWeight: "var(--font-weight-medium)",
      }}>
        Liten rettelse
      </div>

      <div lang={langCode} style={{
        fontSize: "1.0625rem",
        fontFamily: "var(--font-body)",
        lineHeight: 1.6,
      }}>
        <span style={{ textDecoration: "line-through", color: "var(--text-subtle)", marginRight: 6 }}>
          {correction.original}
        </span>
        <span style={{ color: "var(--color-success)", fontWeight: "var(--font-weight-medium)" }}>
          → {correction.corrected}
        </span>
      </div>

      {correction.explanation && (
        <div style={{
          fontSize: "0.9375rem",
          color: "var(--text)",
          marginTop: 5,
          lineHeight: 1.6,
          fontFamily: "var(--font-body)",
        }}>
          {correction.explanation}
        </div>
      )}
      <ReplayButton text={correction.corrected} label="Hør rettet setning" disabled={!canReplay} />
    </motion.div>
  );
}
