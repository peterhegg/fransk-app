import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { logDailyAnswer, logGameSession } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, GameStart, ResultScreen, Instruction, PrimaryButton, GhostButton, SpeakableWord, FeedbackIcon,
  useGameRecord, useGameClock, useFeedbackEffects, formatScore,
  BUTTON_TEXT, FEEDBACK_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import {
  listLevels, buildQuestions, maxDigits, pressDigit, pressDelete, isCorrect, horTalletScore, recordMode, splitRecordMode,
  ROUND_SECONDS, MODES, TOUR_LEVEL,
} from "./horTalletLogic.js";
import { recordSubtitle } from "./spillALogic.js";
import { ListenControls, useListenLock } from "./listenKit.jsx";
import { restartable } from "./speakAgain.js";
import "../styles/spill-nye.css";
import "../styles/spill-tall.css";

// Local wording until the shared text file gets these (see the report).
const TEXT = {
  title: "Hør tallet",
  instruction: "Hør tallet og tast det inn.",
  modeNumbers: "10 tall",
  modeSeconds: "60 sekunder",
  chooseNumbers: "Velg tall",
  levelTour: "TdF-tall",
  keypad: "Talltastatur",
  deleteKey: "Slett",
  okKey: "OK",
  typed: (v) => (v ? `Du har tastet ${v}` : "Ingenting tastet ennå"),
  timeUp: "Tid ute!",
  noMistakes: "Ingen feil. Flott!",
  missed: "Tall du bommet på",
  secondsLeft: (n) => `${n} sekunder igjen`,
};
const LISTEN_TEXT = { hear: "Hør tallet", slow: "Sakte", slowAria: "Hør tallet sakte", listenFirst: "Lytt først." };

const RIGHT_MS = 900;            // «10 tall»: pause after a right answer
const RIGHT_TIMED_MS = 400;      // «60 sekunder»: as Tidspress
const WRONG_TIMED_MS = 1000;     // «60 sekunder»: the right number stays 1 s
const REPLAY_MS = 600;           // «10 tall»: after a wrong answer the number is read again
const WARN_SECONDS = 10;
const DIGIT_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

