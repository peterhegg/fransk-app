import { useState, useRef, useMemo } from "react";
import { shuffle, logGameSession } from "../utils.jsx";
import { VOCAB_CAT_MAP } from "../content.js";
import { getActiveLang } from "../languages/index.js";
import { getCatForWord, FALLBACK_CAT } from "../wordbank/categories.js";
import BottomNav from "../components/BottomNav.jsx";
import { restartable } from "./speakAgain.js";
import { GameShell, ResultScreen, FeedbackBox, FeedbackIcon, SpeakableWord, PrimaryButton, NotEnoughWords, Instruction, useGameTimeout, effectPrefs, submitScore, instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, GAME_TEXT } from "../components/frame/index.js";

const MIN_WORDS_PER_CAT = 3;
const WORDS_PER_CAT = 4;
const MAX_CATS = 4;
const RIGHT_MS = 900;

// Map keys differ in case between languages (German nouns are capitalised),
// and the bank keeps articles ("der Mann") that the map leaves out ("Mann").
const CAT_INDEX = new Map(Object.entries(VOCAB_CAT_MAP).map(([k, v]) => [k.toLowerCase(), v]));
const ARTICLE_RE = getActiveLang().articlePattern;

export function getCategory(word) {
  const own = getCatForWord(word);
  if (own && own !== FALLBACK_CAT) return own;
  const full = word.fr.trim().toLowerCase();
  const bare = full.replace(ARTICLE_RE, "").trim();
  return CAT_INDEX.get(full) || CAT_INDEX.get(bare) || null;
}

function buildGame(words) {
  const byCategory = {};
  for (const w of words) {
    const cat = getCategory(w);
    if (!cat) continue;
    if (!byCategory[cat]) byCategory[cat] = [];
    byCategory[cat].push(w);
  }
  const eligible = Object.entries(byCategory)
    .filter(([, ws]) => ws.length >= MIN_WORDS_PER_CAT)
    .sort(() => Math.random() - 0.5)
    .slice(0, MAX_CATS);

  if (eligible.length < 2) return null;

  const categories = eligible.map(([cat]) => cat);
  const gameWords = eligible.flatMap(([cat, ws]) =>
    shuffle(ws).slice(0, WORDS_PER_CAT).map(w => ({ ...w, category: cat }))
  );
  return { categories, queue: shuffle(gameWords) };
}

// Category colours are tokens (light/dark), not green/red: those mean right/wrong.
const CAT_COLORS = ["var(--cat-1)", "var(--cat-2)", "var(--cat-3)", "var(--cat-4)"];

