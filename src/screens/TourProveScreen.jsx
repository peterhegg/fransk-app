import { useState, useEffect, useRef, useCallback } from "react";
import BottomNav from "../components/BottomNav.jsx";
import { OptionButton } from "../components/GameUI.jsx";
import { ExerciseFrame, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, PrimaryButton, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT } from "../components/frame/index.js";
import { useSpeechSynthesis } from "../hooks/useSpeechSynthesis.jsx";
import { prefetchSpeech } from "../tts.js";
import { voiceFor } from "../tts-clips.js";
import { logGameSession, updateWordPoints, incrementAnswerCount, logWordAnswer } from "../utils.jsx";
import { revealOnMount } from "../reveal.js";
import { getActiveLang } from "../languages/index.js";
import { loadTourLog } from "../tour/progress.js";
import { loadGenerated, generateCommentary, needsGeneration } from "../tour/generate.js";
import { TOUR_TEST_SETS } from "../tour/testSets.js";
import { loadTourTests, saveTourTest, buildTest, lastTest, daysUntilTest, testSentence, TEST_RATE, TEST_SIZE, TEST_INTERVAL_DAYS } from "../tour/tourTest.js";
import { markHeard } from "../tour/heard.js";

// Same small credit as a right answer in Tour-kommentar: recognising a line is passive knowledge.
const POINTS_PER_CORRECT = 0.25;
const EXIT_TEST = { title: "Vil du avslutte prøven?", body: "Prøven blir ikke lagret." };
const voiceOf = (item) => voiceFor(item.fr, item.voice);

