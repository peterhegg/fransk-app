import { useState, useRef } from "react";
import { shuffle, logGameSession } from "../utils.jsx";
import { VOCAB_CAT_MAP } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import { GameShell, EmptyState, ResultScreen, FeedbackBox, SpeakableWord, GhostButton, Instruction, submitScore, instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT } from "../components/frame/index.js";

const MIN_WORDS_PER_CAT = 3;
const WORDS_PER_CAT = 4;
const MAX_CATS = 4;

function getCategory(word) {
  const raw = word.fr.replace(/^(le |la |les |l')/i, "").trim().toLowerCase();
  return VOCAB_CAT_MAP[raw] || VOCAB_CAT_MAP[word.fr.toLowerCase()] || null;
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

const CAT_COLORS = ["#fbbf24", "#818cf8", "#34d399", "#f87171"];

export default function KategorisorteringScreen({ words, grammarWords, onBack, speak, screen, showWords, onNav }) {
  const allWords = [...words, ...(grammarWords || [])];
  const [game, setGame] = useState(() => buildGame(allWords));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState(null); // null | { correct: bool, correctCat: string, chosen: string }
  const [done, setDone] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [record, setRecord] = useState(null);
  const lockedRef = useRef(false);

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: "Kategorisortering", icon: "🗂️", onBack, bottomNav };

  if (!game) {
    return (
      <GameShell {...shell}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 }}>
          <EmptyState icon="📚" message={`Du trenger minst ${MIN_WORDS_PER_CAT * 2} ord fra to ulike kategorier. Øv mer gloser for å låse opp dette spillet.`} />
          <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
        </div>
      </GameShell>
    );
  }

  const { categories, queue } = game;
  const current = queue[idx] || null;
  const total = queue.length;

  const handleAnswer = (cat) => {
    if (lockedRef.current || feedback) return;
    lockedRef.current = true;
    const correct = cat === current.category;
    if (correct) setScore(s => s + 1);
    else setWrong(w => w + 1);
    setFeedback({ correct, correctCat: current.category, chosen: cat });

    setTimeout(() => {
      setFeedback(null);
      lockedRef.current = false;
      if (idx + 1 >= total) {
        logGameSession(total);
        setRecord(submitScore("kategorisortering", null, score + (correct ? 1 : 0)));
        setDone(true);
      } else {
        setIdx(i => i + 1);
      }
    }, 900);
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
              { label: "Prosent", value: `${pct}%`, tone: "accent" },
            ]}
            record={record}
            primary={{ label: BUTTON_TEXT.playAgain, onClick: restart }}
            secondary={{ label: "Hjem", onClick: onBack }} />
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
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 8 }}>
        {categories.map((cat, i) => {
          const color = CAT_COLORS[i % CAT_COLORS.length];
          const isCorrect = feedback && cat === feedback.correctCat;
          const isChosenWrong = feedback && !feedback.correct && cat === feedback.chosen;
          const dimmed = feedback && !isCorrect && !isChosenWrong;
          return (
            <button key={cat} onClick={() => handleAnswer(cat)} className={`ex-option press ${isCorrect ? "fb-anim-correct" : isChosenWrong ? "fb-anim-wrong" : ""}`}
              style={{
                borderWidth: 2, borderStyle: "solid",
                borderColor: isCorrect ? "var(--fb-correct-border)" : isChosenWrong ? "var(--fb-wrong-border)" : color,
                background: isCorrect ? "var(--fb-correct-bg)" : isChosenWrong ? "var(--fb-wrong-bg)" : "var(--surface-solid)",
                color: isCorrect ? "var(--fb-correct)" : isChosenWrong ? "var(--fb-wrong)" : "var(--text)",
                fontWeight: 600, cursor: feedback ? "default" : "pointer", opacity: dimmed ? 0.45 : 1,
              }}>
              {cat}
            </button>
          );
        })}
      </div>

    </GameShell>
  );
}
