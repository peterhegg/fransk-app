import { useState } from "react";
import { motion } from "framer-motion";
import Tutor, { TutorAnimated } from "../components/Tutor/Tutor.jsx";
import { saveTutorPrefs } from "../hooks/useTutorPrefs.js";
import { getActiveLang } from "../languages/index.js";

// Tutor name sets per language. The `persona` on each entry is that language's
// figure for the given gender (resolved below from the language's personas).
const NAME_SETS = {
  fr: {
    f: [
      { key: "simone", label: "Simone", desc: "Stille, lest, tålmodig." },
      { key: "colette", label: "Colette", desc: "Varm, direkte, morsom." },
      { key: "marguerite", label: "Marguerite", desc: "Tankefull, presis, rolig." },
      { key: "camille", label: "Camille", desc: "Ung, nysgjerrig, energisk." },
    ],
    m: [
      { key: "henri", label: "Henri", desc: "Litterær, tålmodig, røyker pipe." },
      { key: "antoine", label: "Antoine", desc: "Entusiastisk, grundig, detaljorientert." },
      { key: "marcel", label: "Marcel", desc: "Filosofisk, rolig, ettertenksom." },
      { key: "jean-paul", label: "Jean-Paul", desc: "Ironisk, skarp, engasjert." },
    ],
  },
  "de-CH": {
    f: [
      { key: "regula", label: "Regula", desc: "Rolig, presis, varm." },
      { key: "vreni", label: "Vreni", desc: "Jordnær, direkte, humoristisk." },
      { key: "heidi", label: "Heidi", desc: "Lys, oppmuntrende, tålmodig." },
      { key: "bea", label: "Bea", desc: "Skarp, energisk, nysgjerrig." },
    ],
    m: [
      { key: "klaus", label: "Klaus", desc: "Professor, presis, glad i grammatikk." },
      { key: "beat", label: "Beat", desc: "Avslappet, vennlig, grundig." },
      { key: "urs", label: "Urs", desc: "Stillferdig, metodisk, tålmodig." },
      { key: "hans", label: "Hans", desc: "Varm, fortellerglad, engasjert." },
    ],
  },
};

export default function OnboardingScreen({ onDone }) {
  const lang = getActiveLang();
  const personaFor = (g) => (lang.tutor.personas.find(p => p.gender === g) || {}).id;
  const fPersona = personaFor("f");
  const mPersona = personaFor("m");
  const set = NAME_SETS[lang.id] || NAME_SETS.fr;
  // Attach the resolved persona to each name entry.
  const NAMES_F = set.f.map(n => ({ ...n, persona: fPersona }));
  const NAMES_M = set.m.map(n => ({ ...n, persona: mPersona }));

  const [selected, setSelected] = useState(NAMES_M[0]);

  const nameButtons = (names, persona) => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 16 }}>
      {names.map(n => {
        const isSel = selected.key === n.key;
        return (
          <button key={n.key} onClick={() => setSelected(n)} aria-pressed={isSel} style={{
            display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, minHeight: 52, minWidth: 0,
            padding: "6px", borderRadius: 14, textAlign: "left", cursor: "pointer",
            background: isSel ? "var(--accent-bg)" : "var(--surface)",
            border: `2px solid ${isSel ? "var(--cream)" : "var(--border)"}`,
            color: "var(--text)",
          }}>
            <span style={{ color: isSel ? "var(--cream)" : "var(--text-subtle)", display: "flex" }}>
              <Tutor persona={persona} emotion="idle" crop="face" size={32} title="" />
            </span>
            {isSel && <span aria-hidden="true" style={{ fontSize: "var(--ex-body-size)", fontWeight: 700, color: "var(--cream)" }}>✓</span>}
            <span style={{ fontSize: "var(--ex-body-size)", fontWeight: isSel ? 700 : 400, lineHeight: 1.4 }}>{n.label}</span>
          </button>
        );
      })}
    </div>
  );

  const handleConfirm = () => {
    const newPrefs = {
      tutorPersona: selected.persona,
      tutorName: selected.label,
      tutorVisibility: "all",
    };
    saveTutorPrefs(newPrefs);
    onDone(newPrefs);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      style={{
        height: "100dvh", background: "var(--app-bg)", color: "var(--text)",
        fontFamily: "var(--font-body)", display: "flex", flexDirection: "column",
        padding: "52px 20px 32px", overflowY: "auto", scrollbarWidth: "none",
      }}
    >
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 6, lineHeight: 1.4 }}>
        {lang.brand} · Læreren din
      </div>
      <h1 style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontWeight: 400, fontSize: 26, margin: "6px 0 4px", color: "var(--text)" }}>
        Hvem skal lære deg {lang.label.toLowerCase()}?
      </h1>
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 22, lineHeight: 1.5 }}>
        Du kan endre dette når som helst i innstillinger.
      </div>

      <div style={{
        background: "var(--surface)",
        border: "1px solid var(--border)", borderRadius: 20,
        padding: 18, display: "flex", alignItems: "center", gap: 16, marginBottom: 18,
      }}>
        <div style={{ color: "var(--accent)", flexShrink: 0 }}>
          <TutorAnimated persona={selected.persona} emotion="dignified" accessory={selected.persona === "henri" ? "pipe" : "book"} crop="bust" size={84} title={selected.label} key={selected.key} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.4 }}>Valgt</div>
          <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 22, margin: "4px 0", color: "var(--text)" }}>{selected.label}</div>
          <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", lineHeight: 1.5 }}>{selected.desc}</div>
        </div>
      </div>

      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 8, lineHeight: 1.4 }}>Hun</div>
      {nameButtons(NAMES_F, fPersona)}

      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 8, lineHeight: 1.4 }}>Han</div>
      {nameButtons(NAMES_M, mPersona)}

      <button onClick={handleConfirm} className="press home-primary" style={{ flexShrink: 0, marginTop: "auto" }}>
        Møt {selected.label}
      </button>
    </motion.div>
  );
}
