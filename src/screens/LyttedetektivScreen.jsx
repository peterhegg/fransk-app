import { proxyFetch, apiErrorText } from "../api.js";
import { useState, useEffect, useRef, useCallback } from "react";
import { shuffle, getQuizOptions, logGameSession, loadUserProfile } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import BottomNav from "../components/BottomNav.jsx";
import { ListeningSpeedControl } from "../components/AudioControls.jsx";
import { useListeningSpeed } from "../hooks/useListeningSpeed.js";
import { OptionButton, AudioButton } from "../components/GameUI.jsx";
import { ExerciseFrame, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, useExitConfirm, instruction, FEEDBACK_TEXT, BUTTON_TEXT, EXIT_TEXT, GAME_EXIT_TEXT, GAME_TEXT, RESULT_TEXT } from "../components/frame/index.js";
import { revealOnMount } from "../reveal.js";

const ROUNDS = 8;
const NETWORK_MSG = "Nettverksfeil. Prøv igjen eller velg ord-modus.";
// Nothing is logged before the round ends, so leaving loses it.
const EXIT_ROUND = { title: EXIT_TEXT.title, body: GAME_EXIT_TEXT.body };

function levelInstructions(level) {
  const l = level || "A1/A2";
  if (l === "A1") return "Maks 6 ord per setning. Kun presens, enkle pronomen.";
  if (l === "A1/A2") return "Maks 8 ord per setning. Presens, enkel negasjon, vanlige pronomen.";
  if (l === "A2") return "Maks 9 ord. Presens og passé composé, negasjon, spørsmål.";
  return "8-12 ord. Bruk passé composé, imparfait og enkle konjunksjoner.";
}

async function fetchListeningSentences(words, grammarWords, signal) {
  const lang = getActiveLang();
  const allWords = [...words, ...grammarWords];
  if (!allWords.length) return null;
  const sample = shuffle([...allWords]).slice(0, 40);
  const wordList = sample.map(w => `${w.fr} = ${w.no}`).join(", ");
  const profile = loadUserProfile();
  const lvl = profile.level || "A1/A2";
  const count = 8;
  const example = lang.promptExamples.listening;
  const prompt = `Du lager norske lytteøvelser for en ${lvl}-elev i ${lang.nameNo}. ORDBANK: ${wordList}

Lag ${count} korte ${lang.nameNo} setninger (${levelInstructions(lvl)}).

For HVER setning: lag 3 norske feilalternativer som er MINIMALE VARIASJONER av den riktige oversettelsen.

STRENG REGEL: Hvert feilalternativ MÅ dele minst 70 % av ordene med den riktige oversettelsen. Endre KUN 1 ord av gangen: subjektet, verbet, objektet eller en preposisjon.

GODT EKSEMPEL:
fr: "${example.fr}"
no: "${example.no}"
wrong: ${JSON.stringify(example.wrong).replaceAll('","', '", "')}

DÅRLIG EKSEMPEL (aldri gjør dette):
fr: "${example.fr}"
no: "${example.no}"
wrong: ["De hørte musikk ute.", "Han løp raskt hjem.", "Vi spiste middag i går."]

Svar KUN med JSON-array, ingen markdown:
[{"fr":"...","no":"...","wrong":["...","...","..."]}]`;

  const res = await proxyFetch({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1200,
      system: `You are a ${lang.promptName} language teacher. Respond only with a valid JSON array, no markdown.`,
      messages: [{ role: "user", content: prompt }],
    });
  const data = await res.json();
  if (res.ok === false) throw Object.assign(new Error(`HTTP ${res.status}`), { userText: apiErrorText(data, res.status) });
  const text = data.content?.find(b => b.type === "text")?.text || "";
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return null;
  const parsed = JSON.parse(match[0]);
  return Array.isArray(parsed) ? parsed.filter(s => s.no && s.fr && Array.isArray(s.wrong) && s.wrong.length >= 2) : null;
}

function buildWordRound(word, allWords) {
  const opts = getQuizOptions(word, allWords, false);
  const correct = word.no.split(/\s*\/\s*/)[0].trim();
  return { fr: word.fr, correct, options: opts };
}

function buildSentenceRound(sentence) {
  const correct = sentence.no;
  const distractors = shuffle([...sentence.wrong]).slice(0, 3);
  return { fr: sentence.fr, correct, options: shuffle([correct, ...distractors]) };
}

