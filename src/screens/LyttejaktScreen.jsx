import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { logDailyAnswer, logGameSession } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import { loadListeningSpeed, listeningRate } from "../tts.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, GameStart, ResultScreen, NotEnoughWords, Instruction, FeedbackBox, AnswerLine, PrimaryButton, SpeakableWord,
  FeedbackIcon, GhostButton, effectPrefs, useGameRecord, useGameClock, useFeedbackEffects, formatScore,
  BUTTON_TEXT, FEEDBACK_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import {
  lyttejaktPool, buildQuestions, lyttejaktScore, LYTTEJAKT_MIN_WORDS, ROUND_WORDS, ROUND_SECONDS, MODES,
} from "./lyttejaktLogic.js";
import { recordSubtitle } from "./spillALogic.js";
import { restartable } from "./speakAgain.js";
import "../styles/spill-nye.css";

// Local wording until the shared text file gets these (see the report).
const TEXT = {
  title: "Lyttejakt",
  instruction: "Hør ordet og trykk riktig skrivemåte.",
  modeWords: "10 ord",
  modeSeconds: "60 sekunder",
  fewWords: (n) => `Bare ${n} ord i banken`,
  listenFirst: "Lytt først.",
  hear: "Hør ordet",
  slow: "Sakte",
  slowAria: "Hør ordet sakte",
  options: "Velg skrivemåte",
  timeUp: "Tid ute!",
  noMistakes: "Ingen feil. Flott!",
  rightWords: "Riktige ord",
  secondsLeft: (n) => `${n} sekunder igjen`,
};

const SLOW_RATE = 0.5;
const RIGHT_MS = 900;            // «10 ord»: pause after a right answer
const RIGHT_TIMED_MS = 400;      // «60 sekunder»: as Tidspress
const WRONG_TIMED_MS = 1000;     // «60 sekunder»: the right word stays 1 s
const REPLAY_MS = 600;           // «10 ord»: after a wrong answer the word is read again
const START_GRACE_MS = 900;      // no voice started within this: do not keep the buttons locked
const MAX_LOCK_MS = 6000;        // never keep the buttons locked longer than this
const WARN_SECONDS = 10;

function SpeakerIcon({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" />
    </svg>
  );
}

function SlowIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9.5 3h5" />
    </svg>
  );
}

