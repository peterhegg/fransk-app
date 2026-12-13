import { useState } from "react";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import { touchStreak, logDailyAnswer } from "../utils.jsx";
import { langCode, VOCAB_CAT_MAP, STATIC_VOCAB } from "../content.js";
import { stop } from "../tts.js";
import { Chip } from "../components/GameUI.jsx";
import {
  ExerciseFrame, PromptCard, PromptText, EmptyState, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord,
  GhostButton, requeueAtEnd, useRoundProgress, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, ROUND_TEXT,
} from "../components/frame/index.js";
import { useFocusPrimary } from "./useFocusPrimary.js";
import { buildNegationQueue } from "./negationCards.js";

export const NEGATION_TITLE = "Skjedde det eller ikke?";
export const NEGATION_INSTRUCTIONS = {
  past: "Hør. Skjedde det?",
  present: "Hør. Skjer det?",
  build: "Gjør setningen til «ikke». Sett inn ne og pas.",
};
const EMPTY_MESSAGE = "Du har for få verbformer til denne øvelsen. Lær flere verb i Dagens fem gloser.";
const TILES = ["ne", "pas"];
const NORMAL_RATE = 0.85;
const SLOW_RATE = 0.5;

const tdfList = new Set((STATIC_VOCAB.tdf || []).map(w => w.fr));
const isTdf = (w) => w.goal === "tdf" || (w.cat || VOCAB_CAT_MAP[w.fr]) === "Tour de France" || tdfList.has(w.fr);
const muted = { fontSize: "var(--ex-body-size)", color: "var(--text-subtle)" };
const answerLabel = (happened) => (happened ? "Ja" : "Nei");
// "ne" goes in the gap before the verb, "pas" in the gap right after it.
const RIGHT_GAPS = { ne: 1, pas: 2 };
const isBuilt = (placed) => TILES.every(t => placed[t] === RIGHT_GAPS[t]);