// "Tour-prøven": ten clips never heard before, at TV pace, each played once. The result
// feeds the readiness number on Hjem. Nothing is stored until the last clip is answered.
export default function TourProveScreen({ onBack, words = [], setWords, isOnline = true, screen, showWords, onNav }) {
  const [tests, setTests] = useState(loadTourTests);
  const [phase, setPhase] = useState("intro");
  const [test, setTest] = useState(null);       // { set, items }
  const [idx, setIdx] = useState(0);
  const [played, setPlayed] = useState(false);  // this clip has been started
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState([]);   // [{ id, ok }]
  const { speak, stop, isSpeaking } = useSpeechSynthesis();
  const genRef = useRef(null);
  const current = test?.items[idx] || null;

  useEffect(() => () => { stop(); genRef.current?.abort(); }, [stop]);

  // Make level 3 lines from the word bank in the background, so the test can use a few of
  // them. Failures are ignored: the reserved set always fills the test.
  useEffect(() => {
    if (!getActiveLang().tourCommentary.generate || !isOnline || !words.length || !needsGeneration(3, loadTourLog().answers)) return;
    const ctrl = new AbortController();
    genRef.current = ctrl;
    generateCommentary(3, words, { signal: ctrl.signal }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on open
  }, []);

  // Fetch this clip and the next two ahead of time, so a tap starts them at once.
  useEffect(() => {
    if (phase === "play" && test) prefetchSpeech(test.items.slice(idx, idx + 3).map(i => ({ text: i.fr, voice: voiceOf(i) })));
  }, [phase, idx, test]);

  const start = () => {
    const heardIds = new Set(loadTourLog().answers.map(a => a.id));
    setTest(buildTest(TOUR_TEST_SETS, tests, { generated: loadGenerated(), heardIds, words }));
    setIdx(0); setPlayed(false); setSelected(null); setResults([]);
    setPhase("play");
  };

  const say = useCallback((item) => { stop(); speak(item.fr, { rate: TEST_RATE, neural: voiceOf(item) }); }, [speak, stop]);

  const hear = () => {
    if (played || !current) return;
    setPlayed(true);
    say(current);
  };

  // Right answer: the word-bank words in the line get a small credit, logged like other exercises.
  const creditWords = (ids) => {
    if (!ids?.length) return;
    markHeard(ids);
    if (!setWords) return;
    const gc = incrementAnswerCount();
    const credit = (w) => { const { _srOverride: _, ...u } = updateWordPoints(w, "correct", gc, POINTS_PER_CORRECT); return u; };
    for (const w of words) if (ids.includes(w.id ?? w.fr)) logWordAnswer(w.fr, w.no, w.phonetic, w.points || 0, credit(w).points, "correct");
    setWords(prev => prev.map(w => (ids.includes(w.id ?? w.fr) ? credit(w) : w)));
  };

  const answer = (opt) => {
    if (selected !== null || !current || !played) return;
    const ok = opt === current.correct;
    setSelected(opt);
    setResults(r => [...r, { id: current.id, ok }]);
    if (ok) creditWords(current.bankWords);
  };

  const next = () => {
    stop();
    if (idx + 1 >= test.items.length) {
      setTests(saveTourTest({ set: test.set, items: results }));
      logGameSession(test.items.length);
      setPhase("done");
      return;
    }
    setIdx(i => i + 1); setPlayed(false); setSelected(null);
  };

  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: "Tour-prøven", bottomNav: nav };
  const subtle = { fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", textAlign: "center", lineHeight: "var(--ex-line)", maxWidth: 340 };

  if (phase === "intro") {
    const last = lastTest(tests);
    const wait = daysUntilTest(tests);
    return (
      <ExerciseFrame {...shell} onBack={onBack} confirmExit={false}>
        <div aria-hidden="true" style={{ fontSize: 48 }}>📺</div>
        <div style={subtle}>
          {TEST_SIZE} nye klipp i TV-tempo. Du hører hvert klipp én gang. Les spørsmålet først. Svar på norsk.
        </div>
        {last && <div style={{ ...subtle, color: "var(--text)", fontWeight: 600 }}>Sist: {testSentence(last)}</div>}
        {wait > 0 && <div style={subtle}>Neste prøve teller mest om {wait} {wait === 1 ? "dag" : "dager"}. Du kan ta den nå også.</div>}
        <PrimaryButton onClick={start}>{wait > 0 ? "Ta prøven nå" : "Start prøven"}</PrimaryButton>
      </ExerciseFrame>
    );
  }

  if (phase === "done") {
    const done = lastTest(tests);
    const score = done?.score ?? 0;
    const total = done?.total ?? TEST_SIZE;
    return (
      <ExerciseFrame {...shell} onBack={onBack} confirmExit={false} progress={{ done: total, total }}>
        <ResultScreen
          icon={score >= 7 ? "🏆" : score >= 4 ? "🚴" : "🎧"}
          title={`${score} av ${total}`}
          subtitle={`${testSentence(done)} Ny prøve om ${TEST_INTERVAL_DAYS} dager.`}
          stats={[
            { label: RESULT_TEXT.correct, value: score, tone: "success" },
            { label: RESULT_TEXT.wrong, value: total - score, tone: "error" },
          ]}
          primary={{ label: "Tilbake", onClick: onBack }}
        />
      </ExerciseFrame>
    );
  }

  if (!current) return null;
  const answered = selected !== null;
  const answeredCount = idx + (answered ? 1 : 0);
  const ok = selected === current.correct;
  const total = test.items.length;
  const optionState = (opt) => {
    if (!answered) return played ? "idle" : "disabled";
    if (opt === current.correct) return opt === selected ? "correct" : "reveal";
    if (opt === selected) return "wrong";
    return "disabled";
  };

  return (
    <ExerciseFrame
      {...shell}
      onBack={() => { stop(); onBack(); }}
      exitText={EXIT_TEST}
      right={<span aria-label={`Klipp ${idx + 1} av ${total}`} style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 700 }}>{idx + 1}/{total}</span>}
      progress={{ done: answeredCount, total }}
      answered={answeredCount}
      primary={answered ? { label: idx + 1 >= total ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next, enter: true } : null}
    >
      <div style={{ width: "100%", fontSize: "var(--font-size-lg)", fontWeight: 700, color: "var(--text)", lineHeight: 1.4 }}>{current.q}</div>

      <button onClick={hear} disabled={played} className="press" aria-live="polite" style={{
        width: "100%", minHeight: 64, borderRadius: "var(--radius-control)", cursor: played ? "default" : "pointer",
        background: played ? "var(--surface)" : "var(--cream)", color: played ? "var(--text-subtle)" : "var(--on-accent)",
        border: played ? "1px solid var(--border)" : "none", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", fontWeight: 700,
      }}>
        {!played ? "▶ Hør klippet (én gang)" : isSpeaking && !answered ? "Klippet spilles …" : "Klippet er spilt"}
      </button>

      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
        {current.options.map(opt => (
          <OptionButton key={opt} state={optionState(opt)} onClick={() => answer(opt)} align="left" style={{ fontSize: "var(--ex-body-size)", minHeight: "var(--ex-touch)" }}>
            {opt}
          </OptionButton>
        ))}
      </div>

      {answered && (
        <div ref={revealOnMount} style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
          <FeedbackBox kind={ok ? "correct" : "wrong"} effectKey={idx}>
            {!ok && <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>{current.correct}</AnswerLine>}
          </FeedbackBox>
          <div style={{ width: "100%", boxSizing: "border-box", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: 16, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, lineHeight: 1.5 }}>
            <SpeakableWord text={current.fr} speak={() => say(current)} style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, textAlign: "left" }} />
            <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)" }}>{current.no}</div>
          </div>
        </div>
      )}
    </ExerciseFrame>
  );
}