// One question: the number is read when it appears, the keypad stays locked until it has been played, then the
// digits are typed and «OK» answers. Reusable by other games (Tour-spurt) as it only talks to its parent through props.
export function NumberQuestion({ q, number, timed, isLast, digits = 3, speak, speaking, onAnswer, onNext, wrongMs = WRONG_TIMED_MS, rightMs = RIGHT_TIMED_MS, showInstruction = true }) {
  const { say, rate, animate, ready, speakingRef } = useListenLock({ speak, speaking, text: q.text });
  const [typed, setTyped] = useState("");
  const [picked, setPicked] = useState(null);          // { ok } once answered
  const nextRef = useRef(onNext);
  useEffect(() => { nextRef.current = onNext; });

  useFeedbackEffects(picked ? (picked.ok ? "correct" : "wrong") : null, number);

  useEffect(() => {
    if (!picked) return undefined;
    let id;
    if (picked.ok) id = setTimeout(() => nextRef.current(), timed ? rightMs : RIGHT_MS);
    else if (timed) id = setTimeout(() => nextRef.current(), wrongMs);
    else id = setTimeout(() => { if (!speakingRef.current) say?.(q.text, rate); }, REPLAY_MS);
    return () => clearTimeout(id);
  }, [picked, timed, say, q.text, rate, rightMs, wrongMs, speakingRef]);

  const open = ready && !picked;
  const type = (digit) => { if (open) setTyped(t => pressDigit(t, digit, digits)); };
  const erase = () => { if (open) setTyped(t => pressDelete(t)); };
  const submit = () => {
    if (!open || !typed) return;
    const ok = isCorrect(typed, q.value);
    setPicked({ ok });
    onAnswer(ok, q, typed);
  };

  // A keyboard works too (desktop). A focused button keeps its own Enter.
  const latest = useRef({});
  latest.current = { type, erase, submit };
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) latest.current.type(e.key);
      else if (e.key === "Backspace") latest.current.erase();
      else if (e.key === "Enter" && !e.target?.closest?.("button")) latest.current.submit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const state = picked ? (picked.ok ? "correct" : "wrong") : "idle";
  const keyState = picked ? "done" : ready ? undefined : "locked";
  const showReveal = !!picked;
  const keysShown = !(picked && !picked.ok);

  return (
    <>
      {showInstruction && <Instruction>{TEXT.instruction}</Instruction>}
      <ListenControls say={say} text={q.text} rate={rate} ready={ready} picked={picked} speaking={speaking} animate={animate} labels={LISTEN_TEXT} />

      <div className={`ht-answer ${animate ? (state === "correct" ? "fb-anim-correct" : state === "wrong" ? "fb-anim-wrong" : "") : ""}`}
        data-state={state} role="status" aria-label={TEXT.typed(typed)}>
        <div className="ht-digits-row">
          {picked && <FeedbackIcon kind={state} size={26} />}
          <span className="ht-digits" data-empty={typed ? "false" : "true"} data-digits>{typed || "?"}</span>
        </div>
        {showReveal && (
          <div className="ht-reveal" data-reveal>
            {!picked.ok && <div className="ht-correct-line"><span>{FEEDBACK_TEXT.correctAnswer}</span> <strong data-right-number>{q.value}</strong></div>}
            {q.written && <SpeakableWord text={q.text} speak={say} rate={rate} lang={langCode} iconSize={18}>{q.written}</SpeakableWord>}
            {q.word && <SpeakableWord text={q.word} speak={say} rate={rate} lang={langCode} iconSize={18}>{q.word}</SpeakableWord>}
            {q.help && <div className="ht-help" lang="nb">{q.help}</div>}
          </div>
        )}
      </div>

      {/* The keypad sits low, in thumb reach. After a wrong answer there is no second try, so the keypad steps aside:
          the right number and how it is written get the room, and in «10 tall» «Neste» takes the bottom of the screen. */}
      <div aria-hidden="true" style={{ flex: 1 }} />
      {keysShown && <div className="ht-keys" role="group" aria-label={TEXT.keypad}>
        {DIGIT_KEYS.map(d => (
          <button key={d} type="button" className="ht-key press" data-key={d} data-state={keyState} aria-disabled={!open} onClick={() => type(d)}>{d}</button>
        ))}
        <button type="button" className="ht-key press" data-key="delete" data-state={keyState} aria-disabled={!open || !typed} aria-label={TEXT.deleteKey} onClick={erase}>⌫</button>
        <button type="button" className="ht-key press" data-key="0" data-state={keyState} aria-disabled={!open} onClick={() => type("0")}>0</button>
        <button type="button" className="ht-key press" data-key="ok" data-kind="ok" data-state={keyState} data-ready={open && !!typed ? "true" : "false"}
          aria-disabled={!open || !typed} onClick={submit}>{TEXT.okKey}</button>
      </div>}
      {/* Fixed slot under the keypad: «Neste» after a wrong answer, always in the same place. */}
      <div className="lj-next-slot">
        {picked && !picked.ok && !timed && (
          <PrimaryButton onClick={onNext}>{isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next}</PrimaryButton>
        )}
      </div>
    </>
  );
}

// The numbers that went wrong, each one can be heard.
function MissedList({ title, entries, speak }) {
  if (!entries.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul data-list="missed">
        {entries.map(e => (
          <li key={e.key}>
            <span className="ht-miss-n">{e.value}</span>
            <SpeakableWord text={e.text} speak={speak} lang={langCode} className="ht-miss-word">{e.written ?? e.text}</SpeakableWord>
          </li>
        ))}
      </ul>
    </>
  );
}

