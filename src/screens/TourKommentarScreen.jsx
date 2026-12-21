import { useState, useEffect, useRef, useCallback } from "react";
import BottomNav from "../components/BottomNav.jsx";
import { ListeningSpeedControl } from "../components/AudioControls.jsx";
import { OptionButton, AudioButton } from "../components/GameUI.jsx";
import { ExerciseFrame, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT } from "../components/frame/index.js";
import { useListeningSpeed } from "../hooks/useListeningSpeed.js";
import { useSpeechSynthesis } from "../hooks/useSpeechSynthesis.jsx";
import { prefetchSpeech } from "../tts.js";
import { logGameSession, updateWordPoints, incrementAnswerCount, logWordAnswer } from "../utils.jsx";
import { revealOnMount } from "../reveal.js";
import { getActiveLang } from "../languages/index.js";
import { LEVELS, LEVEL_LABELS, ROUND_SIZE, OKT_ROUND_SIZE, rateFor, loadTourLog, logTourAnswer, suggestedLevel, buildRound } from "../tour/progress.js";
import { loadGenerated, generateCommentary, needsGeneration } from "../tour/generate.js";
import { markHeard } from "../tour/heard.js";

// Hand-written lines plus cached AI lines built from the word bank.
const pool = () => [...getActiveLang().tourCommentary.lines, ...loadGenerated()];
// A right answer is passive recognition, so bank words get the same small credit as Flervalg.
const POINTS_PER_CORRECT = 0.25;

