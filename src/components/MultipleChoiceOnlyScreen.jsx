import { AutoPlayToggle, SpeakButton } from "./AudioControls.jsx";
import { useState } from "react";
import { MASTERY_POINTS } from "../constants.js";
import { shuffle, getQuizOptions, checkQuizAnswer, getDue, updateWordPoints, incrementAnswerCount, scheduleNext, logDailyAnswer, logVocabSession, logWordAnswer, loadAnswerCount, getWordTier } from "../utils.jsx";
import BottomNav from "./BottomNav.jsx";
import { langCode } from "../content.js";
import PointsBadge, { Fireworks, TierPop, ConfettiBurst } from "./PointsBadge.jsx";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import {
  ExerciseFrame, PromptCard, PromptText, PromptRow, Phonetic, EmptyState, ChoiceGrid,
  FeedbackBox, FeedbackIcon, AnswerLine, ResultScreen, SpeakableWord,
  useRoundProgress, requeueAtEnd, MAX_RETURNS, instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, ROUND_TEXT,
} from "./frame/index.js";


// The options stay after answering: the right one green, a wrong pick red.
// Target-language options can then be tapped to hear them.
function AnsweredChoices({ options, selected, correct, lang, speak }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%" }}>
      {options.map((opt, i) => {
        const mark = opt === correct ? "correct" : opt === selected ? "wrong" : null;
        const style = { cursor: "default", color: "var(--text)", ...(mark && { background: `var(--fb-${mark}-bg)`, borderColor: `var(--fb-${mark}-border)`, fontWeight: 600 }) };
        const content = (
          <>
            {mark && <span style={{ color: `var(--fb-${mark})`, marginRight: 6, display: "inline-flex", verticalAlign: "middle" }}><FeedbackIcon kind={mark} /></span>}
            {opt}
          </>
        );
        if (lang === langCode) return (
          <div key={i} className="ex-option" data-mark={mark || undefined} style={{ ...style, display: "flex", padding: 0 }}>
            <SpeakableWord text={opt} speak={speak}
              style={{ width: "100%", justifyContent: "center", textAlign: "center", padding: "14px 8px", overflowWrap: "anywhere" }}>
              {content}
            </SpeakableWord>
          </div>
        );
        return (
          <button key={i} lang={lang} className="ex-option" data-mark={mark || undefined} disabled style={style}>
            {content}
          </button>
        );
      })}
    </div>
  );
}

