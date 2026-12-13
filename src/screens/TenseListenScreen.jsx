import { useState } from "react";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import { touchStreak, logDailyAnswer } from "../utils.jsx";
import { langCode, VOCAB_CAT_MAP, STATIC_VOCAB } from "../content.js";
import { stop } from "../tts.js";
import {
  ExerciseFrame, PromptCard, PromptText, EmptyState, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord,
  GhostButton, requeueAtEnd, useRoundProgress, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, ROUND_TEXT,
} from "../components/frame/index.js";
import { useFocusPrimary } from "./useFocusPrimary.js";
import { buildTenseQueue, TIMES } from "./tenseCards.js";

export const TENSE_TITLE = "Før, nå eller senere?";
export const TENSE_INSTRUCTION = "Hør. Skjer det før, nå eller senere?";
export const TIME_LABELS = { past: "Før", now: "Nå", future: "Senere" };
const EMPTY_MESSAGE = "Du har for få verbformer til denne øvelsen. Lær flere verb i Dagens fem gloser, eller gjør Daglig grammatikk.";
const NORMAL_RATE = 0.85;
const SLOW_RATE = 0.5;

const tdfList = new Set((STATIC_VOCAB.tdf || []).map(w => w.fr));
const isTdf = (w) => w.goal === "tdf" || (w.cat || VOCAB_CAT_MAP[w.fr]) === "Tour de France" || tdfList.has(w.fr);
const muted = { fontSize: "var(--ex-body-size)", color: "var(--text-subtle)" };

export default function TenseListenScreen({ words, grammarWords = [], onBack, speak }) {
  const [queue, setQueue] = useState(() => buildTenseQueue(words, grammarWords, { lang: langCode, isTdf }));
  const [total] = useState(() => queue.length);
  const [picked, setPicked] = useState(null);
  const [turn, setTurn] = useState(0);
  const [missed, setMissed] = useState(0);
  const [done, setDone] = useState(false);
  const card = queue[0] || null;
  const checked = picked !== null;
  const correct = checked && picked === card.time;
  const finished = !card || done;
  const round = useRoundProgress(queue, checked);
  const rest = () => (correct ? queue.slice(1) : requeueAtEnd(queue.slice(1), card));

  useAutoSpeak(speak, card?.spoken, !checked && !finished);
  useFocusPrimary(checked && !done, turn);

  // Stop first: speaking the text that is already playing would only stop it.
  const play = (rate) => { stop(); speak(card.spoken, rate); };

  const answer = (time) => {
    if (checked) return;
    setPicked(time);
    if (time !== card.time && !card._returns) setMissed(m => m + 1);
    logDailyAnswer("grammar");
  };

  const next = () => {
    const upcoming = rest();
    if (!upcoming.length) { touchStreak(); setDone(true); return; }
    setQueue(upcoming);
    setPicked(null);
    setTurn(t => t + 1);
  };

  const primary = finished ? undefined
    : checked ? { label: rest().length ? BUTTON_TEXT.next : BUTTON_TEXT.seeResult, onClick: next, enter: true }
    : null;

  return (
    <ExerciseFrame
      title={TENSE_TITLE} onBack={onBack}
      progress={card ? { done: round.done, total: round.total } : null}
      answered={round.done} confirmExit={!finished}
      instruction={finished ? null : TENSE_INSTRUCTION}
      primary={primary}>
      {done && (
        <ResultScreen
          stats={[
            { label: RESULT_TEXT.correct, value: total - missed, tone: "success" },
            { label: RESULT_TEXT.wrong, value: missed, tone: "error" },
          ]}
          primary={{ label: BUTTON_TEXT.finish, onClick: onBack }} />
      )}
      {!card && <EmptyState icon="👂" message={EMPTY_MESSAGE} />}
      {!finished && (
        <>
          {round.repeating && <div style={muted}>{ROUND_TEXT.repeatWrong}</div>}
          <div style={{ display: "flex", gap: 10, width: "100%" }}>
            <GhostButton onClick={() => play(NORMAL_RATE)} style={{ flex: 1, minHeight: 72, padding: "0 8px" }}>🔊 Hør igjen</GhostButton>
            <GhostButton onClick={() => play(SLOW_RATE)} style={{ flex: 1, minHeight: 72, padding: "0 8px" }}>🐢 Sakte</GhostButton>
          </div>
          {!checked ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, width: "100%" }}>
              {TIMES.map(time => (
                <button key={time} className="ex-option press" style={{ minHeight: 88, padding: "14px 4px", fontWeight: 600 }} onClick={() => answer(time)}>
                  {TIME_LABELS[time]}
                </button>
              ))}
            </div>
          ) : (
            <>
              <FeedbackBox kind={correct ? "correct" : "wrong"} effectKey={turn}>
                {!correct && <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{TIME_LABELS[picked]}</AnswerLine>}
                <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>{TIME_LABELS[card.time]}</AnswerLine>
              </FeedbackBox>
              <PromptCard>
                <SpeakableWord text={card.spoken} speak={speak}><PromptText>{card.form}</PromptText></SpeakableWord>
                {card.verb
                  ? <div style={muted}><span lang={langCode}>{card.verb}</span> – {card.verbNo}</div>
                  : <div style={muted}>{card.no}</div>}
              </PromptCard>
            </>
          )}
        </>
      )}
    </ExerciseFrame>
  );
}