// One question: the word is read when it appears, the four buttons stay locked until it has been played,
// then one tap answers. Reusable by other games (Tour-spurt) as it only talks to its parent through props.
export function ListenQuestion({ q, number, timed, isLast, speak: appSpeak, speaking, onAnswer, onNext }) {
  // A tap on «Hør ordet» or «Sakte» plays the word, or plays it again; it never stops the sound.
  const speak = useMemo(() => restartable(appSpeak), [appSpeak]);
  const [picked, setPicked] = useState(null);   // { key, ok } once answered
  const [ready, setReady] = useState(false);
  const [normalRate] = useState(() => listeningRate(loadListeningSpeed()));
  const [animate] = useState(() => effectPrefs().animation);
  const autoPlayed = useRef(false);
  const heard = useRef(false);                  // the voice was seen talking for this word
  const speakingRef = useRef(speaking);
  const nextRef = useRef(onNext);
  useEffect(() => { speakingRef.current = speaking; nextRef.current = onNext; });

  // The word is read once when the question appears. The ref keeps StrictMode's second run from stopping it.
  useEffect(() => {
    if (autoPlayed.current) return;
    autoPlayed.current = true;
    speak?.(q.text, normalRate);
  }, [speak, q.text, normalRate]);

  // Locked until the word has been played. If no voice ever starts (no speech support), unlock anyway.
  useEffect(() => {
    if (speaking) heard.current = true;
    else if (heard.current) setReady(true);
  }, [speaking]);
  useEffect(() => {
    const quick = setTimeout(() => { if (!heard.current) setReady(true); }, START_GRACE_MS);
    const cap = setTimeout(() => setReady(true), MAX_LOCK_MS);
    return () => { clearTimeout(quick); clearTimeout(cap); };
  }, []);

  useFeedbackEffects(picked ? (picked.ok ? "correct" : "wrong") : null, number);

  useEffect(() => {
    if (!picked) return undefined;
    let id;
    if (picked.ok) id = setTimeout(() => nextRef.current(), timed ? RIGHT_TIMED_MS : RIGHT_MS);
    else if (timed) id = setTimeout(() => nextRef.current(), WRONG_TIMED_MS);
    else id = setTimeout(() => { if (!speakingRef.current) speak?.(q.text, normalRate); }, REPLAY_MS);
    return () => clearTimeout(id);
  }, [picked, timed, speak, q.text, normalRate]);

  const choose = (opt) => {
    if (!ready || picked) return;
    setPicked({ key: opt.key, ok: opt.correct });
    onAnswer(opt.correct, q);
  };

  return (
    <>
      <Instruction>{TEXT.instruction}</Instruction>
      <div className="lj-stage">
        <div className="lj-controls">
          <button type="button" className="lj-play press" data-playing={speaking ? "true" : "false"} data-animate={animate ? "true" : "false"} aria-label={TEXT.hear} onClick={() => speak?.(q.text, normalRate)}>
            <SpeakerIcon />
          </button>
          <button type="button" className="lj-slow press" aria-label={TEXT.slowAria} onClick={() => speak?.(q.text, SLOW_RATE)}>
            <SlowIcon /><span>{TEXT.slow}</span>
          </button>
        </div>
        <div className="lj-status" aria-live="polite">{ready || picked ? "" : TEXT.listenFirst}</div>
      </div>

      {/* Answers sit low, in thumb reach; the right word shows just above them. */}
      <div aria-hidden="true" style={{ flex: 1 }} />
      {picked && !picked.ok && !timed && (
        <FeedbackBox kind="wrong" effectKey={number} silent style={{ padding: "10px 16px" }}>
          <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>
            <SpeakableWord text={q.text} speak={speak} lang={langCode}>{q.shown}</SpeakableWord>
          </AnswerLine>
          <div lang="nb">{q.meaning}</div>
        </FeedbackBox>
      )}
      <div className="lj-options" role="group" aria-label={TEXT.options}>
        {q.options.map(opt => {
          const state = picked
            ? (opt.correct ? "correct" : picked.key === opt.key ? "wrong" : "dim")
            : ready ? "idle" : "locked";
          const anim = animate ? (state === "correct" ? "fb-anim-correct" : state === "wrong" ? "fb-anim-wrong" : "") : "";
          // Once the answer is given, every word can be heard (before that, the sound would give the answer away).
          if (picked) {
            return (
              <div key={opt.key} className={`lj-opt ${anim}`} data-state={state} data-correct={opt.correct ? "true" : "false"}>
                {(state === "correct" || state === "wrong") && <span className="lj-state-icon"><FeedbackIcon kind={state} size={20} /></span>}
                <SpeakableWord text={opt.text} speak={speak} rate={normalRate} lang={langCode} className="lj-opt-speak" iconSize={18}>{opt.shown}</SpeakableWord>
              </div>
            );
          }
          return (
            <button key={opt.key} type="button" lang={langCode} className="lj-opt press" data-state={state} data-correct={opt.correct ? "true" : "false"}
              aria-disabled={state === "locked"} onClick={() => choose(opt)}>
              <span>{opt.shown}</span>
            </button>
          );
        })}
      </div>
      {/* Fixed slot under the answers: «Neste» after a wrong answer, always in the same place. */}
      <div className="lj-next-slot">
        {picked && !picked.ok && !timed && (
          <PrimaryButton onClick={onNext}>{isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next}</PrimaryButton>
        )}
      </div>
    </>
  );
}

