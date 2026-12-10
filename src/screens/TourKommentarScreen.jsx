import { useState, useEffect, useCallback } from "react";
import BottomNav from "../components/BottomNav.jsx";
import { ListeningSpeedControl } from "../components/AudioControls.jsx";
import { GameHeader, GameProgress, GameResult, OptionButton, AudioButton, PrimaryButton } from "../components/GameUI.jsx";
import { useListeningSpeed } from "../hooks/useListeningSpeed.js";
import { useSpeechSynthesis } from "../hooks/useSpeechSynthesis.jsx";
import { logGameSession } from "../utils.jsx";
import { revealOnMount } from "../reveal.js";
import { TOUR_COMMENTARY } from "../tour/commentary.js";
import { LEVELS, LEVEL_LABELS, ROUND_SIZE, OKT_ROUND_SIZE, rateFor, loadTourLog, logTourAnswer, suggestedLevel, buildRound } from "../tour/progress.js";

const SLOW_RATE = 0.6;
const page = { minHeight: "100dvh", background: "var(--bg)", display: "flex", flexDirection: "column" };
const textBtn = { background: "none", border: "none", color: "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-base)", minHeight: 44, padding: "0 12px", cursor: "pointer" };

// "Tour-kommentar": hear a short French commentator line, answer a question in Norwegian.
// `short` = the listening step of Dagens økt: a 4-item round at the suggested level, started at once.
export default function TourKommentarScreen({ onBack, short = false, screen, showWords, onNav }) {
  const [level, setLevel] = useState(() => suggestedLevel(loadTourLog().answers));
  const [phase, setPhase] = useState(short ? "play" : "pick");
  const [rounds, setRounds] = useState(() => (short ? buildRound(TOUR_COMMENTARY, level, OKT_ROUND_SIZE, loadTourLog().answers) : []));
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [peeked, setPeeked] = useState(false); // text shown before answering
  const [score, setScore] = useState(0);
  const [speed, setSpeed, userRate] = useListeningSpeed();
  const { speak, stop, isSpeaking } = useSpeechSynthesis();
  const current = rounds[idx] || null;

  useEffect(() => () => stop(), [stop]);

  const play = useCallback((rate) => {
    if (!current) return;
    stop();
    speak(current.fr, { rate });
  }, [current, speak, stop]);

  // Auto-play once per new item.
  useEffect(() => {
    if (phase !== "play" || !current) return;
    const t = setTimeout(() => play(rateFor(level, userRate)), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the item changes
  }, [phase, idx, rounds]);

  const start = (lvl) => {
    setLevel(lvl);
    setRounds(buildRound(TOUR_COMMENTARY, lvl, ROUND_SIZE, loadTourLog().answers));
    setIdx(0); setSelected(null); setRevealed(false); setPeeked(false); setScore(0);
    setPhase("play");
  };

  const answer = (opt) => {
    if (selected !== null || !current) return;
    const ok = opt === current.correct;
    setSelected(opt);
    if (ok) setScore(s => s + 1);
    logTourAnswer({ id: current.id, level, ok, peek: peeked });
  };

  const toggleReveal = () => {
    if (!revealed && selected === null) setPeeked(true);
    setRevealed(r => !r);
  };

  const next = () => {
    stop();
    if (idx + 1 >= rounds.length) { logGameSession(rounds.length); setPhase("done"); return; }
    setIdx(i => i + 1); setSelected(null); setRevealed(false); setPeeked(false);
  };

  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;

  if (phase === "pick") {
    const suggested = suggestedLevel(loadTourLog().answers);
    return (
      <div style={page}>
        <GameHeader onBack={onBack} title="Tour-kommentar" />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: "24px 20px 120px", gap: 20 }}>
          <div style={{ fontSize: 48 }} aria-hidden="true">🚴</div>
          <div style={{ fontSize: "var(--font-size-md)", color: "var(--text-subtle)", textAlign: "center", lineHeight: 1.6, maxWidth: 340 }}>
            Hør korte setninger som en fransk TV-kommentator sier under Tour de France. Svar på et spørsmål på norsk.
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxWidth: 360 }}>
            {LEVELS.map(l => (
              <button key={l} onClick={() => start(l)} className="press" style={{
                minHeight: 56, padding: "12px 16px", borderRadius: "var(--radius-control)", cursor: "pointer", textAlign: "left",
                background: l === suggested ? "var(--cream)" : "var(--surface)", color: l === suggested ? "var(--on-accent)" : "var(--text)",
                border: l === suggested ? "none" : "1px solid var(--border)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-md)", fontWeight: 600,
              }}>
                Nivå {l}: {LEVEL_LABELS[l]}{l === suggested ? " (anbefalt)" : ""}
              </button>
            ))}
          </div>
          <button onClick={onBack} style={textBtn}>Tilbake</button>
        </div>
        {nav}
      </div>
    );
  }

  if (phase === "done") {
    const pct = rounds.length ? Math.round((score / rounds.length) * 100) : 0;
    return (
      <GameResult
        icon={pct >= 80 ? "🏆" : pct >= 50 ? "🚴" : "🎧"}
        title={pct >= 80 ? "Du henger med feltet!" : pct >= 50 ? "Bra jobbet!" : "Øv mer på lytting!"}
        stats={[
          { label: "Riktige", value: score, tone: "success" },
          { label: "Feil", value: rounds.length - score, tone: "error" },
          { label: "Nivå", value: level, tone: "accent" },
        ]}
        primary={short ? { label: "Tilbake til Hjem", onClick: onBack } : { label: "Spill igjen", onClick: () => start(suggestedLevel(loadTourLog().answers)) }}
        secondary={short ? undefined : { label: "Velg nivå", onClick: () => setPhase("pick") }}
        tertiary={short ? undefined : { label: "Tilbake", onClick: onBack }}
        bottomNav={nav}
      />
    );
  }

  if (!current) return null;
  const answered = selected !== null;
  const ok = selected === current.correct;
  const optionState = (opt) => {
    if (!answered) return "idle";
    if (opt === current.correct) return opt === selected ? "correct" : "reveal";
    if (opt === selected) return "wrong";
    return "disabled";
  };

  return (
    <div style={{ ...page, paddingBottom: 120 }}>
      <GameHeader
        onBack={() => { stop(); onBack(); }}
        backLabel="Avslutt"
        title="Tour-kommentar"
        right={<span style={{ fontSize: "var(--font-size-base)", color: "var(--color-success)", fontWeight: 600 }}>{score}/{rounds.length}</span>}
      />
      <GameProgress total={rounds.length} current={idx} />

      <div style={{ padding: "0 20px 16px" }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 24, padding: 20, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: "var(--font-size-sm)", color: "var(--text-subtle)" }}>Nivå {level}: {LEVEL_LABELS[level]}</div>
          <AudioButton
            playing={isSpeaking}
            onClick={() => (isSpeaking ? stop() : play(rateFor(level, userRate)))}
            onSlow={() => play(SLOW_RATE)}
          />
          <ListeningSpeedControl speed={speed} onChange={setSpeed} large />
        </div>
      </div>

      <div style={{ padding: "0 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 700, color: "var(--text)", lineHeight: 1.4 }}>{current.q}</div>
        {current.options.map(opt => (
          <OptionButton key={opt} state={optionState(opt)} onClick={() => answer(opt)} align="left" style={{ fontSize: "var(--font-size-md)", minHeight: 52 }}>
            {opt}
          </OptionButton>
        ))}

        {answered && (
          <div role="status" style={{ fontSize: "var(--font-size-md)", fontWeight: 600, color: ok ? "var(--color-success)" : "var(--color-error)" }}>
            {ok ? "Riktig!" : `Riktig svar: ${current.correct}`}
          </div>
        )}

        {answered && (
          <div ref={revealOnMount} style={{ display: "flex", paddingTop: 4 }}>
            <PrimaryButton onClick={next} style={{ flex: 1, minHeight: 52 }}>
              {idx + 1 >= rounds.length ? "Se resultat" : "Neste →"}
            </PrimaryButton>
          </div>
        )}
        <button onClick={toggleReveal} aria-expanded={revealed} className="press" style={{
          minHeight: 48, borderRadius: "var(--radius-control)", border: "1px solid var(--border)", background: "var(--surface)",
          color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-md)", cursor: "pointer",
        }}>{revealed ? "Skjul teksten" : "Vis teksten"}</button>

        {revealed && (
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: 16, display: "flex", flexDirection: "column", gap: 8, lineHeight: 1.6 }}>
            <div lang="fr" style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, color: "var(--text)" }}>{current.fr}</div>
            <div style={{ fontSize: "var(--font-size-md)", color: "var(--text-subtle)" }}>Uttale: [{current.p}]</div>
            <div style={{ fontSize: "var(--font-size-md)", color: "var(--text)" }}>{current.no}</div>
          </div>
        )}

      </div>
      {nav}
    </div>
  );
}
