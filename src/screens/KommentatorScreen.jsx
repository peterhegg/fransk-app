// "Du er kommentatoren": the learner gets facts in Norwegian and makes the TV
// line. No word points and no scheduling: only today's activity is logged.
import { useState } from "react";
import { logGameSession, logSentenceAnswer, loadUserProfile } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import { Chip } from "../components/GameUI.jsx";
import {
  ExerciseFrame, Instruction, PromptCard, AnswerInput, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, GhostButton,
  NotEnoughWords, useRetryOnce, instruction, EMPTY_TEXT, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, GAME_TEXT,
} from "../components/frame/index.js";
import { MIN_WORDS, eligibleTemplates, pickRound, buildTiles, matchOrder, checkTypedWord } from "./commentatorLogic.js";
import "../styles/skrive.css";

const TILE_SIZE = { minWidth: 44, minHeight: 44, fontSize: "var(--ex-body-size)", lineHeight: 1.4 };
const LEVELS = [
  { level: 1, title: "Nivå 1", sub: "Trykk ordbrikkene i riktig rekkefølge." },
  { level: 2, title: "Nivå 2", sub: "Skriv ett ord selv." },
];
const EMPTY_CARD = { placed: [], typed: "", first: null, gaveUp: false, outcome: null };

export default function KommentatorScreen({ words, grammarWords, onBack, speak, screen, showWords, onNav }) {
  const lang = getActiveLang();
  const [game, setGame] = useState(null); // { run, level, cards: [{ template, tiles }] }
  const [idx, setIdx] = useState(0);
  const [card, setCard] = useState(EMPTY_CARD);
  const [tally, setTally] = useState({ correct: 0, wrong: 0 });
  const [done, setDone] = useState(false);
  const eligible = eligibleTemplates(lang.commentatorTemplates, [...(words || []), ...(grammarWords || [])], lang.articlePattern);

  const level = game?.level;
  const current = game?.cards[idx];
  const retry = useRetryOnce({ enabled: level === 2 && !card.gaveUp, firstResult: card.first, resetKey: `${game?.run}|${idx}` });

  // The frame hides the menu while its button row shows and keeps room otherwise.
  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  // No header icon: the long title needs the width.
  const frameProps = { title: "Du er kommentatoren", onBack, bottomNav: nav };

  const start = (chosen) => {
    const cards = pickRound(eligible).map(template => ({ template, tiles: buildTiles(template, chosen, eligible) }));
    setGame(g => ({ run: (g?.run || 0) + 1, level: chosen, cards }));
    setIdx(0);
    setCard(EMPTY_CARD);
    setTally({ correct: 0, wrong: 0 });
    setDone(false);
  };

  if (eligible.length < MIN_WORDS) return (
    <ExerciseFrame {...frameProps} confirmExit={false}>
      <NotEnoughWords icon="🎙️" onBack={onBack}
        message={EMPTY_TEXT.needFitting.replace("{need}", MIN_WORDS).replace("{have}", eligible.length)} />
    </ExerciseFrame>
  );

  if (!game) return (
    <ExerciseFrame {...frameProps} primary={null}>
      <Instruction>{instruction("chooseLevel")}</Instruction>
      {LEVELS.map(l => (
        <button key={l.level} className="ex-option press" onClick={() => start(l.level)} style={{ width: "100%", padding: "20px 22px" }}>
          <span style={{ display: "block", fontSize: "var(--ex-instruction-size)", fontWeight: 600 }}>{l.title}</span>
          <span style={{ display: "block", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 4 }}>{l.sub}</span>
        </button>
      ))}
    </ExerciseFrame>
  );

  const total = game.cards.length;

  if (done) {
    const pct = Math.round((tally.correct / total) * 100);
    return (
      <ExerciseFrame {...frameProps} confirmExit={false} progress={{ done: total, total }}>
        <ResultScreen
          icon="🎙️"
          stats={[
            { label: RESULT_TEXT.correct, value: tally.correct, tone: "success" },
            { label: RESULT_TEXT.wrong, value: tally.wrong, tone: "error" },
            { label: GAME_TEXT.percent, value: `${pct}%`, tone: "neutral" },
          ]}
          primary={{ label: BUTTON_TEXT.playAgain, onClick: () => start(level) }}
          secondary={{ label: "Bytt nivå", onClick: () => setGame(null) }}
        />
        <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
      </ExerciseFrame>
    );
  }

  const { template, tiles } = current;
  const stage = retry.stage; // "answer" | "retry" | "done"
  const finished = stage === "done";
  const placedTiles = card.placed.map(id => tiles.find(t => t.id === id));
  const textOf = (tile) => (tile.gap ? card.typed.trim() : tile.word);
  const gapTile = tiles.find(t => t.gap);
  const ready = card.placed.length > 0 && (!gapTile || (card.typed.trim() !== "" && card.placed.includes(gapTile.id)));
  const answered = idx + (card.first ? 1 : 0);

  const update = (patch) => setCard(c => ({ ...c, ...patch }));
  const say = (sentence) => speak(sentence || template.answer, 0.8);

  const grade = () => {
    // The gap tile counts as the right word for the order; the typed text is checked on its own.
    const matched = matchOrder(placedTiles.map(t => t.word), template);
    const word = gapTile
      ? checkTypedWord(card.typed, template.gap, {
        articlePattern: lang.articlePattern,
        strictAccents: !lang.accentsOptional || !!loadUserProfile().strictAccents,
      })
      : "correct";
    return { result: matched ? word : "wrong", matched, word, built: placedTiles.map(textOf).join(" ") };
  };

  const check = () => {
    if (!ready || finished) return;
    const outcome = grade();
    const passed = outcome.result !== "wrong";
    if (stage === "answer") {
      setTally(t => ({ correct: t.correct + (passed ? 1 : 0), wrong: t.wrong + (passed ? 0 : 1) }));
      // A wrong typed word is cleared for the second try; a right one is kept.
      const clear = !passed && level === 2 && outcome.word === "wrong";
      update({ first: outcome.result, outcome, typed: clear ? "" : card.typed });
    } else {
      if (!retry.submitSecond(outcome.result, outcome.built)) return;
      update({ outcome });
    }
    if (passed) logSentenceAnswer();
    if (passed || level === 1 || stage === "retry") say(outcome.matched);
  };

  const giveUp = () => {
    if (stage === "answer") {
      setTally(t => ({ ...t, wrong: t.wrong + 1 }));
      update({ first: "wrong", gaveUp: true });
    } else {
      update({ gaveUp: true, outcome: null });
    }
    say();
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

  const result = finished ? retry.result : null;
  const correctSentence = card.outcome?.matched || template.answer;
  const zoneTone = result === "correct" ? "correct" : result === "wrong" ? "wrong" : "active";
  const primary = finished
    ? { label: idx + 1 >= total ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next, enter: true }
    : { label: BUTTON_TEXT.check, onClick: check, disabled: !ready };
  // A line with a misspelled typed word stays silent.
  const yours = (built) => (level === 1 || card.outcome.word === "correct"
    ? <SpeakableWord text={built} speak={speak} rate={0.8}>{built}</SpeakableWord>
    : built);
  const chipText = (tile) => (tile.gap
    ? textOf(tile) || <span lang="no" style={{ fontStyle: "italic" }}>✏️ ditt ord</span>
    : tile.word);

  return (
    <ExerciseFrame {...frameProps} progress={{ done: answered, total }} answered={answered} primary={primary}
      right={<span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-muted)", fontWeight: 600 }}>{tally.correct}/{total}</span>}
      instruction={instruction(level === 1 ? "commentate" : template.pos === "verb" ? "commentateVerb" : "commentateNoun")}>
      <div className="skrive-fill">
        <PromptCard style={{ padding: "16px 20px" }}>
          <dl data-facts style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px", textAlign: "left", fontSize: "var(--ex-body-size)", lineHeight: "var(--ex-line)" }}>
            {[["Hvem", template.who], ["Hva", template.what], ["Hvor", template.where]].map(([label, value]) => (
              <div key={label} style={{ display: "contents" }}>
                <dt style={{ color: "var(--text-subtle)" }}>{label}</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>{value}</dd>
              </div>
            ))}
          </dl>
        </PromptCard>

        <div className="skrive-low">
          {gapTile && !finished && (
            <AnswerInput key={`${idx}|${stage}`} value={card.typed} onChange={typed => update({ typed })} onSubmit={check}
              placeholder="Skriv ordet…" lang={langCode} autoFocus={false} />
          )}

          <div data-answer-zone lang={langCode} style={{
            width: "100%", minHeight: 62, background: "var(--surface)", border: "2px solid var(--border)",
            borderRadius: "var(--radius-card)", padding: "8px 10px", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center",
          }}>
            {placedTiles.length === 0 && !finished && (
              <span lang="no" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Trykk ord nedenfor…</span>
            )}
            {placedTiles.map(tile => (
              <Chip key={tile.id} tone={zoneTone} style={TILE_SIZE}
                onClick={() => !finished && update({ placed: card.placed.filter(id => id !== tile.id) })}>
                {chipText(tile)}
              </Chip>
            ))}
          </div>

          {stage === "retry" && (
            <FeedbackBox kind="retry" effectKey={`${game.run}|${idx}|retry`}>
              <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{card.outcome.built}</AnswerLine>
            </FeedbackBox>
          )}

          {finished && (
            <FeedbackBox kind={result} title={result === "correct" && retry.usedRetry ? FEEDBACK_TEXT.correctOnRetry : undefined}
              effectKey={`${game.run}|${idx}|done`}>
              {result === "wrong" && card.outcome && (
                <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{yours(card.outcome.built)}</AnswerLine>
              )}
              <AnswerLine label={result === "correct" ? "" : FEEDBACK_TEXT.correctAnswer} strong>
                <SpeakableWord text={correctSentence} speak={speak} rate={0.8}>{correctSentence}</SpeakableWord>
              </AnswerLine>
            </FeedbackBox>
          )}

          {!finished && (
            <>
              <div data-tile-bank lang={langCode} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, width: "100%" }}>
                {tiles.map(tile => (
                  // Used words keep their slot so the others do not move.
                  <Chip key={tile.id} tone="idle" onClick={() => update({ placed: [...card.placed, tile.id] })}
                    style={{ ...TILE_SIZE, visibility: card.placed.includes(tile.id) ? "hidden" : "visible" }}>
                    {chipText(tile)}
                  </Chip>
                ))}
              </div>
              <div style={{ display: "flex", gap: 10, width: "100%" }}>
                <GhostButton onClick={() => update({ placed: [] })}>Tøm</GhostButton>
                <GhostButton onClick={giveUp}>Gi opp</GhostButton>
              </div>
            </>
          )}
        </div>
      </div>
    </ExerciseFrame>
  );
}
