import { AutoPlayToggle, SpeakButton } from "./AudioControls.jsx";
import { useState, useRef, useEffect } from "react";
import { MASTERY_POINTS } from "../constants.js";
import { langCode, langNameNo } from "../content.js";
import { checkQuizAnswer, updateWordPoints, incrementAnswerCount, scheduleNext, logDailyAnswer, logVocabSession, logWordAnswer, selectExerciseWords, getWordTier } from "../utils.jsx";
import BottomNav from "./BottomNav.jsx";
import PointsBadge, { Fireworks, TierPop, ConfettiBurst } from "./PointsBadge.jsx";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import {
  ExerciseFrame, PromptCard, PromptText, PromptRow, Phonetic, EmptyState, AnswerInput,
  FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, useRetryOnce,
  instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT,
} from "./frame/index.js";


// Input-only translation exercise (no multiple choice).
// Used for "Ordoversettelse" (glose bank) and "Oversett grammatikken" (grammar bank).
// retryOnce: first wrong answer → one more try; the second try is scored like any answer.
export default function TranslationExerciseScreen({
  words, setWords, title, icon, emptyMsg,
  onBack, speak,
  screen, showWords, onNav,
  onFinish, autoPlay, onToggleAutoPlay, retryOnce = false,
  answerKind = "vocab", // which tile of the activity history an answer counts in
}) {
  const [queue, setQueue] = useState(() => {
    if (!words.length) return [];
    return selectExerciseWords(words).map(w => Math.random() < 0.5 ? { ...w, reverse: true } : w);
  });
  const [card, setCard] = useState(() => queue[0] || null);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState("");
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [, setHistory] = useState([]);
  const [secondInput, setSecondInput] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [pointsInfo, setPointsInfo] = useState(null);
  const [fireworksDone, setFireworksDone] = useState(false);
  const [tierPopDone, setTierPopDone] = useState(false);
  const inputRef = useRef(null);

  const done = stats.correct + stats.wrong;
  const total = done + queue.length - (checked ? 1 : 0);
  const isReverse = !!card?.reverse;
  const cardKey = card ? `${card.id ?? card.fr}|${isReverse ? 1 : 0}|${done}` : "none";
  const retry = useRetryOnce({ enabled: retryOnce, firstResult: checked ? result : null, resetKey: cardKey });

  useEffect(() => {
    if (!checked && inputRef.current) inputRef.current.focus();
  }, [card, checked]);

  useAutoSpeak(speak, card?.fr, autoPlay && !card?.reverse);

  useAutoSpeak(speak, card?.fr, retry.stage === "done" && autoPlay && !!card?.reverse && (retry.result === "correct" || retry.result === "close"), 300);

  // Points, repetition and daily count for one graded attempt.
  const scoreAnswer = (res) => {
    const passed = res !== "wrong";
    logDailyAnswer(answerKind);
    const gc = incrementAnswerCount();
    if (card.id) {
      const word = words.find(w => w.id === card.id);
      if (word) {
        const ptsBefore = word.points || 0;
        const updated = updateWordPoints({ ...word }, res, gc);
        const ptsAfter = updated.points || 0;
        setPointsInfo({ pts: ptsAfter, ptsBefore, tierBefore: getWordTier(ptsBefore), tierAfter: getWordTier(ptsAfter), justMastered: ptsAfter >= MASTERY_POINTS && ptsBefore < MASTERY_POINTS });
      }
      setWords(prev => prev.map(w => {
        if (w.id !== card.id) return w;
        const ptsBefore = w.points || 0;
        const updated = updateWordPoints(w, res, gc);
        logWordAnswer(w.fr, w.no, w.phonetic, ptsBefore, updated.points, res);
        const srOverride = updated._srOverride;
        const { _srOverride: _, ...clean } = updated;
        if (srOverride) return { ...clean, ...srOverride };
        if ((clean.points || 0) < MASTERY_POINTS) {
          const { level: nl, nextReview: nr } = scheduleNext(w.level, passed);
          return { ...clean, level: nl, nextReview: nr };
        }
        return clean;
      }));
    }
  };

  const submit = () => {
    if (!input.trim()) return;
    const res = checkQuizAnswer(input, card, isReverse);
    const passed = res !== "wrong";
    setChecked(true); setResult(res);
    setStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    setHistory(h => [...h, passed ? "correct" : "wrong"]);
    scoreAnswer(res);
  };

  const submitSecond = () => {
    if (!secondInput.trim()) return;
    const res = checkQuizAnswer(secondInput, card, isReverse);
    if (!retry.submitSecond(res, secondInput)) return;
    scoreAnswer(res);
  };

  const next = () => {
    const remaining = queue.slice(1);
    const passed = result !== "wrong";
    if (!passed) {
      const at = Math.min(3, remaining.length);
      const recycled = [...remaining.slice(0, at), { ...card }, ...remaining.slice(at)];
      setQueue(recycled); setCard(recycled[0]);
      setInput(""); setSecondInput(""); setChecked(false); setResult(""); setPointsInfo(null); setFireworksDone(false); setTierPopDone(false);
      return;
    }
    if (!remaining.length) {
      logVocabSession();
      if (onFinish) onFinish();
      else onBack();
      return;
    }
    setQueue(remaining); setCard(remaining[0]);
    setInput(""); setSecondInput(""); setChecked(false); setResult(""); setPointsInfo(null); setFireworksDone(false); setTierPopDone(false);
  };

  const isLastCard = checked && queue.length <= 1 && result !== "wrong";
  const frameProps = { title, icon, onBack, right: <AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />, bottomNav: <BottomNav screen={screen} showWords={showWords} onNav={onNav} /> };

  if (showResult) return (
    <ExerciseFrame {...frameProps} onBack={next} confirmExit={false} progress={{ done, total: done }}>
      <ResultScreen
        stats={[{ label: RESULT_TEXT.correct, value: stats.correct, tone: "success" }, { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" }]}
        primary={{ label: BUTTON_TEXT.finish, onClick: next }} />
    </ExerciseFrame>
  );

  if (!card) return (
    <ExerciseFrame {...frameProps}>
      <EmptyState icon={icon} message={emptyMsg || "Ingen ord tilgjengelig."} />
    </ExerciseFrame>
  );

  const speakButtons = (
    <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
      <SpeakButton onClick={() => speak(card.fr)} />
      <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
    </div>
  );
  const targetWord = <SpeakableWord text={card.fr} speak={speak}><PromptText>{card.fr}</PromptText></SpeakableWord>;
  const answerLang = isReverse ? langCode : "no";
  const placeholder = isReverse ? `Skriv på ${langNameNo}…` : "Skriv på norsk…";
  const shownInput = retry.usedRetry ? retry.secondInput : input;
  const effectKey = `${cardKey}|${retry.stage}`;
  const primary = retry.stage === "answer" ? { label: BUTTON_TEXT.check, onClick: submit, disabled: !input.trim() }
    : retry.stage === "retry" ? { label: BUTTON_TEXT.check, onClick: submitSecond, disabled: !secondInput.trim() }
    : { label: isLastCard ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: isLastCard ? () => setShowResult(true) : next, enter: true };

  return (
  <>
    <ExerciseFrame {...frameProps} progress={{ done, total }} answered={done} primary={primary}
      instruction={instruction(isReverse ? "translateToTarget" : "translateToNorwegian")}>
      <PromptCard>
        {isReverse ? <PromptText>{card.no}</PromptText> : (
          <>
            {targetWord}
            <PromptRow><Phonetic>{card.phonetic}</Phonetic>{speakButtons}</PromptRow>
          </>
        )}
      </PromptCard>

      {retry.stage === "answer" && (
        <>
          <AnswerInput inputRef={inputRef} value={input} onChange={setInput} onSubmit={submit} placeholder={placeholder} lang={answerLang} />
        </>
      )}

      {retry.stage === "retry" && (
        <>
          <FeedbackBox kind="retry" effectKey={effectKey}>
            <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{input}</AnswerLine>
          </FeedbackBox>
          <AnswerInput value={secondInput} onChange={setSecondInput} onSubmit={submitSecond} placeholder={placeholder} lang={answerLang} />
        </>
      )}

      {retry.stage === "done" && (
        <>
          {retry.result === "correct" && (
            <FeedbackBox kind="correct" title={retry.usedRetry ? FEEDBACK_TEXT.correctOnRetry : undefined} effectKey={effectKey}>
              {isReverse && (<>{targetWord}<Phonetic>{card.phonetic}</Phonetic>{speakButtons}</>)}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          )}
          {(retry.result === "close" || retry.result === "wrong") && (
            <FeedbackBox kind={retry.result} effectKey={effectKey}>
              <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{shownInput}</AnswerLine>
              <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={answerLang}>{isReverse ? card.fr : card.no}</AnswerLine>
              <Phonetic>{card.phonetic}</Phonetic>
              {speakButtons}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          )}
        </>
      )}
      {/* Below the answer so the field stays above the keyboard. */}
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-muted)" }}>
        {card.id ? `Repetisjon · nivå ${card.level}` : "Nytt ord"}
      </div>
    </ExerciseFrame>
    {pointsInfo?.justMastered && !fireworksDone && (
      <Fireworks onDone={() => setFireworksDone(true)} />
    )}
    {pointsInfo?.tierAfter > pointsInfo?.tierBefore && !pointsInfo?.justMastered && !tierPopDone && (
      <>
        <ConfettiBurst />
        <TierPop tierAfter={pointsInfo.tierAfter} onDone={() => setTierPopDone(true)} />
      </>
    )}
  </>
  );
}
