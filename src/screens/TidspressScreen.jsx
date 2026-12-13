import { useState, useEffect, useMemo, useRef } from "react";
import { shuffle, logGameSession } from "../utils.jsx";
import { langCode } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, GameStart, ResultScreen, NotEnoughWords, Instruction, PromptCard, PromptText, FeedbackIcon, effectPrefs,
  useGameRecord, useFeedbackEffects, instruction, BUTTON_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import {
  firstMeaning, tidspressPool, tidspressOptions, tidspressPoints, recordSubtitle, TIDSPRESS_MIN_WORDS, STREAK_FOR_BONUS,
} from "./spillALogic.js";

const DURATION = 60;
const RIGHT_MS = 400;
const WRONG_MS = 1000; // the right answer stays visible after a mistake (Peter, decision 10)
const WARN_SECONDS = 10;

const LOOK = {
  idle: { bg: "var(--surface-solid)", bd: "var(--border)", fg: "var(--text)" },
  correct: { bg: "var(--fb-correct-bg)", bd: "var(--fb-correct-border)", fg: "var(--fb-correct)" },
  wrong: { bg: "var(--fb-wrong-bg)", bd: "var(--fb-wrong-border)", fg: "var(--fb-wrong)" },
};

function TidspressRound({ words, shell, onDone }) {
  const [bank] = useState(() => tidspressPool(words));
  const [queue] = useState(() => shuffle(bank));
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [picked, setPicked] = useState(null); // { opt, ok } while the answer is shown
  const [animate] = useState(() => effectPrefs().animation);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const timers = useRef(new Set());

  const card = queue[idx % queue.length];
  const correct = firstMeaning(card.fr);
  const options = useMemo(() => tidspressOptions(card, bank), [card, bank]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setTimeLeft(t => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (timeLeft > 0 || finishedRef.current) return;
    finishedRef.current = true;
    logGameSession(answered);
    onDone({ score, answered, wrong });
  }, [timeLeft, score, answered, wrong, onDone]);

  useFeedbackEffects(picked ? (picked.ok ? "correct" : "wrong") : null, answered);

  const answer = (opt) => {
    if (lockedRef.current || timeLeft === 0) return;
    lockedRef.current = true;
    const ok = opt === correct;
    setPicked({ opt, ok });
    setAnswered(a => a + 1);
    if (ok) {
      const next = streak + 1;
      setStreak(next);
      setScore(s => s + tidspressPoints(next));
    } else {
      setStreak(0);
      setWrong(w => w + 1);
    }
    const id = setTimeout(() => {
      timers.current.delete(id);
      setPicked(null);
      setIdx(i => i + 1);
      lockedRef.current = false;
    }, ok ? RIGHT_MS : WRONG_MS);
    timers.current.add(id);
  };

  const urgent = timeLeft <= WARN_SECONDS;
  return (
    <GameShell {...shell} key="play" progress={{ done: timeLeft, total: DURATION }} answered={answered}
      right={
        <span style={{ display: "flex", gap: 10, alignItems: "baseline", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {streak >= 3 && <span style={{ fontSize: "var(--ex-small-size)", color: "var(--color-streak)", fontWeight: 700 }} aria-label={`${streak} på rad`}>🔥 {streak}</span>}
          <span style={{ fontSize: 22, fontWeight: 700, color: urgent ? "var(--fb-wrong)" : "var(--text)", minWidth: 28, textAlign: "right" }} aria-label={`${timeLeft} sekunder igjen`}>{timeLeft}</span>
        </span>
      }>
      <div style={{ display: "flex", gap: 14, alignItems: "baseline", justifyContent: "center" }}>
        <span style={{ fontFamily: "var(--font-display)", fontSize: 34, fontWeight: 500, color: "var(--text)", fontVariantNumeric: "tabular-nums" }} aria-label={`${score} ${GAME_TEXT.points.toLowerCase()}`}>{score}</span>
        <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{answered} svar</span>
        {streak >= STREAK_FOR_BONUS && <span style={{ fontSize: "var(--ex-small-size)", color: "var(--color-streak)", fontWeight: 700 }}>×1,5</span>}
      </div>
      <Instruction>{instruction("timedChoose")}</Instruction>
      <PromptCard>
        <PromptText lang="nb">{firstMeaning(card.no)}</PromptText>
      </PromptCard>
      {/* Answers sit low, in thumb reach. */}
      <div aria-hidden="true" style={{ flex: 1 }} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
        {options.map(opt => {
          const isPicked = picked?.opt === opt;
          const state = !picked ? "idle" : isPicked ? (picked.ok ? "correct" : "wrong") : (!picked.ok && opt === correct ? "correct" : "idle");
          const dim = picked && state === "idle";
          const look = LOOK[state];
          return (
            <button key={opt} type="button" lang={langCode} onClick={() => answer(opt)} data-state={state}
              className={`ex-option press ${state === "correct" && animate ? "fb-anim-correct" : state === "wrong" && animate ? "fb-anim-wrong" : ""}`}
              style={{
                borderWidth: 2, borderStyle: "solid", borderColor: look.bd, background: look.bg, color: look.fg, fontWeight: 600,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: dim ? 0.5 : 1,
              }}>
              {state !== "idle" && <FeedbackIcon kind={state} size={20} />}
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}

export default function TidspressScreen({ words, onBack, screen, showWords, onNav }) {
  const g = useGameRecord("tidspress");
  const [stats, setStats] = useState(null);
  const available = tidspressPool(words).length;

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: "Tidspress", icon: "⚡", onBack, bottomNav };

  if (available < TIDSPRESS_MIN_WORDS) {
    return (
      <GameShell {...shell} key="empty" confirmExit={false}>
        <NotEnoughWords icon="⚡" have={available} need={TIDSPRESS_MIN_WORDS} onBack={onBack} />
      </GameShell>
    );
  }

  if (g.phase === "start") {
    return (
      <GameShell {...shell} key="start" confirmExit={false}>
        <GameStart icon="⚡" title="Tidspress" instruction={instruction("timedChoose")} record={g.record} onStart={g.start}>
          <p style={{ margin: 0, fontSize: "var(--ex-body-size)", color: "var(--text-muted)", lineHeight: "var(--ex-line)" }}>
            {STREAK_FOR_BONUS} riktige på rad gir 1,5× poeng.
          </p>
        </GameStart>
      </GameShell>
    );
  }

  if (g.phase === "result" && stats) {
    return (
      <GameShell {...shell} key="result" confirmExit={false}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon={g.result?.isRecord ? "🏆" : "⏱️"} title="Tid ute!" record={g.result} subtitle={recordSubtitle(g.result)}
            stats={[
              { label: GAME_TEXT.points, value: stats.score, tone: "accent" },
              { label: RESULT_TEXT.correct, value: stats.answered - stats.wrong, tone: "success" },
              { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" },
            ]}
            primary={{ label: BUTTON_TEXT.playAgain, onClick: g.again }}
            secondary={{ label: GAME_TEXT.home, onClick: () => onNav("home") }} />
        </div>
      </GameShell>
    );
  }

  return (
    <TidspressRound key={g.round} words={words} shell={shell}
      onDone={(s) => { setStats(s); g.finish(s.score); }} />
  );
}
