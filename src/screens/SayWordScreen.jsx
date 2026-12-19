import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { selectExerciseWords, logSpeakingAnswer } from "../utils.jsx";
import BottomNav from "../components/BottomNav.jsx";
import { useVoiceRecognition, micErrorText } from "../hooks/useVoiceRecognition.jsx";
import { recordingSupported } from "../pronunciation/support.js";
import PronunciationFallback from "../components/PronunciationFallback.jsx";
import { revealOnMount } from "../reveal.js";
import { getActiveLang } from "../languages/index.js";
import { ExerciseFrame, PromptCard, PromptText, Phonetic, FeedbackBox, ResultScreen, EmptyState, GhostButton, SpeakableWord, useBackHandler, instruction, BUTTON_TEXT } from "../components/frame/index.js";

// Recording + scoring code only loads when this screen actually shows the coach.
const PronunciationCoach = lazy(() => import("../components/PronunciationCoach.jsx"));
const WeakSoundsPanel = lazy(() => import("../components/WeakSoundsPanel.jsx"));

// The extra "des " keeps French matching as before; fr.articlePattern does not list it.
const ARTICLES = new RegExp(`${getActiveLang().articlePattern.source}|^des `, "i");

function normalize(s) {
  return s
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[''`\-.,!?()[\]]/g, " ")
    .replace(ARTICLES, "")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesTarget(recognized, target) {
  if (!recognized || !target) return false;
  const e = normalize(target);
  if (!e) return false;
  const maxDist = e.length <= 3 ? 1 : e.length <= 6 ? 2 : 3;
  return recognized.split("|").some((alt) => {
    const r = normalize(alt);
    if (r === e) return true;
    if (r.includes(e) || e.includes(r)) return true;
    if (r.split(" ").some(w => levenshtein(w, e) <= maxDist)) return true;
    return levenshtein(r, e) <= maxDist;
  });
}

function isGoodMatch(recognized, card) {
  if (!recognized) return false;
  // Check against the written target word
  if (matchesTarget(recognized, card.fr)) return true;
  // Also check against phonetic — e.g. user says "o" for "l'eau" (phonetic: "lo")
  if (card.phonetic && matchesTarget(recognized, card.phonetic)) return true;
  return false;
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return dp[m][n];
}

export default function SayWordScreen({ words, onBack, speak, speaking, screen, showWords, onNav }) {
  const [queue] = useState(() => {
    if (!words.length) return [];
    return selectExerciseWords(words);
  });
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState(null); // null | "correct" | "incorrect"
  const [heard, setHeard] = useState("");
  const hasSpoken = useRef(false);
  const { status, error: micError, startListening } = useVoiceRecognition();
  // null = Azure pronunciation scoring; a reason string = old Web Speech flow ("ikke uttalescore").
  const [coachDown, setCoachDown] = useState(() => (recordingSupported() ? null : "unsupported"));
  const [showWeak, setShowWeak] = useState(false);
  const [attempted, setAttempted] = useState(false); // current card has a scored try (progress + exit question)
  useBackHandler(() => { setShowWeak(false); return true; }, showWeak);

  const card = queue[idx] || null;

  useEffect(() => {
    if (card && !hasSpoken.current) {
      hasSpoken.current = true;
      setTimeout(() => speak(card.fr, 0.8), 400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when the card changes
  }, [idx]);

  const handleListen = () => {
    setResult(null);
    setHeard("");
    const bare = card.fr.replace(ARTICLES, "").trim();
    const isShort = bare.length <= 4;
    startListening((transcript, meta) => {
      // Mic/engine failure or silence is not a wrong answer — don't score it.
      if (meta?.error) return;
      setHeard(transcript.split("|")[0]);
      setAttempted(true);
      logSpeakingAnswer();
      if (isGoodMatch(transcript, card)) {
        setResult("correct");
      } else {
        setResult("incorrect");
      }
    }, {
      // Grammar hint biases engine toward spelling, not sound — hurts for short words
      hintWord: isShort ? null : card.fr,
      // Non-continuous auto-finalizes after speech ends — critical for short/single-syllable words
      continuous: !isShort,
      timeoutMs: isShort ? 5000 : 7000,
      shouldStopEarly: (t) => isGoodMatch(t, card),
    });
  };

  const next = () => {
    hasSpoken.current = false;
    setResult(null);
    setHeard("");
    setAttempted(false);
    if (idx + 1 >= queue.length) { setDone(true); return; }
    setIdx(i => i + 1);
  };

  if (showWeak) return (
    <Suspense fallback={null}>
      <WeakSoundsPanel onClose={() => setShowWeak(false)} screen={screen} showWords={showWords} onNav={onNav} />
    </Suspense>
  );

  const nav = showWords ? <BottomNav screen={screen} showWords={showWords} onNav={onNav} /> : null;
  const frame = { title: "Si ordet", icon: <MicIcon />, onBack, bottomNav: nav };

  if (!words.length || !card) return (
    <ExerciseFrame {...frame}>
      <EmptyState icon="🎙" message="Ingen ord i ordbanken ennå. Gjør «Dagens fem gloser» for å lære dine første ord." />
    </ExerciseFrame>
  );

  if (done) return (
    <ExerciseFrame {...frame} confirmExit={false}>
      <ResultScreen icon="🗣️" subtitle={`Du har øvd på ${queue.length} ord.`}
        primary={{ label: BUTTON_TEXT.finish, onClick: onBack }}
        secondary={{ label: "📊 Se svake lyder", onClick: () => setShowWeak(true) }} />
    </ExerciseFrame>
  );

  const isListening = status === "listening";
  const isLast = idx >= queue.length - 1;
  // The coach brings its own buttons; the fixed row is only for the Web Speech fallback.
  const primary = !coachDown ? undefined
    : result === "correct" ? { label: isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next }
    : {
      label: isListening ? <><PulsingDot /> Hører på deg...</> : result === "incorrect" ? "🎙 Prøv igjen" : "🎙 Si ordet",
      onClick: handleListen,
      disabled: isListening,
    };

  return (
    <ExerciseFrame {...frame} instruction={instruction("sayWord")} primary={primary}
      progress={{ done: idx + (attempted ? 1 : 0), total: queue.length }} answered={idx + (attempted ? 1 : 0)}>
      <PromptCard>
        <SpeakableWord text={card.fr} speak={speak} rate={0.8}><PromptText>{card.fr}</PromptText></SpeakableWord>
        <Phonetic>{card.phonetic}</Phonetic>
        <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)" }}>{card.no}</div>
        <div style={{ display: "flex", gap: 12, width: "100%", marginTop: 8 }}>
          <GhostButton onClick={() => speak(card.fr, 0.8)} style={{ flex: 1, border: `1.5px solid ${speaking ? "var(--cream)" : "var(--border)"}` }}>🔊 Hør</GhostButton>
          <GhostButton onClick={() => speak(card.fr, 0.4)} style={{ flex: 1 }}>🐢 Sakte</GhostButton>
        </div>
      </PromptCard>

      {!coachDown ? (
        <Suspense fallback={<div style={{ color: "var(--text-subtle)", padding: 20 }}>Laster …</div>}>
          <PronunciationCoach key={idx} referenceText={card.fr} kind="word" phonetic={card.phonetic} onUnavailable={setCoachDown}
            onResult={() => { setAttempted(true); logSpeakingAnswer(); }} onNext={next} nextLabel={isLast ? "Se resultat" : "Neste"} />
        </Suspense>
      ) : (<>
        <PronunciationFallback reason={coachDown} onRetry={() => setCoachDown(null)} />
        {result === "correct" && (
          <div ref={revealOnMount} style={{ width: "100%" }}>
            <FeedbackBox kind="correct" title="Ordet ble gjenkjent" effectKey={idx}>
              {heard && <div>Hørte: «<SpeakableWord text={heard} speak={speak} />»</div>}
            </FeedbackBox>
          </div>
        )}
        {result === "incorrect" && (
          <div ref={revealOnMount} style={{ width: "100%" }}>
            <FeedbackBox kind="wrong" title="Ordet ble ikke gjenkjent" effectKey={idx}>
              {heard
                ? <div>Hørte: «<SpeakableWord text={heard} speak={speak} />»</div>
                : <div>Ingenting ble fanget opp — si det litt høyere</div>
              }
              {card.phonetic && <div>Uttale: <strong>{card.phonetic}</strong></div>}
              <div style={{ display: "flex", gap: 8, width: "100%", marginTop: 4 }}>
                <GhostButton onClick={() => speak(card.fr, 0.6)} style={{ flex: 1 }}>🔊 Hør igjen</GhostButton>
                <GhostButton onClick={next} style={{ flex: 1 }}>{isLast ? BUTTON_TEXT.seeResult : "Gå videre →"}</GhostButton>
              </div>
            </FeedbackBox>
          </div>
        )}

        {micError && !isListening && result !== "correct" && (
          <div role="alert" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center" }}>{micErrorText(micError)}</div>
        )}
      </>)}
      <button onClick={() => setShowWeak(true)} className="ex-btn" style={{ background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 48, padding: "0 12px" }}>📊 Svake lyder</button>
    </ExerciseFrame>
  );
}

function PulsingDot() {
  return (
    <span style={{
      display: "inline-block",
      width: 10,
      height: 10,
      borderRadius: "50%",
      background: "currentColor",
      marginRight: 8,
      animation: "pulse 1s ease-in-out infinite",
    }} />
  );
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--cream)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"/>
      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
      <line x1="12" y1="19" x2="12" y2="22"/>
      <line x1="8" y1="22" x2="16" y2="22"/>
    </svg>
  );
}
