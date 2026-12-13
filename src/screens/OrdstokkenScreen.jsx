import { useState } from "react";
import { shuffle, logGameSession, logSentenceAnswer } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import BottomNav from "../components/BottomNav.jsx";
import { NAV_H } from "../components/GameUI.jsx";
import { langCode } from "../content.js";
import {
  ExerciseFrame, PromptCard, EmptyState, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, GhostButton,
  instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, GAME_TEXT,
} from "../components/frame/index.js";
import "../styles/skrive.css";
import { capitalise, germanNouns, isGermanNoun } from "./german-nouns.js";

const ROUNDS = 10;
const MIN_LEN = 4;
const MAX_LEN = 11;

function getBase(fr, lang) {
  return fr.replace(lang.articlePattern, "").trim();
}

function eligible(word, lang) {
  const base = getBase(word.fr, lang);
  return (
    !base.includes(" ") && !base.includes("/") &&
    base.length >= MIN_LEN && base.length <= MAX_LEN &&
    lang.wordLetterPattern.test(base.toLowerCase())
  );
}

function scramble(word) {
  const letters = word.split("");
  let result;
  let tries = 0;
  do {
    result = shuffle([...letters]);
    tries++;
  } while (result.join("") === word && tries < 20);
  return result;
}

function buildRounds(words, lang) {
  const pool = words.filter(w => eligible(w, lang));
  if (pool.length < 3) return null;
  const chosen = shuffle(pool).slice(0, ROUNDS);
  const nouns = lang.capitalizeNouns
    ? germanNouns([...words, ...Object.values(lang.staticVocab).filter(Array.isArray).flat()])
    : null;
  return chosen.map((w, i) => {
    const stored = getBase(w.fr, lang);
    const base = nouns && isGermanNoun(w, nouns) ? capitalise(stored) : stored;
    return {
      id: i,
      word: { ...w, fr: w.fr.replace(stored, base) },
      base,
      letters: scramble(base).map((ch, j) => ({ id: `${i}-${j}`, ch })),
    };
  });
}

