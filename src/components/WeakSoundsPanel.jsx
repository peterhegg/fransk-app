import { useState, useMemo, lazy, Suspense } from "react";
import { loadLog, weakSounds, weakWords } from "../pronunciation/log.js";
import { SOUNDS } from "../pronunciation/sounds.js";
import { speak as ttsSpeak } from "../tts.js";
import { LEVEL_UI, levelOf } from "../pronunciation/scoring.js";
import { recordingSupported } from "../pronunciation/support.js";
import BottomNav from "./BottomNav.jsx";
import AzureUsageMeter from "./AzureUsageMeter.jsx";

const PronunciationCoach = lazy(() => import("./PronunciationCoach.jsx"));

// "Svake lyder": top-5 weakest sounds from the log, each with a short tip and
// a drill list; tapping a drill item opens the coach on it.
export default function WeakSoundsPanel({ onClose, screen, showWords, onNav }) {
  const coachAvailable = recordingSupported();
  const [practice, setPractice] = useState(null); // French text being drilled
  // Re-read the log whenever a drill closes so new scores show up.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const log = useMemo(() => loadLog(), [practice === null]);
  const sounds = useMemo(() => weakSounds(log, 5), [log]);
  const words = useMemo(() => weakWords(log, 5), [log]);
  const [open, setOpen] = useState(sounds[0]?.id || null);

  const card = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "14px 16px", width: "100%", maxWidth: 400, boxSizing: "border-box" };
  const row = { minHeight: 56, display: "flex", alignItems: "center", gap: 10, width: "100%", background: "none", border: "none", cursor: "pointer", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: 17, textAlign: "left", padding: 0 };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)" }}>
      <div style={{ display: "flex", alignItems: "center", padding: "14px 16px", borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
        <button onClick={practice ? () => setPractice(null) : onClose} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: 15, cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 48, padding: "0 8px" }}>← Tilbake</button>
        <div style={{ flex: 1, textAlign: "center", fontSize: 16 }}>Svake lyder</div>
        <div style={{ width: 60 }} />
      </div>

      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "20px 16px" }}>
        {practice ? (
          <>
            <div style={{ fontSize: 30, fontFamily: "var(--font-display)" }}>{practice}</div>
            <button onClick={() => ttsSpeak(practice, { rate: 0.7 })} style={{ minHeight: 56, borderRadius: 14, padding: "0 24px", fontSize: 17, background: "var(--bg)", color: "var(--text)", border: "1.5px solid var(--border)", cursor: "pointer", fontFamily: "var(--font-body)" }}>🔊 Hør</button>
            <Suspense fallback={<div style={{ color: "var(--text-subtle)" }}>Laster …</div>}>
              <PronunciationCoach key={practice} referenceText={practice} kind={practice.includes(" ") ? "sentence" : "word"} nextLabel="Ferdig ✓" onNext={() => setPractice(null)} />
            </Suspense>
          </>
        ) : sounds.length === 0 ? (
          <div style={{ ...card, textAlign: "center", lineHeight: 1.7, fontSize: 16 }}>
            Ingen svake lyder ennå. Si noen ord eller setninger med uttalescore, så dukker de som trenger øving opp her.
          </div>
        ) : (
          <>
            {sounds.map(s => {
              const info = SOUNDS[s.id];
              const lv = LEVEL_UI[levelOf(s.avg)];
              const isOpen = open === s.id;
              return (
                <div key={s.id} style={card}>
                  <button onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen} style={row}>
                    <span style={{ flex: 1, fontWeight: 600 }}>{info.label}</span>
                    <span style={{ color: lv.color, fontWeight: 700, fontSize: 15 }}>{lv.icon} {s.avg}</span>
                  </button>
                  {isOpen && (
                    <div style={{ paddingBottom: 6 }}>
                      <div style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.6, margin: "4px 0 10px" }}>{info.tip}</div>
                      {info.drill.map(([fr, no]) => (
                        <div key={fr} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 56, borderTop: "1px solid var(--border)" }}>
                          <button onClick={() => ttsSpeak(fr, { rate: 0.7 })} aria-label={`Hør ${fr}`} style={{ width: 48, height: 48, borderRadius: 12, background: "var(--bg)", border: "1.5px solid var(--border)", cursor: "pointer", fontSize: 18 }}>🔊</button>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 18 }}>{fr}</div>
                            <div style={{ fontSize: "var(--ex-small-size)", lineHeight: 1.4, color: "var(--text-subtle)" }}>{no}</div>
                          </div>
                          {coachAvailable && (
                            <button onClick={() => setPractice(fr.replace(/\s*\/\s*/g, ", "))} style={{ minHeight: 48, padding: "0 16px", borderRadius: 12, background: "var(--cream)", color: "var(--bg)", border: "none", fontWeight: 600, fontSize: 15, cursor: "pointer", fontFamily: "var(--font-body)" }}>🎙 Øv</button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {words.length > 0 && (
              <div style={card}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Ord som sliter</div>
                {words.map(w => (
                  <button key={w.word} onClick={() => ttsSpeak(w.word, { rate: 0.7 })} style={row}>
                    <span>🔊</span><span style={{ flex: 1 }}>{w.word}</span><span style={{ color: LEVEL_UI[levelOf(w.avg)].color, fontWeight: 700 }}><span role="img" aria-label={LEVEL_UI[levelOf(w.avg)].label}>{LEVEL_UI[levelOf(w.avg)].icon}</span> {w.avg}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {!practice && <AzureUsageMeter style={card} />}
      </div>
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}