export default function LyttedetektivScreen({ words, grammarWords, onBack, speak, speaking, isOnline, screen, showWords, onNav }) {
  const [phase, setPhase] = useState("mode");
  const [gameMode, setGameMode] = useState(null);
  const [rounds, setRounds] = useState([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [loadError, setLoadError] = useState("");
  const lockedRef = useRef(false);
  const hasSpokenRef = useRef(false);
  const abortRef = useRef(null);
  const [speed, setSpeed, rate] = useListeningSpeed();

  useEffect(() => () => abortRef.current?.abort(), []);

  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const current = rounds[idx] || null;
  const answered = phase === "play" ? idx + (selected !== null ? 1 : 0) : 0;
  const [requestBack, exitDialog] = useExitConfirm(onBack, answered, true, EXIT_ROUND);

  const playAudio = useCallback(() => {
    if (current) speak(current.fr, rate);
  }, [current, speak, rate]);

  // Declared first: the flag must be cleared before the auto-play effect reads it.
  useEffect(() => {
    hasSpokenRef.current = false;
  }, [idx]);

  useEffect(() => {
    if (phase === "play" && current && !hasSpokenRef.current) {
      hasSpokenRef.current = true;
      setTimeout(() => playAudio(), 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-play once per new round; hasSpokenRef gates repeats
  }, [phase, idx]);

  const startOrd = () => {
    const pool = shuffle([...words, ...(grammarWords || [])]);
    const chosen = pool.slice(0, ROUNDS);
    if (!chosen.length) return;
    const allWords = [...words, ...(grammarWords || [])];
    setRounds(chosen.map(w => buildWordRound(w, allWords)));
    setGameMode("ord");
    setPhase("play");
  };

  const startSetning = async () => {
    if (!isOnline) { setLoadError(NETWORK_MSG); return; }
    setGameMode("setning");
    setPhase("loading");
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const sentences = await fetchListeningSentences(words, grammarWords || [], controller.signal);
      if (!sentences || sentences.length < 4) { setLoadError(NETWORK_MSG); setPhase("mode"); return; }
      const chosen = shuffle(sentences).slice(0, ROUNDS);
      setRounds(chosen.map(s => buildSentenceRound(s)));
      setPhase("play");
    } catch (err) {
      // proxyFetch's timeout also rejects with AbortError; only leaving aborts ours.
      if (controller.signal.aborted) return;
      setLoadError(err.userText || NETWORK_MSG);
      setPhase("mode");
    }
  };

  const handleAnswer = (opt) => {
    if (lockedRef.current || selected !== null) return;
    lockedRef.current = true;
    setSelected(opt);
    if (opt === current.correct) setScore(s => s + 1);
    else setWrong(w => w + 1);
  };

  const handleNext = () => {
    if (idx + 1 >= rounds.length) {
      logGameSession(rounds.length);
      setPhase("done");
    } else {
      setIdx(i => i + 1);
      setSelected(null);
      lockedRef.current = false;
    }
  };

  const restart = (mode) => {
    setRounds([]);
    setIdx(0);
    setSelected(null);
    setScore(0);
    setWrong(0);
    setLoadError("");
    lockedRef.current = false;
    hasSpokenRef.current = false;
    if (mode === "ord") { setPhase("mode"); startOrd(); }
    else { setPhase("mode"); }
  };

  const frame = (props, children) => (
    <>
      <ExerciseFrame title="Lyttedetektiv" onBack={requestBack} confirmExit={false} bottomNav={nav} {...props}>
        {children}
      </ExerciseFrame>
      {exitDialog}
    </>
  );

  // ── Mode ──────────────────────────────────────────────────────────────────
  if (phase === "mode") return frame({ instruction: instruction("listenChoose") }, <>
    <div aria-hidden="true" style={{ fontSize: 56 }}>🔊</div>
    {loadError && (
      <div role="alert" style={{ fontSize: "var(--ex-small-size)", color: "var(--color-error)", textAlign: "center" }}>
        {loadError}
      </div>
    )}
    <div style={{ display: "flex", gap: 12, width: "100%", maxWidth: 320 }}>
      <button onClick={startOrd} className="press" style={{ flex: 1, padding: "20px 12px", background: "rgba(251,191,36,0.12)", border: "2px solid var(--text-muted)", borderRadius: 18, cursor: "pointer", textAlign: "center" }}>
        <div aria-hidden="true" style={{ fontSize: 28, marginBottom: 8 }}>🎵</div>
        <div style={{ fontSize: "var(--ex-body-size)", fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-body)" }}>Ord</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 4, fontFamily: "var(--font-body)", lineHeight: 1.4 }}>Hør et ord,<br />velg norsk</div>
      </button>
      <button onClick={startSetning} disabled={!isOnline} className="press" style={{ flex: 1, padding: "20px 12px", background: isOnline ? "var(--color-info-bg)" : "var(--surface)", border: `2px solid ${isOnline ? "var(--color-info)" : "var(--border)"}`, borderRadius: 18, cursor: isOnline ? "pointer" : "not-allowed", textAlign: "center", opacity: isOnline ? 1 : 0.5 }}>
        <div aria-hidden="true" style={{ fontSize: 28, marginBottom: 8 }}>🎙️</div>
        <div style={{ fontSize: "var(--ex-body-size)", fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-body)" }}>Setning</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 4, fontFamily: "var(--font-body)", lineHeight: 1.4 }}>Hør AI-setning,<br />velg norsk</div>
      </button>
    </div>
  </>);

  // ── Loading ───────────────────────────────────────────────────────────────
  if (phase === "loading") return frame({}, <div role="status" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
    <div aria-hidden="true" style={{ width: 34, height: 34, border: "3px solid var(--border)", borderTopColor: "var(--cream)", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
    <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Lager setninger…</div>
  </div>);

  // ── Done ──────────────────────────────────────────────────────────────────
  if (phase === "done") {
    const pct = Math.round((score / rounds.length) * 100);
    const icon = pct >= 80 ? "🏅" : pct >= 50 ? "👍" : "🎧";
    const title = pct >= 80 ? "Utmerket lytting!" : pct >= 50 ? "Bra jobbet!" : "Øv mer på lytting!";
    return frame({ progress: { done: rounds.length, total: rounds.length } }, (
      <ResultScreen
        icon={icon}
        title={title}
        stats={[
          { label: RESULT_TEXT.correct, value: score, tone: "success" },
          { label: RESULT_TEXT.wrong, value: wrong, tone: "error" },
          { label: GAME_TEXT.percent, value: `${pct}%`, tone: "accent" },
        ]}
        primary={{ label: BUTTON_TEXT.playAgain, onClick: () => restart(gameMode) }}
        secondary={{ label: "Bytt modus", onClick: () => { setPhase("mode"); setLoadError(""); setIdx(0); setScore(0); setWrong(0); setSelected(null); lockedRef.current = false; } }}
      />
    ));
  }

  // ── Play ──────────────────────────────────────────────────────────────────
  const showFeedback = selected !== null;
  const isCorrect = selected === current?.correct;
  const isSentenceMode = gameMode === "setning";

  const optionState = (opt) => {
    if (!showFeedback) return "idle";
    if (opt === current.correct) return "reveal";
    if (opt === selected) return "wrong";
    return "disabled";
  };

  return frame({
    title: gameMode === "ord" ? "Ord" : "Setning",
    icon: gameMode === "ord" ? "♪" : "🎙",
    right: <span aria-label={`${score} riktige av ${rounds.length}`} style={{ fontSize: "var(--ex-small-size)", color: "var(--fb-correct)", fontWeight: 700 }}>{score}/{rounds.length}</span>,
    progress: { done: answered, total: rounds.length },
    instruction: instruction("listenChoose"),
    primary: showFeedback ? { label: idx + 1 >= rounds.length ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: handleNext, enter: true } : null,
  }, <>
    <AudioButton
      playing={speaking}
      onClick={playAudio}
      onSlow={() => current && speak(current.fr, 0.45)}
    />
    <ListeningSpeedControl speed={speed} onChange={setSpeed} large />

    <div style={{
      width: "100%",
      display: isSentenceMode ? "flex" : "grid",
      flexDirection: "column",
      gridTemplateColumns: isSentenceMode ? undefined : "1fr 1fr",
      gap: 10,
    }}>
      {current?.options.map(opt => (
        <OptionButton
          key={opt}
          state={optionState(opt)}
          onClick={() => !showFeedback && handleAnswer(opt)}
          align={isSentenceMode ? "left" : "center"}
          style={{ fontSize: "var(--ex-body-size)", minHeight: "var(--ex-touch)", overflowWrap: "anywhere" }}
        >
          {opt}
        </OptionButton>
      ))}
    </div>

    {showFeedback && (
      <div ref={revealOnMount} style={{ width: "100%" }}>
        <FeedbackBox kind={isCorrect ? "correct" : "wrong"} effectKey={idx}>
          <SpeakableWord text={current.fr} speak={(text) => speak(text, rate)} />
          {!isCorrect && <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>{current.correct}</AnswerLine>}
        </FeedbackBox>
      </div>
    )}
  </>);
}