export default function OrdstokkenScreen({ words, grammarWords, onBack, speak, speaking, screen, showWords, onNav }) {
  const lang = getActiveLang();
  const allWords = [...words, ...(grammarWords || [])];
  const [rounds] = useState(() => buildRounds(allWords, lang));
  const [idx, setIdx] = useState(0);
  const [placed, setPlaced] = useState([]); // letter ids in order
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [shake, setShake] = useState(false);

  const current = rounds ? rounds[idx] : null;

  const handlePlace = (letter) => {
    if (checked) return;
    setPlaced(p => [...p, letter.id]);
  };

  const handleRemove = (letterId) => {
    if (checked) return;
    setPlaced(p => p.filter(id => id !== letterId));
  };

  const handleCheck = () => {
    if (checked || placed.length !== current.base.length) return;
    const built = placed.map(id => current.letters.find(l => l.id === id)?.ch || "").join("");
    const correct = built.toLowerCase() === current.base.toLowerCase();
    setIsCorrect(correct);
    setChecked(true);
    if (correct) {
      setScore(s => s + 1);
      speak(current.word.fr, 0.8);
      logSentenceAnswer();
    } else {
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= rounds.length) {
      logGameSession(rounds.length);
      setDone(true);
    } else {
      setIdx(i => i + 1);
      // Reset in the same render, so feedback never shows the next word.
      setPlaced([]);
      setChecked(false);
      setIsCorrect(false);
    }
  };

  const handleSkip = () => {
    setIsCorrect(false);
    setChecked(true);
    speak(current.word.fr, 0.8);
  };

  const restart = () => {
    // re-shuffle same rounds
    setIdx(0);
    setScore(0);
    setPlaced([]);
    setChecked(false);
    setIsCorrect(false);
    setDone(false);
  };

  const nav = (
    <>
      <div aria-hidden="true" style={{ flexShrink: 0, height: `calc(${NAV_H}px + env(safe-area-inset-bottom, 0px))` }} />
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </>
  );
  const frameProps = { title: "Ordstokken", icon: "🔤", onBack, bottomNav: nav };

  if (!rounds) {
    return (
      <ExerciseFrame {...frameProps} primary={null}>
        <EmptyState icon="🔤" message="Trenger flere gloser. Øv mer gloser for å låse opp Ordstokken." />
        <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
      </ExerciseFrame>
    );
  }

  if (done) {
    const pct = Math.round((score / rounds.length) * 100);
    return (
      <ExerciseFrame {...frameProps} confirmExit={false} progress={{ done: rounds.length, total: rounds.length }}>
        <ResultScreen
          icon={pct >= 80 ? "🏆" : pct >= 50 ? "🔤" : "📝"}
          title={pct >= 80 ? "Ordstokkmester!" : pct >= 50 ? "Bra stava!" : "Øv mer på stavemåten!"}
          stats={[
            { label: RESULT_TEXT.correct, value: score, tone: "success" },
            { label: "Totalt", value: rounds.length, tone: "accent" },
            { label: GAME_TEXT.percent, value: `${pct}%`, tone: "neutral" },
          ]}
          primary={{ label: BUTTON_TEXT.playAgain, onClick: restart }}
          secondary={{ label: GAME_TEXT.home, onClick: onBack }}
        />
      </ExerciseFrame>
    );
  }

  const placedLetters = placed.map(id => current.letters.find(l => l.id === id)).filter(Boolean);
  const answered = idx + (checked ? 1 : 0);
  const primary = checked
    ? { label: idx + 1 >= rounds.length ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: handleNext }
    : { label: BUTTON_TEXT.check, onClick: handleCheck, disabled: placed.length !== current.base.length };
  const tone = isCorrect ? "correct" : "wrong";

  return (
    <ExerciseFrame {...frameProps} progress={{ done: answered, total: rounds.length }} answered={answered} primary={primary}
      right={<span style={{ fontSize: 13, color: "var(--color-success)", fontFamily: "var(--font-body)", fontWeight: 600 }}>{score}/{rounds.length}</span>}
      instruction={instruction("spellWordIn", lang.label.toLowerCase())}>
      <style>{`
        @keyframes shake {
          0%,100%{transform:translateX(0)}
          20%{transform:translateX(-6px)}
          40%{transform:translateX(6px)}
          60%{transform:translateX(-4px)}
          80%{transform:translateX(4px)}
        }
      `}</style>

      <div className="skrive-fill">
        {/* Clue card */}
        <PromptCard>
          <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--font-size-2xl)", fontWeight: 500, color: "var(--text)" }}>
            {current?.word.no.split("/")[0].trim()}
          </div>
          {current?.word.p && (
            <div style={{ fontSize: 13, color: "var(--text-subtle)", fontFamily: "var(--font-body)", marginTop: 6, fontStyle: "italic" }}>
              Uttale: /{current.word.p}/
            </div>
          )}
        </PromptCard>

        {/* Answer zone, anchored low together with the letters for thumb reach */}
        <div className="skrive-low">
          <div lang={langCode} style={{
            width: "100%",
            minHeight: 60,
            borderRadius: "var(--radius-card)",
            border: `2px solid ${checked ? `var(--fb-${tone}-border)` : "var(--border)"}`,
            background: checked ? `var(--fb-${tone}-bg)` : "var(--surface)",
            padding: "10px 12px",
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
            transition: "border-color 0.2s, background 0.2s",
            animation: shake ? "shake 0.4s ease" : "none",
          }}>
            {placedLetters.length === 0 && !checked && (
              <span lang="no" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontStyle: "italic" }}>Trykk bokstaver nedenfor…</span>
            )}
            {placedLetters.map(letter => (
              <button
                key={letter.id}
                onClick={() => handleRemove(letter.id)}
                style={{
                  width: 44, height: 48, borderRadius: 8, border: "none",
                  background: checked ? `var(--fb-${tone}-bg)` : "var(--accent-bg)",
                  color: checked ? `var(--fb-${tone})` : "var(--cream)",
                  fontSize: "var(--font-size-xl)", fontFamily: "var(--font-body)", fontWeight: 700,
                  cursor: checked ? "default" : "pointer",
                }}
              >
                {letter.ch}
              </button>
            ))}
          </div>

          {checked && (
            <FeedbackBox kind={tone} effectKey={idx}>
              {isCorrect ? (
                <SpeakableWord text={current.word.fr} speak={speak} />
              ) : (
                <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>
                  <SpeakableWord text={current.word.fr} speak={speak} />
                </AnswerLine>
              )}
            </FeedbackBox>
          )}

          {/* Letter tiles */}
          <div lang={langCode} style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            {current.letters.map(letter => (
              <button
                key={letter.id}
                data-bank-letter
                onClick={() => handlePlace(letter)}
                disabled={placed.includes(letter.id)}
                style={{
                  // Used letters keep their slot so the others do not move.
                  visibility: placed.includes(letter.id) ? "hidden" : "visible",
                  width: 44, height: 48, borderRadius: 10,
                  border: "2px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--text)",
                  fontSize: "var(--font-size-xl)", fontFamily: "var(--font-body)", fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.12s ease",
                }}
              >
                {letter.ch}
              </button>
            ))}
          </div>

          {!checked && (
            <div style={{ display: "flex", gap: 10, width: "100%" }}>
              <GhostButton onClick={() => setPlaced([])}>Tøm</GhostButton>
              <GhostButton onClick={handleSkip}>Gi opp</GhostButton>
            </div>
          )}
        </div>
      </div>
    </ExerciseFrame>
  );
}