const SLOW_RATE = 0.6;
// "Tour-kommentar": hear a short French commentator line, answer a question in Norwegian.
// `short` = the listening step of Dagens økt: a 10-item round at the suggested level, started at once.
export default function TourKommentarScreen({ onBack, short = false, words = [], setWords, isOnline = true, screen, showWords, onNav }) {
  const [level, setLevel] = useState(() => suggestedLevel(loadTourLog().answers));
  const [phase, setPhase] = useState(short ? "play" : "pick");
  const [rounds, setRounds] = useState(() => (short ? buildRound(pool(), level, OKT_ROUND_SIZE, loadTourLog().answers, words) : []));
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [peeked, setPeeked] = useState(false); // text shown before answering
  const [score, setScore] = useState(0);
  const [speed, setSpeed, userRate] = useListeningSpeed();
  const { speak, stop, isSpeaking } = useSpeechSynthesis();
  const current = rounds[idx] || null;

  const [generating, setGenerating] = useState(false);
  const genRef = useRef(null);

  useEffect(() => () => { stop(); genRef.current?.abort(); }, [stop]);

  // Make new lines from the word bank in the background for the next round. Failures are
  // ignored: the hand-written lines always work offline.
  const prefetch = useCallback((lvl) => {
    if (!getActiveLang().tourCommentary.generate || !isOnline || !words.length || genRef.current || !needsGeneration(lvl, loadTourLog().answers)) return;
    const ctrl = new AbortController();
    genRef.current = ctrl;
    setGenerating(true);
    generateCommentary(lvl, words, { signal: ctrl.signal })
      .catch(() => {})
      .finally(() => { if (genRef.current === ctrl) { genRef.current = null; setGenerating(false); } });
  }, [isOnline, words]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- once on open, for the suggested level
  useEffect(() => { prefetch(level); }, []);

  const play = useCallback((rate) => {
    if (!current) return;
    stop();
    // Neural voice clip when there is one (Worker + device cache); the device voice otherwise.
    speak(current.fr, { rate, neural: true });
  }, [current, speak, stop]);

  // Fetch the clips for this line and the next two ahead of time, so they start at once.
  useEffect(() => {
    if (phase === "play") prefetchSpeech(rounds.slice(idx, idx + 3).map(r => r.fr));
  }, [phase, idx, rounds]);

  // Auto-play once per new item.
  useEffect(() => {
    if (phase !== "play" || !current) return;
    const t = setTimeout(() => play(rateFor(level, userRate)), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the item changes
  }, [phase, idx, rounds]);

  const start = (lvl) => {
    setLevel(lvl);
    setRounds(buildRound(pool(), lvl, ROUND_SIZE, loadTourLog().answers, words));
    prefetch(lvl);
    setIdx(0); setSelected(null); setRevealed(false); setPeeked(false); setScore(0);
    setPhase("play");
  };

  const answer = (opt) => {
    if (selected !== null || !current) return;
    const ok = opt === current.correct;
    setSelected(opt);
    if (ok) setScore(s => s + 1);
    logTourAnswer({ id: current.id, level, ok, peek: peeked, n: current.options.length });
    if (ok && !peeked) creditWords(current.bankWords);
  };

  // Right answer without peeking: the word-bank words in the line get a small mastery credit,
  // logged like other exercises. Wrong answers do not cost points: missing the question says
  // little about one particular word.
  const creditWords = (ids) => {
    markHeard(ids); // feeds «ord på øret» in the readiness number
    if (!setWords || !ids?.length) return;
    const gc = incrementAnswerCount();
    const credit = (w) => { const { _srOverride: _, ...u } = updateWordPoints(w, "correct", gc, POINTS_PER_CORRECT); return u; };
    // Log outside the state updater (updaters must stay pure; StrictMode runs them twice).
    for (const w of words) if (ids.includes(w.id ?? w.fr)) logWordAnswer(w.fr, w.no, w.phonetic, w.points || 0, credit(w).points, "correct");
    setWords(prev => prev.map(w => (ids.includes(w.id ?? w.fr) ? credit(w) : w)));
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
  const shell = { title: "Tour-kommentar", bottomNav: nav };

  if (phase === "pick") {
    const suggested = suggestedLevel(loadTourLog().answers);
    return (
      <ExerciseFrame {...shell} onBack={onBack}>
        <div aria-hidden="true" style={{ fontSize: 48 }}>🚴</div>
        <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", textAlign: "center", lineHeight: "var(--ex-line)", maxWidth: 340 }}>
          Hør korte setninger fra en TV-kommentator under Tour de France. Svar på et spørsmål på norsk.
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
          {LEVELS.map(l => (
            <button key={l} onClick={() => start(l)} className="press" style={{
              minHeight: 56, padding: "12px 16px", borderRadius: "var(--radius-control)", cursor: "pointer", textAlign: "left",
              background: l === suggested ? "var(--cream)" : "var(--surface)", color: l === suggested ? "var(--on-accent)" : "var(--text)",
              border: l === suggested ? "none" : "1px solid var(--border)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", fontWeight: 600,
            }}>
              Nivå {l}: {LEVEL_LABELS[l]}{l === suggested ? " (anbefalt)" : ""}
            </button>
          ))}
        </div>
        {generating && <div role="status" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center" }}>Lager nye setninger med ord fra ordbanken din …</div>}
      </ExerciseFrame>
    );
  }

  if (phase === "done") {
    const pct = rounds.length ? Math.round((score / rounds.length) * 100) : 0;
    return (
      <ExerciseFrame {...shell} onBack={onBack} confirmExit={false} progress={{ done: rounds.length, total: rounds.length }}>
        <ResultScreen
          icon={pct >= 80 ? "🏆" : pct >= 50 ? "🚴" : "🎧"}
          title={pct >= 80 ? "Du henger med feltet!" : pct >= 50 ? "Bra jobbet!" : "Øv mer på lytting!"}
          stats={[
            { label: RESULT_TEXT.correct, value: score, tone: "success" },
            { label: RESULT_TEXT.wrong, value: rounds.length - score, tone: "error" },
            { label: "Nivå", value: level, tone: "accent" },
          ]}
          primary={short ? { label: "Tilbake til Hjem", onClick: onBack } : { label: BUTTON_TEXT.playAgain, onClick: () => start(suggestedLevel(loadTourLog().answers)) }}
          secondary={short ? undefined : { label: "Velg nivå", onClick: () => setPhase("pick") }}
        />
      </ExerciseFrame>
    );
  }

  if (!current) return null;
  const answered = selected !== null;
  const answeredCount = idx + (answered ? 1 : 0);
  const ok = selected === current.correct;
  const optionState = (opt) => {
    if (!answered) return "idle";
    if (opt === current.correct) return opt === selected ? "correct" : "reveal";
    if (opt === selected) return "wrong";
    return "disabled";
  };

  return (
    <ExerciseFrame
      {...shell}
      onBack={() => { stop(); onBack(); }}
      right={<span aria-label={`${score} riktige av ${rounds.length}`} style={{ fontSize: "var(--ex-small-size)", color: "var(--fb-correct)", fontWeight: 700 }}>{score}/{rounds.length}</span>}
      progress={{ done: answeredCount, total: rounds.length }}
      answered={answeredCount}
      primary={answered ? { label: idx + 1 >= rounds.length ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next, enter: true } : null}
    >
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Nivå {level}: {LEVEL_LABELS[level]}</div>
      <AudioButton
        playing={isSpeaking}
        onClick={() => (isSpeaking ? stop() : play(rateFor(level, userRate)))}
        onSlow={() => play(SLOW_RATE)}
      />
      <ListeningSpeedControl speed={speed} onChange={setSpeed} large />

      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 700, color: "var(--text)", lineHeight: 1.4 }}>{current.q}</div>
        {current.options.map(opt => (
          <OptionButton key={opt} state={optionState(opt)} onClick={() => answer(opt)} align="left" style={{ fontSize: "var(--ex-body-size)", minHeight: "var(--ex-touch)" }}>
            {opt}
          </OptionButton>
        ))}
      </div>

      {answered && (
        <div ref={revealOnMount} style={{ width: "100%" }}>
          <FeedbackBox kind={ok ? "correct" : "wrong"} effectKey={idx}>
            {!ok && <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>{current.correct}</AnswerLine>}
          </FeedbackBox>
        </div>
      )}
      <button onClick={toggleReveal} aria-expanded={revealed} className="press" style={{
        width: "100%", flexShrink: 0, minHeight: 48, borderRadius: "var(--radius-control)", border: "1px solid var(--border)", background: "var(--surface)",
        color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", cursor: "pointer",
      }}>{revealed ? "Skjul teksten" : "Vis teksten"}</button>

      {revealed && (
        <div style={{ width: "100%", boxSizing: "border-box", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: 16, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, lineHeight: 1.6 }}>
          <SpeakableWord text={current.fr} speak={() => play(rateFor(level, userRate))} style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, textAlign: "left" }} />
          <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)" }}>Uttale: [{current.p}]</div>
          <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)" }}>{current.no}</div>
          {current.bankWords?.length > 0 && (
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              Ord fra ordbanken din:
              {words.filter(w => current.bankWords.includes(w.id ?? w.fr)).map(w => (
                <SpeakableWord key={w.id ?? w.fr} text={w.fr} speak={(text) => { stop(); speak(text, { rate: rateFor(level, userRate) }); }} />
              ))}
            </div>
          )}
        </div>
      )}
    </ExerciseFrame>
  );
}