export default function NegationScreen({ words, grammarWords = [], onBack, speak }) {
  const [queue, setQueue] = useState(() => buildNegationQueue(words, grammarWords, { lang: langCode, isTdf }));
  const [total] = useState(() => queue.length);
  const [picked, setPicked] = useState(null);
  const [placed, setPlaced] = useState({});
  const [active, setActive] = useState(TILES[0]);
  const [checked, setChecked] = useState(false);
  const [turn, setTurn] = useState(0);
  const [missed, setMissed] = useState(0);
  const [done, setDone] = useState(false);
  const card = queue[0] || null;
  const building = card?.kind === "build";
  const correct = checked && (building ? isBuilt(placed) : picked === card.happened);
  const finished = !card || done;
  const round = useRoundProgress(queue, checked);
  const rest = () => (correct ? queue.slice(1) : requeueAtEnd(queue.slice(1), card));

  // A listening card plays at once; a built sentence plays after the check.
  const audio = !card ? "" : building ? card.full : card.spoken;
  useAutoSpeak(speak, audio, !finished && checked === building);
  useFocusPrimary(checked && !done, turn);

  // Stop first: speaking the text that is already playing would only stop it.
  const play = (rate) => { stop(); speak(audio, rate); };

  const score = (right) => {
    setChecked(true);
    if (!right && !card._returns) setMissed(m => m + 1);
    logDailyAnswer("grammar");
  };

  const answer = (happened) => {
    if (checked) return;
    setPicked(happened);
    score(happened === card.happened);
  };

  const place = (gapIndex) => {
    if (!active) return;
    const next = { ...placed, [active]: gapIndex };
    setPlaced(next);
    setActive(TILES.find(t => next[t] === undefined) || null);
  };

  const remove = (tile) => {
    const next = { ...placed };
    delete next[tile];
    setPlaced(next);
    setActive(tile);
  };

  const next = () => {
    const upcoming = rest();
    if (!upcoming.length) { touchStreak(); setDone(true); return; }
    setQueue(upcoming);
    setPicked(null);
    setPlaced({});
    setActive(TILES[0]);
    setChecked(false);
    setTurn(t => t + 1);
  };

  const primary = finished ? undefined
    : checked ? { label: rest().length ? BUTTON_TEXT.next : BUTTON_TEXT.seeResult, onClick: next, enter: true }
    : building ? { label: BUTTON_TEXT.check, onClick: () => score(isBuilt(placed)), disabled: !!active }
    : null;

  const audioButtons = (
    <div style={{ display: "flex", gap: 10, width: "100%" }}>
      <GhostButton onClick={() => play(NORMAL_RATE)} style={{ flex: 1, minHeight: 72, padding: "0 8px" }}>🔊 Hør igjen</GhostButton>
      <GhostButton onClick={() => play(SLOW_RATE)} style={{ flex: 1, minHeight: 72, padding: "0 8px" }}>🐢 Sakte</GhostButton>
    </div>
  );

  // Every place a tile can go: before, between and after the words.
  const gap = (index) => {
    const tile = TILES.find(t => placed[t] === index);
    if (tile) {
      return (
        <Chip
          key={`gap-${index}`} tone={checked ? (placed[tile] === RIGHT_GAPS[tile] ? "correct" : "wrong") : "active"}
          onClick={checked ? undefined : () => remove(tile)}
          style={{ minHeight: 48, fontSize: "var(--ex-body-size)" }}
        >
          {tile}
        </Chip>
      );
    }
    if (checked) return null;
    return (
      <button
        key={`gap-${index}`} type="button" className="press" data-gap={index}
        aria-label={`Sett inn ${active || "brikke"} her, plass ${index + 1}`}
        onClick={() => place(index)} disabled={!active}
        style={{
          width: 44, minWidth: 44, height: 48, padding: 0, borderRadius: "var(--radius-chip)",
          border: "2px dashed var(--border)", background: "var(--surface)", color: "var(--text-subtle)",
          fontSize: "var(--ex-body-size)", cursor: active ? "pointer" : "default", opacity: active ? 1 : 0.4,
        }}
      >+</button>
    );
  };

  const meaning = card?.verb
    ? <div style={muted}><span lang={langCode}>{card.verb}</span> – {card.verbNo}</div>
    : <div style={muted}>{card?.no}</div>;

  return (
    <ExerciseFrame
      title={NEGATION_TITLE} onBack={onBack}
      progress={card ? { done: round.done, total: round.total } : null}
      answered={round.done} confirmExit={!finished}
      instruction={finished ? null : NEGATION_INSTRUCTIONS[building ? "build" : card.present ? "present" : "past"]}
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
          <div style={muted}>{round.repeating ? ROUND_TEXT.repeatWrong : building ? "Del 2: bygg" : "Del 1: hør"}</div>
          {!building && audioButtons}
          {!building && !checked && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%" }}>
              {[true, false].map(happened => (
                <button key={String(happened)} className="ex-option press" style={{ minHeight: 88, padding: "14px 4px", fontWeight: 600 }} onClick={() => answer(happened)}>
                  {answerLabel(happened)}
                </button>
              ))}
            </div>
          )}
          {building && (
            <>
              <PromptCard>
                <SpeakableWord text={card.positive} speak={speak}><PromptText>{card.positive}</PromptText></SpeakableWord>
                {meaning}
              </PromptCard>
              <div lang={langCode} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 6, width: "100%" }}>
                {gap(0)}
                {card.tokens.flatMap((token, i) => [
                  <span key={`token-${i}`} style={{ fontSize: "var(--ex-prompt-size)", fontWeight: 600, padding: "0 2px" }}>{token}</span>,
                  gap(i + 1),
                ])}
              </div>
              {!checked && (
                <>
                  <div style={{ display: "flex", justifyContent: "center", gap: 16, width: "100%" }}>
                    {TILES.map(tile => (
                      // A used tile keeps its slot so the other one does not move.
                      <span key={tile} aria-current={active === tile || undefined} style={{ display: "inline-flex", visibility: placed[tile] === undefined ? "visible" : "hidden" }}>
                        <Chip tone={active === tile ? "active" : "idle"} onClick={() => setActive(tile)} style={{ minWidth: 80, minHeight: 52, fontSize: "var(--ex-body-size)" }}>
                          {tile}
                        </Chip>
                      </span>
                    ))}
                  </div>
                  <div style={{ ...muted, textAlign: "center" }}>
                    {active ? `Trykk på + der ${active} skal stå.` : "Trykk på en brikke for å ta den ut."}
                  </div>
                </>
              )}
            </>
          )}
          {checked && (
            <>
              <FeedbackBox kind={correct ? "correct" : "wrong"} effectKey={turn}>
                {!correct && !building && <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{answerLabel(picked)}</AnswerLine>}
                {building
                  ? <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={langCode}>{card.full}</AnswerLine>
                  : <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>{answerLabel(card.happened)}</AnswerLine>}
              </FeedbackBox>
              {building && card.elided && <div style={muted}>ne blir n' foran vokal og stum h.</div>}
              {building && audioButtons}
              {!building && (
                <PromptCard>
                  <SpeakableWord text={card.spoken} speak={speak}><PromptText>{card.spoken}</PromptText></SpeakableWord>
                  {meaning}
                </PromptCard>
              )}
            </>
          )}
        </>
      )}
    </ExerciseFrame>
  );
}
