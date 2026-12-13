// "Lydbiter": the learner hears a word and builds it from sound chunks. No word
// points and no scheduling: only today's activity is logged.
import { useEffect, useState } from "react";
import { logGameSession, logSentenceAnswer } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import { useListeningSpeed } from "../hooks/useListeningSpeed.js";
import { useLatest } from "../hooks/useLatest.js";
import BottomNav from "../components/BottomNav.jsx";
import { Chip } from "../components/GameUI.jsx";
import { ListeningSpeedControl, SpeakButton } from "../components/AudioControls.jsx";
import {
  ExerciseFrame, PromptCard, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, GhostButton,
  NotEnoughWords, instruction, EMPTY_TEXT, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, GAME_TEXT,
} from "../components/frame/index.js";
import { MIN_WORDS, eligibleWords, pickRound, buildTiles, isCorrect } from "./soundChunkLogic.js";
import "../styles/skrive.css";

const TILE_SIZE = { minWidth: 48, minHeight: 48, fontSize: "var(--ex-instruction-size)", fontWeight: 600 };
const EMPTY_CARD = { placed: [], result: null, gaveUp: false };

const newRound = (eligible, rules, run) => ({
  run,
  cards: pickRound(eligible).map(item => ({ item, tiles: buildTiles(item, rules) })),
});

export default function LydbiterScreen({ words, grammarWords, onBack, speak, screen, showWords, onNav }) {
  const lang = getActiveLang();
  const [eligible] = useState(() => eligibleWords([...(words || []), ...(grammarWords || [])], lang));
  const [round, setRound] = useState(() => (eligible.length >= MIN_WORDS ? newRound(eligible, lang.soundChunks, 1) : null));
  const [idx, setIdx] = useState(0);
  const [card, setCard] = useState(EMPTY_CARD);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [speed, setSpeed, rate] = useListeningSpeed();

  const current = round?.cards[idx];
  const say = useLatest((text) => speak(text, rate));
  const heard = current && !done ? current.item.base : null;
  const cardKey = `${round?.run}|${idx}`;

  // Each new card is read aloud once.
  useEffect(() => {
    if (!heard) return;
    const t = setTimeout(() => say.current(heard), 300);
    return () => clearTimeout(t);
  }, [heard, cardKey, say]);

  // The frame hides the menu while its button row shows and keeps room otherwise.
  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const frameProps = { title: "Lydbiter", icon: "🧩", onBack, bottomNav: nav };

  if (!round) return (
    <ExerciseFrame {...frameProps} confirmExit={false}>
      <NotEnoughWords icon="🧩" onBack={onBack} have={eligible.length} need={MIN_WORDS}
        message={eligible.length ? EMPTY_TEXT.needChunkable.replace("{need}", MIN_WORDS).replace("{have}", eligible.length) : undefined} />
    </ExerciseFrame>
  );

  const total = round.cards.length;

  if (done) {
    const restart = () => {
      setRound(r => newRound(eligible, lang.soundChunks, r.run + 1));
      setIdx(0);
      setCard(EMPTY_CARD);
      setCorrect(0);
      setDone(false);
    };
    return (
      <ExerciseFrame {...frameProps} confirmExit={false} progress={{ done: total, total }}>
        <ResultScreen
          icon="🧩"
          stats={[
            { label: RESULT_TEXT.correct, value: correct, tone: "success" },
            { label: RESULT_TEXT.wrong, value: total - correct, tone: "error" },
            { label: GAME_TEXT.percent, value: `${Math.round((correct / total) * 100)}%`, tone: "neutral" },
          ]}
          primary={{ label: BUTTON_TEXT.playAgain, onClick: restart }}
        />
        <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
      </ExerciseFrame>
    );
  }

  const { item, tiles } = current;
  const finished = card.result !== null;
  const placedTiles = card.placed.map(id => tiles.find(t => t.id === id));
  const built = placedTiles.map(t => t.text).join("");
  const answered = idx + (finished ? 1 : 0);

  const finish = (passed, gaveUp = false) => {
    setCard(c => ({ ...c, result: passed ? "correct" : "wrong", gaveUp }));
    if (passed) {
      setCorrect(n => n + 1);
      logSentenceAnswer();
    }
    speak(item.full, rate);
  };
  const check = () => {
    if (finished || !card.placed.length) return;
    finish(isCorrect(placedTiles.map(t => t.text), item));
  };
  const next = () => {
    if (idx + 1 >= total) {
      logGameSession(total);
      setDone(true);
      return;
    }
    setIdx(idx + 1);
    setCard(EMPTY_CARD);
  };

  const primary = finished
    ? { label: idx + 1 >= total ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next, enter: true }
    : { label: BUTTON_TEXT.check, onClick: check, disabled: !card.placed.length };
  const zoneTone = card.result || "active";

  return (
    <ExerciseFrame {...frameProps} progress={{ done: answered, total }} answered={answered} primary={primary}
      instruction={instruction("soundChunks")}>
      <div className="skrive-fill">
        <PromptCard style={{ padding: "16px 20px", gap: 12 }}>
          <div data-meaning style={{ fontFamily: "var(--font-display)", fontSize: "var(--ex-prompt-size)", lineHeight: 1.2, overflowWrap: "anywhere" }}>
            {item.meaning}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 8 }}>
            <SpeakButton label="Hør igjen" onClick={() => speak(item.base, rate)} />
            <ListeningSpeedControl speed={speed} onChange={setSpeed} large />
          </div>
        </PromptCard>

        <div className="skrive-low">
          <div data-answer-zone lang={langCode} style={{
            width: "100%", minHeight: 68, background: "var(--surface)", border: "2px solid var(--border)",
            borderRadius: "var(--radius-card)", padding: "8px 10px", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 4, alignItems: "center",
          }}>
            {placedTiles.length === 0 && !finished && (
              <span lang="no" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontStyle: "italic" }}>Trykk lydbitene nedenfor…</span>
            )}
            {placedTiles.map(tile => (
              <Chip key={tile.id} tone={zoneTone} style={TILE_SIZE}
                onClick={() => !finished && setCard(c => ({ ...c, placed: c.placed.filter(id => id !== tile.id) }))}>
                {tile.text}
              </Chip>
            ))}
          </div>

          {finished && (
            <FeedbackBox kind={card.result} effectKey={cardKey}>
              {card.result === "wrong" && !card.gaveUp && (
                <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{built}</AnswerLine>
              )}
              <AnswerLine label={card.result === "correct" ? "" : FEEDBACK_TEXT.correctAnswer} strong>
                <SpeakableWord text={item.full} speak={speak} rate={rate}>{item.full}</SpeakableWord>
              </AnswerLine>
            </FeedbackBox>
          )}

          {!finished && (
            <>
              <div data-tile-bank lang={langCode} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, width: "100%" }}>
                {tiles.map(tile => (
                  // Used chunks keep their slot so the others do not move.
                  <Chip key={tile.id} tone="idle" onClick={() => setCard(c => ({ ...c, placed: [...c.placed, tile.id] }))}
                    style={{ ...TILE_SIZE, visibility: card.placed.includes(tile.id) ? "hidden" : "visible" }}>
                    {tile.text}
                  </Chip>
                ))}
              </div>
              <div style={{ display: "flex", gap: 10, width: "100%" }}>
                <GhostButton onClick={() => setCard(c => ({ ...c, placed: [] }))}>Tøm</GhostButton>
                <GhostButton onClick={() => finish(false, true)}>Gi opp</GhostButton>
              </div>
            </>
          )}
        </div>
      </div>
    </ExerciseFrame>
  );
}
