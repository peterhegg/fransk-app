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
import { buildNounQueue, NUMBERS } from "./nounNumberCards.js";

export const NOUN_NUMBER_TITLE = "Én eller flere?";
export const NOUN_NUMBER_INSTRUCTION = "Hør. Er det én eller flere?";
export const NUMBER_LABELS = { one: "Én", many: "Flere" };
const EMPTY_MESSAGE = "Du har for få substantiv til denne øvelsen. Lær flere ord i Dagens fem gloser, eller gjør Daglig grammatikk.";
const NORMAL_RATE = 0.85;
const SLOW_RATE = 0.5;

const builtIn = Object.values(STATIC_VOCAB).flat();
const tdfList = new Set((STATIC_VOCAB.tdf || []).map(w => w.fr));
const isTdf = (w) => w.goal === "tdf" || (w.cat || VOCAB_CAT_MAP[w.fr]) === "Tour de France" || tdfList.has(w.fr);
const muted = { fontSize: "var(--ex-body-size)", color: "var(--text-subtle)" };

export default function NounNumberScreen({ words, grammarWords = [], onBack, speak }) {
  const [queue, setQueue] = useState(() => buildNounQueue(words, grammarWords, { lang: langCode, isTdf, reference: builtIn }));
  const [total] = useState(() => queue.length);
  const [picked, setPicked] = useState(null);
  const [turn, setTurn] = useState(0);
  const [missed, setMissed] = useState(0);
  const [done, setDone] = useState(false);
  const card = queue[0] || null;
  const checked = picked !== null;
  const correct = checked && picked === card.number;
  const finished = !card || done;
  const round = useRoundProgress(queue, checked);
  const rest = () => (correct ? queue.slice(1) : requeueAtEnd(queue.slice(1), card));

  useAutoSpeak(speak, card?.form, !checked && !finished);
  useFocusPrimary(checked && !done, turn);

  // Stop first: speaking the text that is already playing would only stop it.
  const play = (text, rate) => { stop(); speak(text, rate); };

  const answer = (number) => {
    if (checked) return;
    setPicked(number);
    if (number !== card.number && !card._returns) setMissed(m => m + 1);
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
      title={NOUN_NUMBER_TITLE} onBack={onBack}
      progress={card ? { done: round.done, total: round.total } : null}
      answered={round.done} confirmExit={!finished}
      instruction={finished ? null : NOUN_NUMBER_INSTRUCTION}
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
            <GhostButton onClick={() => play(card.form, NORMAL_RATE)} style={{ flex: 1, minHeight: 72, padding: "0 8px" }}>🔊 Hør igjen</GhostButton>
            <GhostButton onClick={() => play(card.form, SLOW_RATE)} style={{ flex: 1, minHeight: 72, padding: "0 8px" }}>🐢 Sakte</GhostButton>
          </div>
          {!checked ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, width: "100%" }}>
              {NUMBERS.map(number => (
                <button key={number} className="ex-option press" style={{ minHeight: 88, padding: "14px 4px", fontWeight: 600 }} onClick={() => answer(number)}>
                  {NUMBER_LABELS[number]}
                </button>
              ))}
            </div>
          ) : (
            <>
              <FeedbackBox kind={correct ? "correct" : "wrong"} effectKey={turn}>
                {!correct && <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{NUMBER_LABELS[picked]}</AnswerLine>}
                <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>{NUMBER_LABELS[card.number]}</AnswerLine>
              </FeedbackBox>
              <PromptCard>
                <SpeakableWord text={card.form} speak={speak}><PromptText>{card.form}</PromptText></SpeakableWord>
                {card.phonetic && (
                  <div style={muted}>
                    {card.base && <><span lang={langCode}>{card.base}</span>: </>}[{card.phonetic}]
                  </div>
                )}
                <div style={muted}>{card.no}</div>
              </PromptCard>
              {!correct && card.pair && NUMBERS.map(number => (
                <GhostButton key={number} onClick={() => play(card.pair[number], NORMAL_RATE)} style={{ width: "100%", minHeight: 56, padding: "0 8px" }}>
                  🔊 {NUMBER_LABELS[number]}: <span lang={langCode}>{card.pair[number]}</span>
                </GhostButton>
              ))}
            </>
          )}
        </>
      )}
    </ExerciseFrame>
  );
}