// Multiple-choice-only exercise with 0.25 pts correct / -2 pts wrong.
// 20 questions: first 10 fr→no, then 10 no→fr (or fewer if bank is small).
export default function MultipleChoiceOnlyScreen({
  words, setWords, title, icon, emptyMsg,
  onBack, speak,
  screen, showWords, onNav,
  onFinish, autoPlay, onToggleAutoPlay, requeueWrong = false,
  minWords = 1, tooFewMsg,
  answerKind = "vocab", // which tile of the activity history an answer counts in
}) {
  const [queue, setQueue] = useState(() => {
    if (words.length < minWords) return [];
    const due = getDue(words, loadAnswerCount());
    const notDue = words.filter(w => !due.some(d => d.id === w.id));
    const pool = shuffle([...due, ...notDue]);
    const half = Math.min(10, Math.floor(pool.length));
    const frToNo = pool.slice(0, half);
    const noToFr = pool.slice(0, half).map(w => ({ ...w, reverse: true }));
    return shuffle([...frToNo, ...noToFr]);
  });
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState("");
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState("");
  const [history, setHistory] = useState([]);
  const [options, setOptions] = useState(() => {
    const q = queue;
    if (!q.length) return [];
    return getQuizOptions(q[0], words, !!q[0].reverse);
  });
  const [done, setDone] = useState(false);
  const [finalStats, setFinalStats] = useState({ correct: 0, wrong: 0 });
  const [pointsInfo, setPointsInfo] = useState(null);
  const [fireworksDone, setFireworksDone] = useState(false);
  const [tierPopDone, setTierPopDone] = useState(false);

  const card = queue[idx] || null;
  const isReverse = !!card?.reverse;
  const round = useRoundProgress(queue.slice(idx), checked);
  const total = round.total;
  const comesBack = requeueWrong && checked && result !== "correct" && (card?._returns || 0) < MAX_RETURNS;
  const isLastCard = idx >= queue.length - 1 && !comesBack;

  useAutoSpeak(speak, card?.fr, autoPlay && !card?.reverse);

  useAutoSpeak(speak, card?.fr, checked && autoPlay && !!card?.reverse, 300);

  const submit = () => {
    if (!selected || !card) return;
    const res = checkQuizAnswer(selected, card, isReverse);
    const passed = res === "correct";
    setChecked(true); setResult(res);
    setHistory(h => [...h, passed ? "correct" : "wrong"]);
    setFinalStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    logDailyAnswer(answerKind);
    const gc = incrementAnswerCount();
    if (card.id) {
      const word = words.find(w => w.id === card.id);
      if (word) {
        const ptsBefore = word.points || 0;
        const updated = updateWordPoints({ ...word }, res, gc, 0.25);
        const ptsAfter = updated.points || 0;
        setPointsInfo({ pts: ptsAfter, ptsBefore, tierBefore: getWordTier(ptsBefore), tierAfter: getWordTier(ptsAfter), justMastered: ptsAfter >= MASTERY_POINTS && ptsBefore < MASTERY_POINTS });
      }
      setWords(prev => prev.map(w => {
        if (w.id !== card.id) return w;
        const ptsBefore = w.points || 0;
        const updated = updateWordPoints(w, res, gc, 0.25);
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

  const next = () => {
    const nextIdx = idx + 1;
    const q = comesBack ? [...queue.slice(0, nextIdx), ...requeueAtEnd(queue.slice(nextIdx), card)] : queue;
    if (nextIdx >= q.length) {
      logVocabSession();
      setDone(true);
      return;
    }
    if (q !== queue) setQueue(q);
    const nextCard = q[nextIdx];
    setIdx(nextIdx);
    setOptions(getQuizOptions(nextCard, words, !!nextCard.reverse));
    setSelected(""); setChecked(false); setResult(""); setPointsInfo(null); setFireworksDone(false); setTierPopDone(false);
  };

  const frameProps = { title, icon, onBack, right: <AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />, bottomNav: <BottomNav screen={screen} showWords={showWords} onNav={onNav} /> };

  if (!card && !done) return (
    <ExerciseFrame {...frameProps}>
      <EmptyState icon={icon} message={(words.length > 0 && tooFewMsg) || emptyMsg || "Ingen ord tilgjengelig."} />
    </ExerciseFrame>
  );

  if (done) return (
    <ExerciseFrame {...frameProps} onBack={onFinish || onBack} right={null} confirmExit={false} progress={{ done: total, total }}>
      <ResultScreen
        stats={[{ label: RESULT_TEXT.correct, value: finalStats.correct, tone: "success" }, { label: RESULT_TEXT.wrong, value: finalStats.wrong, tone: "error" }]}
        subtitle={`+${(finalStats.correct * 0.25).toFixed(2)} poeng gitt · −${finalStats.wrong * 2} poeng trukket`}
        primary={{ label: BUTTON_TEXT.finish, onClick: onFinish || onBack }} />
    </ExerciseFrame>
  );

  const speakButtons = (
    <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
      <SpeakButton onClick={() => speak(card.fr)} />
      <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
    </div>
  );
  const targetWord = <SpeakableWord text={card.fr} speak={speak}><PromptText>{card.fr}</PromptText></SpeakableWord>;
  const effectKey = `${idx}`;

  return (
  <>
    <ExerciseFrame {...frameProps} progress={{ done: round.done, total }} answered={history.length} instruction={instruction("chooseTranslation")}
      primary={checked ? { label: isLastCard ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next, enter: true } : { label: BUTTON_TEXT.check, onClick: submit, disabled: !selected }}>
      {round.repeating && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-muted)" }}>{ROUND_TEXT.repeatWrong}</div>}
      <PromptCard>
        {isReverse ? <PromptText>{card.no}</PromptText> : (
          <>
            {targetWord}
            <PromptRow><Phonetic>{card.phonetic}</Phonetic>{speakButtons}</PromptRow>
          </>
        )}
      </PromptCard>

      {!checked ? (
        <>
          <ChoiceGrid options={options} selected={selected} onSelect={setSelected} lang={isReverse ? langCode : "no"} />
        </>
      ) : (
        <>
          <AnsweredChoices options={options} selected={selected} lang={isReverse ? langCode : "no"} speak={speak}
            correct={(isReverse ? card.fr : card.no).split(/\s*\/\s*/)[0].trim()} />
          {result === "correct" ? (
            <FeedbackBox kind="correct" effectKey={effectKey}>
              {isReverse && (<>{targetWord}<Phonetic>{card.phonetic}</Phonetic>{speakButtons}</>)}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          ) : (
            <FeedbackBox kind="wrong" effectKey={effectKey}>
              <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={isReverse ? langCode : "no"} speak>{selected}</AnswerLine>
              <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={isReverse ? langCode : "no"}>{isReverse ? card.fr : card.no}</AnswerLine>
              <Phonetic>{card.phonetic}</Phonetic>
              {isReverse && speakButtons}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          )}
        </>
      )}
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