function HorTalletRound({ level, mode, ranges, shell, speak, speaking, onDone, onGameComplete }) {
  const timed = mode === "seconds60";
  const [questions] = useState(() => buildQuestions(level, mode, { ranges }).questions);
  const digits = maxDigits(level);
  const total = timed ? null : questions.length;
  const [n, setN] = useState(0);                       // questions finished
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [stats, setStats] = useState({ correct: 0, answered: 0 });
  const statsRef = useRef({ correct: 0, answered: 0, missed: [] });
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
    onDone({ correct: s.correct, answered: s.answered, wrong: s.answered - s.correct, missed: s.missed, seconds: elapsedRef.current, timed });
  }, [onDone, onGameComplete, timed]);

  useEffect(() => { if (timed && timeLeft === 0) finish(); }, [timed, timeLeft, finish]);

  const onAnswer = (ok, q) => {
    const s = statsRef.current;
    statsRef.current = {
      correct: s.correct + (ok ? 1 : 0), answered: s.answered + 1,
      missed: !ok && !s.missed.some(m => m.key === q.key) ? [...s.missed, q] : s.missed,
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
      <NumberQuestion key={n} q={q} number={n} timed={timed} isLast={!timed && n + 1 >= total} digits={digits}
        speak={speak} speaking={speaking} onAnswer={onAnswer} onNext={onNext} />
    </GameShell>
  );
}

export default function HorTalletScreen({ onBack, speak: appSpeak, speaking, screen, showWords, onNav, onGameComplete, ranges: rangesProp, tourNumbers: tourProp }) {
  const speak = useMemo(() => restartable(appSpeak), [appSpeak]);
  const lang = getActiveLang();
  const ranges = rangesProp ?? lang.numberRanges;
  const tourNumbers = tourProp ?? lang.tourNumbers;
  const levels = useMemo(() => listLevels(ranges, tourNumbers), [ranges, tourNumbers]);
  const g = useGameRecord("hortallet", { modes: [recordMode(levels[0]?.id, MODES[0])] });
  const [stats, setStats] = useState(null);
  const { levelId, mode } = splitRecordMode(g.mode);
  const level = levels.find(l => l.id === levelId) ?? levels[0];

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: TEXT.title, icon: "🔢", onBack, bottomNav };

  if (g.phase === "start") {
    const modes = [
      { id: MODES[0], label: TEXT.modeNumbers },
      { id: MODES[1], label: TEXT.modeSeconds },
    ];
    return (
      <GameShell {...shell} key="start" confirmExit={false}>
        <GameStart instruction={TEXT.instruction} modes={modes} mode={mode}
          onMode={(m) => g.setMode(recordMode(level.id, m))} record={g.record} onStart={g.start}>
          <p className="ht-levels-title" id="ht-levels-title">{TEXT.chooseNumbers}</p>
          <div className="ht-levels" role="radiogroup" aria-labelledby="ht-levels-title">
            {levels.map(l => (
              <button key={l.id} type="button" role="radio" aria-checked={l.id === level.id} className="ht-level press" data-level={l.id}
                data-tour={l.id === TOUR_LEVEL ? "true" : undefined} onClick={() => g.setMode(recordMode(l.id, mode))}>
                {l.label ?? TEXT.levelTour}
              </button>
            ))}
          </div>
        </GameStart>
      </GameShell>
    );
  }

  if (g.phase === "result" && stats) {
    const resultStats = [
      { label: RESULT_TEXT.correct, value: stats.correct, tone: "success" },
      { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" },
      ...(stats.timed ? [] : [{ label: GAME_TEXT.time, value: formatScore(stats.seconds, "seconds"), tone: "accent" }]),
    ];
    return (
      <GameShell {...shell} key="result" confirmExit={false}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon={g.result?.isRecord ? "🏆" : "🔢"} title={stats.timed ? TEXT.timeUp : undefined}
            record={g.result} subtitle={recordSubtitle(g.result)} stats={resultStats}>
            {/* The buttons come before the list, so they stay in reach when the list is long. */}
            <div className="sn-actions">
              <PrimaryButton reveal onClick={g.again}>{BUTTON_TEXT.playAgain}</PrimaryButton>
              <GhostButton onClick={() => onNav("home")}>{GAME_TEXT.home}</GhostButton>
            </div>
            <div className="lj-missed" data-missed={stats.missed.length}>
              {stats.missed.length === 0 && <p>{TEXT.noMistakes}</p>}
              <MissedList title={TEXT.missed} entries={stats.missed} speak={speak} />
            </div>
          </ResultScreen>
        </div>
      </GameShell>
    );
  }

  return (
    <HorTalletRound key={g.round} level={level} mode={mode} ranges={ranges} shell={shell} speak={speak} speaking={speaking}
      onGameComplete={onGameComplete}
      onDone={(s) => { setStats(s); g.finish(horTalletScore(s.correct)); }} />
  );
}