export default function KategorisorteringScreen({ words, grammarWords, onBack, speak: appSpeak, screen, showWords, onNav }) {
  const allWords = [...words, ...(grammarWords || [])];
  const [game, setGame] = useState(() => buildGame(allWords));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState(null); // null | { correct: bool, correctCat: string, chosen: string }
  const [done, setDone] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [record, setRecord] = useState(null);
  const lockedRef = useRef(false);
  const speak = useMemo(() => restartable(appSpeak), [appSpeak]);
  const [animate] = useState(() => effectPrefs().animation);

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: "Kategorisortering", icon: "🗂️", onBack, bottomNav };

  const advance = (scoreNow) => {
    const total = game.queue.length;
    setFeedback(null);
    lockedRef.current = false;
    if (idx + 1 >= total) {
      logGameSession(total);
      setRecord(submitScore("kategorisortering", null, Math.round((scoreNow / total) * 100)));
      setDone(true);
    } else {
      setIdx(i => i + 1);
    }
  };

  // A right answer moves on by itself. The timer waits while the exit dialog is
  // open and is dropped with the screen, so a left round is never saved.
  useGameTimeout(() => advance(score), feedback?.correct ? RIGHT_MS : null);

  if (!game) {
    return (
      <GameShell {...shell} confirmExit={false}>
        <NotEnoughWords have={allWords.length} need={MIN_WORDS_PER_CAT * 2}
          message={`Du trenger minst ${MIN_WORDS_PER_CAT} ord i hver av to kategorier.`} onBack={onBack} />
      </GameShell>
    );
  }

  const { categories, queue } = game;
  const current = queue[idx] || null;
  const total = queue.length;

  // Correct: moves on by itself. Wrong: waits for «Neste» so the right
  // category can be read (Peter: yes).
  const handleAnswer = (cat) => {
    if (lockedRef.current || feedback) return;
    lockedRef.current = true;
    const correct = cat === current.category;
    if (correct) setScore(s => s + 1);
    else setWrong(w => w + 1);
    setFeedback({ correct, correctCat: current.category, chosen: cat });
  };

  const restart = () => {
    const newGame = buildGame(allWords);
    setGame(newGame);
    setIdx(0);
    setScore(0);
    setWrong(0);
    setFeedback(null);
    setDone(false);
    setRecord(null);
    lockedRef.current = false;
  };

  if (done) {
    const pct = Math.round((score / total) * 100);
    return (
      <GameShell {...shell} confirmExit={false} progress={{ done: total, total }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon={pct >= 80 ? "🗂️" : pct >= 50 ? "👍" : "🔄"}
            title={pct >= 80 ? "Glimrende sortering!" : pct >= 50 ? "Bra jobbet!" : "Øv mer på kategorier!"}
            stats={[
              { label: RESULT_TEXT.correct, value: score, tone: "success" },
              { label: RESULT_TEXT.wrong, value: wrong, tone: "error" },
              { label: GAME_TEXT.percent, value: `${pct} %`, tone: "neutral" },
            ]}
            record={record} unit="percent"
            primary={{ label: BUTTON_TEXT.playAgain, onClick: restart }}
            secondary={{ label: GAME_TEXT.home, onClick: () => onNav("home") }} />
        </div>
      </GameShell>
    );
  }

  const answered = idx + (feedback ? 1 : 0);

  return (
    <GameShell {...shell} progress={{ done: answered, total }} answered={answered}
      right={<span style={{ fontSize: "var(--ex-small-size)", color: "var(--fb-correct)", fontWeight: 700 }} aria-label={`${score} riktige av ${total}`}>{score}/{total}</span>}>
      <Instruction>{instruction("sortCategory")}</Instruction>

      <div style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-feature)", padding: "24px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <SpeakableWord text={current?.fr} speak={(t) => speak(t, 0.8)}>
          <span style={{ fontFamily: "var(--font-display)", fontSize: "var(--ex-prompt-size)", fontWeight: 500, color: "var(--text)" }}>{current?.fr}</span>
        </SpeakableWord>
        {current?.p && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>({current.p})</div>}
        <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)" }}>{current?.no}</div>
      </div>

      {/* Answers sit low, in thumb reach; feedback appears just above them. */}
      <div aria-hidden="true" style={{ flex: 1 }} />
      {feedback && (
        <FeedbackBox kind={feedback.correct ? "correct" : "wrong"} effectKey={idx}>
          {!feedback.correct && <div>{FEEDBACK_TEXT.correctAnswer} <strong>{feedback.correctCat}</strong></div>}
        </FeedbackBox>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {categories.map((cat, i) => {
          const color = CAT_COLORS[i % CAT_COLORS.length];
          const isCorrect = feedback && cat === feedback.correctCat;
          const isChosenWrong = feedback && !feedback.correct && cat === feedback.chosen;
          const dimmed = feedback && !isCorrect && !isChosenWrong;
          return (
            <button key={cat} onClick={() => handleAnswer(cat)} data-state={isCorrect ? "correct" : isChosenWrong ? "wrong" : undefined}
              className={`ex-option press ${animate ? (isCorrect ? "fb-anim-correct" : isChosenWrong ? "fb-anim-wrong" : "") : ""}`}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                borderWidth: 2, borderStyle: "solid",
                borderColor: isCorrect ? "var(--fb-correct-border)" : isChosenWrong ? "var(--fb-wrong-border)" : color,
                background: isCorrect ? "var(--fb-correct-bg)" : isChosenWrong ? "var(--fb-wrong-bg)" : "var(--surface-solid)",
                color: isCorrect ? "var(--fb-correct)" : isChosenWrong ? "var(--fb-wrong)" : "var(--text)",
                fontWeight: 600, cursor: feedback ? "default" : "pointer", opacity: dimmed ? 0.45 : 1,
              }}>
              {(isCorrect || isChosenWrong) && <FeedbackIcon kind={isCorrect ? "correct" : "wrong"} size={20} />}
              <span>{cat}</span>
            </button>
          );
        })}
      </div>

      {/* Fixed slot under the answers: «Neste» after a wrong answer, same place every time. */}
      <div style={{ minHeight: "var(--ex-touch)", marginBottom: 8 }}>
        {feedback && !feedback.correct && (
          <PrimaryButton onClick={() => advance(score)}>{idx + 1 >= total ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next}</PrimaryButton>
        )}
      </div>
    </GameShell>
  );
}