// Words of the round, each one can be heard.
function WordList({ title, words, speak, kind }) {
  if (!words.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul data-list={kind}>
        {words.map(e => (
          <li key={e.key}>
            <SpeakableWord text={e.text} speak={speak} lang={langCode}>{e.shown}</SpeakableWord>
            <span lang="nb">{e.meaning}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function LyttejaktRound({ pool, mode, shell, speak, speaking, onDone, onGameComplete }) {
  const timed = mode === "seconds60";
  const [questions] = useState(() => buildQuestions(pool, mode).questions);
  const total = timed ? null : questions.length;
  const [n, setN] = useState(0);                       // questions finished
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [stats, setStats] = useState({ correct: 0, answered: 0 });
  const statsRef = useRef({ correct: 0, answered: 0, missed: [], right: [] });
  const elapsedRef = useRef(0);
  const finishedRef = useRef(false);

  // The clocks stand still while the exit dialog is open.
  useGameClock(() => setTimeLeft(t => Math.max(0, t - 1)), timed);
  useGameClock(() => { elapsedRef.current += 1; }, !timed);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const s = statsRef.current;
    logGameSession(s.answered);
    for (let i = 0; i < s.correct; i++) logDailyAnswer("vocab");
    onGameComplete?.();
    const right = s.right.filter(e => !s.missed.some(m => m.key === e.key));
    onDone({ correct: s.correct, answered: s.answered, wrong: s.answered - s.correct, missed: s.missed, right, seconds: elapsedRef.current, timed });
  }, [onDone, onGameComplete, timed]);

  useEffect(() => { if (timed && timeLeft === 0) finish(); }, [timed, timeLeft, finish]);

  const onAnswer = (ok, q) => {
    const s = statsRef.current;
    const has = (list) => list.some(e => e.key === q.entry.key);
    statsRef.current = {
      correct: s.correct + (ok ? 1 : 0), answered: s.answered + 1,
      missed: !ok && !has(s.missed) ? [...s.missed, q.entry] : s.missed,
      right: ok && !has(s.right) ? [...s.right, q.entry] : s.right,
    };
    setStats({ correct: statsRef.current.correct, answered: statsRef.current.answered });
  };
  const onNext = () => {
    if (!timed && n + 1 >= total) { finish(); return; }
    setN(i => i + 1);
  };

  const q = questions[n % questions.length];
  const urgent = timeLeft <= WARN_SECONDS;
  const right = timed ? (
    <span style={{ display: "flex", gap: 10, alignItems: "baseline", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
      <span style={{ fontSize: "var(--ex-small-size)", color: "var(--fb-correct)", fontWeight: 700 }} aria-label={`${stats.correct} ${RESULT_TEXT.correct.toLowerCase()}`}>✓ {stats.correct}</span>
      <span style={{ fontSize: 22, fontWeight: 700, color: urgent ? "var(--fb-wrong)" : "var(--text)", minWidth: 28, textAlign: "right" }} aria-label={TEXT.secondsLeft(timeLeft)}>{timeLeft}</span>
    </span>
  ) : (
    <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{Math.min(n + 1, total)}/{total}</span>
  );

  return (
    <GameShell {...shell} key="play" answered={stats.answered} right={right}
      progress={timed ? { done: timeLeft, total: ROUND_SECONDS } : { done: stats.answered, total }}>
      <ListenQuestion key={n} q={q} number={n} timed={timed} isLast={!timed && n + 1 >= total}
        speak={speak} speaking={speaking} onAnswer={onAnswer} onNext={onNext} />
    </GameShell>
  );
}

export default function LyttejaktScreen({ words, onBack, speak: appSpeak, speaking, screen, showWords, onNav, onGameComplete }) {
  const speak = useMemo(() => restartable(appSpeak), [appSpeak]);
  const lang = getActiveLang();
  const g = useGameRecord("lyttejakt", { modes: MODES });
  const [stats, setStats] = useState(null);
  const pool = useMemo(() => lyttejaktPool(words, lang), [words, lang]);

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: TEXT.title, icon: "🎧", onBack, bottomNav };

  if (pool.length < LYTTEJAKT_MIN_WORDS) {
    return (
      <GameShell {...shell} key="empty" confirmExit={false}>
        <NotEnoughWords icon="🎧" have={pool.length} need={LYTTEJAKT_MIN_WORDS} onBack={onBack} />
      </GameShell>
    );
  }

  if (g.phase === "start") {
    const modes = [
      { id: "words10", label: TEXT.modeWords, sub: pool.length < ROUND_WORDS ? TEXT.fewWords(pool.length) : undefined },
      { id: "seconds60", label: TEXT.modeSeconds },
    ];
    return (
      <GameShell {...shell} key="start" confirmExit={false}>
        <GameStart icon="🎧" title={TEXT.title} instruction={TEXT.instruction} modes={modes} mode={g.mode} onMode={g.setMode}
          record={g.record} onStart={g.start} />
      </GameShell>
    );
  }

  if (g.phase === "result" && stats) {
    const missed = stats.missed;
    const resultStats = [
      { label: RESULT_TEXT.correct, value: stats.correct, tone: "success" },
      { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" },
      ...(stats.timed ? [] : [{ label: GAME_TEXT.time, value: formatScore(stats.seconds, "seconds"), tone: "accent" }]),
    ];
    return (
      <GameShell {...shell} key="result" confirmExit={false}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon={g.result?.isRecord ? "🏆" : "🎧"} title={stats.timed ? TEXT.timeUp : undefined}
            record={g.result} subtitle={recordSubtitle(g.result)} stats={resultStats}>
            {/* The buttons come before the word lists, so they stay in reach when the lists are long. */}
            <div className="sn-actions">
              <PrimaryButton reveal onClick={g.again}>{BUTTON_TEXT.playAgain}</PrimaryButton>
              <GhostButton onClick={() => onNav("home")}>{GAME_TEXT.home}</GhostButton>
            </div>
            <div className="lj-missed" data-missed={missed.length}>
              {missed.length === 0 && <p>{TEXT.noMistakes}</p>}
              <WordList title={RESULT_TEXT.wrongWords} words={missed} speak={speak} kind="missed" />
              <WordList title={TEXT.rightWords} words={stats.right} speak={speak} kind="right" />
            </div>
          </ResultScreen>
        </div>
      </GameShell>
    );
  }

  return (
    <LyttejaktRound key={g.round} pool={pool} mode={g.mode} shell={shell} speak={speak} speaking={speaking}
      onGameComplete={onGameComplete}
      onDone={(s) => { setStats(s); g.finish(lyttejaktScore(s.correct)); }} />
  );
}
