import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { logDailyAnswer, logGameSession } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import { loadListeningSpeed, listeningRate } from "../tts.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, GameStart, ResultScreen, NotEnoughWords, Instruction, PrimaryButton, GhostButton, SpeakableWord, FeedbackIcon,
  effectPrefs, useGameRecord, useGameClock, useGameTimeout, useFeedbackEffects, loadRecord, recordKey, formatScore, instruction,
  BUTTON_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import {
  buildStage, missedEntry, stageTime, isRated, validSplits, ghostPosts, TOUR_MIN_WORDS, PENALTY_SECONDS, MODES, GAME_ID,
} from "./tourSpurtLogic.js";
import { lyttejaktPool } from "./lyttejaktLogic.js";
import { recordSubtitle } from "./spillALogic.js";
import { useActionBarMounted } from "../components/frame/chrome.js";
import { restartable } from "./speakAgain.js";
import { markHeard, logTourNumber, wordId } from "../tour/heard.js";
import { ListenQuestion } from "./LyttejaktScreen.jsx";
import { NumberQuestion } from "./HorTalletScreen.jsx";
import Cyclist from "./Cyclist.jsx";
import "../styles/spill-nye.css";
import "../styles/spill-tall.css";

// Local wording until the shared text file gets these (see the report).
const TEXT = {
  title: "Tour-spurt",
  instruction: "Svar riktig for å komme fram til mål.",
  options: "Velg oversettelse",
  modeStage: "Etappe",
  modeStageSub: "På tid, +5 s per feil",
  modeEasy: "Rolig etappe",
  modeEasySub: "Uten klokke",
  you: "Du",
  ghost: "Rekord",
  stripLabel: (done, total, ghost) => `Du har kommet ${done} av ${total} poster${ghost == null ? "" : `. Rekorden var på post ${ghost}`}`,
  timeLabel: (t) => `Tid ${t}`,
  penalty: `+${PENALTY_SECONDS} s`,
  stageDone: "Mål! Etappen er ferdig",
  noMistakes: "Ingen feil. Flott!",
  missed: "Ord og tall du bommet på",
  penaltyNote: (n) => `${n} feil gir +${n * PENALTY_SECONDS} s`,
};

const RIGHT_MS = 500;            // «Etappe»: pause after a right answer
const WRONG_MS = 1500;           // «Etappe»: the right answer stays 1.5 s
const EASY_RIGHT_MS = 900;       // «Rolig etappe»: as the single games
const FLASH_MS = 1500;           // «+5 s» stays next to the clock

// Foreign word → Norwegian: the word is read when it appears (and can be read again by tapping it),
// four Norwegian meanings to pick from. Reusable as it only talks to its parent through props.
export function ChoiceQuestion({ q, number, timed, isLast, speak, onAnswer, onNext, wrongMs = WRONG_MS, rightMs = RIGHT_MS }) {
  const say = useMemo(() => restartable(speak), [speak]);
  const [rate] = useState(() => listeningRate(loadListeningSpeed()));
  const [animate] = useState(() => effectPrefs().animation);
  const [picked, setPicked] = useState(null);          // { key, ok } once answered
  const autoPlayed = useRef(false);
  useEffect(() => {
    if (autoPlayed.current) return;
    autoPlayed.current = true;
    say?.(q.prompt, rate);
  }, [say, q.prompt, rate]);

  useFeedbackEffects(picked ? (picked.ok ? "correct" : "wrong") : null, number);

  // Held while the exit dialog is open, so the next word is not read behind it.
  const wait = !picked ? null : picked.ok ? (timed ? rightMs : EASY_RIGHT_MS) : timed ? wrongMs : null;
  useGameTimeout(onNext, wait);

  const choose = (opt) => {
    if (picked) return;
    setPicked({ key: opt.key, ok: opt.correct });
    onAnswer(opt.correct, q);
  };

  return (
    <>
      <Instruction>{instruction("translateToNorwegian")}</Instruction>
      <div className="ts-prompt">
        <SpeakableWord text={q.prompt} speak={say} rate={rate} lang={langCode} className="ts-prompt-word" iconSize={24}>{q.prompt}</SpeakableWord>
      </div>
      <div aria-hidden="true" style={{ flex: 1 }} />
      <div className="ts-options" role="group" aria-label={TEXT.options}>
        {q.options.map(opt => {
          const state = picked ? (opt.correct ? "correct" : picked.key === opt.key ? "wrong" : "dim") : "idle";
          const anim = animate ? (state === "correct" ? "fb-anim-correct" : state === "wrong" ? "fb-anim-wrong" : "") : "";
          if (picked) {
            return (
              <div key={opt.key} lang="nb" className={`lj-opt ${anim}`} data-state={state} data-correct={opt.correct ? "true" : "false"}>
                {(state === "correct" || state === "wrong") && <span className="lj-state-icon"><FeedbackIcon kind={state} size={20} /></span>}
                <span>{opt.text}</span>
              </div>
            );
          }
          return (
            <button key={opt.key} type="button" lang="nb" className="lj-opt press" data-state={state} data-correct={opt.correct ? "true" : "false"}
              onClick={() => choose(opt)}>
              <span>{opt.text}</span>
            </button>
          );
        })}
      </div>
      <div className="lj-next-slot">
        {picked && !picked.ok && !timed && (
          <PrimaryButton onClick={onNext}>{isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next}</PrimaryButton>
        )}
      </div>
    </>
  );
}

// The route: your rider and, in «Etappe», the ghost of your best stage. One post per task; the ghost stands where
// the record run was at the same time. Words carry the meaning; colour is only a help.
function RouteStrip({ done, total, ghost, animate }) {
  const you = total ? done / total : 0;
  const posts = Array.from({ length: total + 1 }, (_, i) => i);
  const track = (fraction, children) => (
    <div className="ts-track" style={{ "--ts-f": fraction }}>
      <span className="ts-line" />
      {posts.map(i => <i key={i} className="ts-post" style={{ left: `${(i / Math.max(1, total)) * 100}%` }} />)}
      {children}
    </div>
  );
  return (
    <div className="ts-strip" role="img" aria-label={TEXT.stripLabel(done, total, ghost == null ? null : ghost.posts)} data-animate={animate ? "true" : "false"}>
      <div className="ts-lane" data-lane="you">
        <span className="ts-lane-name">{TEXT.you}</span>
        {track(you, (
          <>
            <span className="ts-fill" />
            <span className="ts-rider" data-posts={done}><Cyclist bare className="ts-cyclist" label={TEXT.you} /></span>
          </>
        ))}
        <span className="ts-flag" aria-hidden="true">🏁</span>
      </div>
      {ghost && (
        <div className="ts-lane" data-lane="ghost">
          <span className="ts-lane-name">{TEXT.ghost}</span>
          {track(total ? ghost.posts / total : 0, <span className="ts-ghost" data-posts={ghost.posts} />)}
          <span className="ts-flag" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

function MissedList({ entries, speak }) {
  if (!entries.length) return null;
  return (
    <>
      <h3>{TEXT.missed}</h3>
      <ul data-list="missed">
        {entries.map(e => (
          <li key={e.key}>
            {e.kind === "number" && <span className="ht-miss-n">{e.value}</span>}
            <SpeakableWord text={e.text} speak={speak} lang={langCode} className={e.kind === "number" ? "ht-miss-word" : ""}>{e.shown}</SpeakableWord>
            {e.meaning && <span lang="nb">{e.meaning}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

// Saves the passing times next to the record in the same record entry (the record hook stores the time only).
function saveSplits(mode, splits) {
  try {
    const record = loadRecord(GAME_ID, mode);
    if (record) localStorage.setItem(recordKey(GAME_ID, mode), JSON.stringify({ ...record, splits }));
  } catch { /* storage full or read-only: the record stays, the ghost is lost */ }
}

function TourRound({ stage, mode, rated, ghostSplits, shell, speak, speaking, onDone, onGameComplete }) {
  // The bottom menu steps aside during a stage: the route strip and a task with a keypad need the whole screen,
  // and a stray tap on the menu must not end a stage. «Tilbake» asks before it leaves.
  useActionBarMounted();
  const timed = mode === "stage";
  const tasks = stage.tasks;
  const total = tasks.length;
  const [n, setN] = useState(0);                        // the task on screen
  const [done, setDone] = useState(0);                  // tasks answered: posts passed
  const [elapsed, setElapsed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [flash, setFlash] = useState(false);
  const [animate] = useState(() => effectPrefs().animation);
  const run = useRef({ correct: 0, answered: 0, mistakes: 0, elapsed: 0, missed: [], splits: [], finalTime: null });
  const finishedRef = useRef(false);

  // The clock stands still while the exit dialog is open, and stops with the last answer.
  useGameClock(() => { run.current.elapsed += 1; setElapsed(run.current.elapsed); }, timed && done < total);

  useEffect(() => {
    if (!flash) return undefined;
    const id = setTimeout(() => setFlash(false), FLASH_MS);
    return () => clearTimeout(id);
  }, [flash]);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const r = run.current;
    logGameSession(r.answered);
    for (let i = 0; i < r.correct; i++) logDailyAnswer("vocab");
    onGameComplete?.();
    onDone({
      correct: r.correct, wrong: r.mistakes, answered: r.answered, missed: r.missed, timed, rated,
      seconds: r.finalTime, splits: r.splits, total,
    });
  }, [onDone, onGameComplete, timed, rated, total]);

  const onAnswer = (ok, task) => {
    // Feeds «tall på øret» and «ord på øret» in the readiness number.
    if (task.type === "number") logTourNumber(ok);
    else if (task.type === "listen" && ok) markHeard([wordId(task.q.entry)]);
    const r = run.current;
    const wrong = r.mistakes + (ok ? 0 : 1);
    const time = stageTime(r.elapsed, timed ? wrong : 0);
    const answered = r.answered + 1;
    run.current = {
      ...r, correct: r.correct + (ok ? 1 : 0), answered, mistakes: wrong,
      missed: ok ? r.missed : [...r.missed, missedEntry(task)],
      splits: [...r.splits, time], finalTime: answered >= total ? time : null,
    };
    setDone(answered);
    setMistakes(wrong);
    if (!ok && timed) setFlash(true);
  };
  const onNext = () => {
    if (n + 1 >= total) { finish(); return; }
    setN(i => i + 1);
  };

  const time = stageTime(elapsed, timed ? mistakes : 0);
  const showGhost = timed && rated && validSplits(ghostSplits, total);
  const ghost = showGhost ? { posts: ghostPosts(ghostSplits, time) } : null;
  const right = timed ? (
    <span style={{ display: "flex", gap: 8, alignItems: "baseline", justifyContent: "flex-end", minWidth: 96, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
      {flash && <span className="ts-penalty" data-penalty>{TEXT.penalty}</span>}
      <span style={{ fontSize: 22, fontWeight: 700, color: "var(--text)", minWidth: 44, textAlign: "right" }} aria-label={TEXT.timeLabel(formatScore(time, "seconds"))} data-clock>{formatScore(time, "seconds")}</span>
    </span>
  ) : (
    <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{Math.min(n + 1, total)}/{total}</span>
  );

  const task = tasks[n];
  const common = {
    number: n, timed, isLast: n + 1 >= total, speak, speaking, onNext,
    wrongMs: WRONG_MS, rightMs: RIGHT_MS,
  };
  const answer = (ok) => onAnswer(ok, task);

  return (
    <GameShell {...shell} key="play" answered={done} right={right} progress={{ done, total }}>
      <RouteStrip done={done} total={total} ghost={ghost} animate={animate} />
      {task.type === "listen" && <ListenQuestion key={task.id} q={task.q} {...common} onAnswer={answer} />}
      {task.type === "choice" && <ChoiceQuestion key={task.id} q={task.q} {...common} onAnswer={answer} />}
      {task.type === "number" && <NumberQuestion key={task.id} q={task.q} {...common} digits={stage.digits} onAnswer={answer} />}
    </GameShell>
  );
}

export default function TourSpurtScreen({ words, onBack, speak: appSpeak, speaking, screen, showWords, onNav, onGameComplete, tourNumbers: tourProp, ranges: rangesProp }) {
  const speak = useMemo(() => restartable(appSpeak), [appSpeak]);
  const lang = getActiveLang();
  const ranges = rangesProp ?? lang.numberRanges;
  const tourNumbers = tourProp ?? lang.tourNumbers;
  const g = useGameRecord(GAME_ID, { modes: MODES, better: "lower" });
  const [result, setResult] = useState(null);
  const [stage, setStage] = useState(null);
  const [ghostSplits, setGhostSplits] = useState(null);
  const bestTime = loadRecord(GAME_ID, "stage")?.score ?? null;

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: TEXT.title, icon: "🚴", onBack, bottomNav };

  // The size of the bank decides whether a stage can start; the stage itself is built when «Start» is pressed.
  const usable = useMemo(() => lyttejaktPool(words, lang).length, [words, lang]);

  if (usable < TOUR_MIN_WORDS) {
    return (
      <GameShell {...shell} key="empty" confirmExit={false}>
        <NotEnoughWords icon="🚴" have={usable} need={TOUR_MIN_WORDS} onBack={onBack} />
      </GameShell>
    );
  }

  const begin = () => {
    const next = buildStage(words, lang, { tourNumbers, ranges });
    if (!next.enough) return;
    const saved = loadRecord(GAME_ID, "stage")?.splits;
    setStage(next);
    setGhostSplits(Array.isArray(saved) ? saved : null);
    g.start();
  };

  if (g.phase === "start") {
    const modes = [
      { id: "stage", label: TEXT.modeStage, sub: TEXT.modeStageSub },
      { id: "easy", label: TEXT.modeEasy, sub: TEXT.modeEasySub },
    ];
    return (
      <GameShell {...shell} key="start" confirmExit={false}>
        <GameStart instruction={TEXT.instruction} modes={modes} mode={g.mode} onMode={g.setMode}
          record={bestTime} unit="seconds" onStart={begin} />
      </GameShell>
    );
  }

  if (g.phase === "result" && result) {
    const resultStats = [
      { label: RESULT_TEXT.correct, value: result.correct, tone: "success" },
      { label: RESULT_TEXT.wrong, value: result.wrong, tone: "error" },
      ...(result.timed ? [{ label: GAME_TEXT.time, value: formatScore(result.seconds, "seconds"), tone: "neutral" }] : []),
    ];
    const notes = [result.rated ? recordSubtitle(g.result, "seconds") : null, result.timed && result.wrong ? TEXT.penaltyNote(result.wrong) : null]
      .filter(Boolean).join(" · ");
    return (
      <GameShell {...shell} key="result" confirmExit={false}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon={g.result?.isRecord ? "🏆" : "🏁"} title={TEXT.stageDone} unit="seconds"
            record={result.rated ? g.result : undefined} subtitle={notes || undefined} stats={resultStats}>
            {/* The buttons come before the list, so they stay in reach when the list is long. */}
            <div className="sn-actions">
              <PrimaryButton reveal onClick={begin}>{BUTTON_TEXT.playAgain}</PrimaryButton>
              <GhostButton onClick={() => onNav("home")}>{GAME_TEXT.home}</GhostButton>
            </div>
            <div className="lj-missed" data-missed={result.missed.length}>
              {result.missed.length === 0 && <p>{TEXT.noMistakes}</p>}
              <MissedList entries={result.missed} speak={speak} />
            </div>
          </ResultScreen>
        </div>
      </GameShell>
    );
  }

  if (!stage) return null;
  const rated = isRated(g.mode, stage.tasks.length);
  return (
    <TourRound key={g.round} stage={stage} mode={g.mode} rated={rated} ghostSplits={ghostSplits} shell={shell}
      speak={speak} speaking={speaking} onGameComplete={onGameComplete}
      onDone={(s) => {
        setResult(s);
        const r = g.finish(s.rated ? s.seconds : null);
        if (s.rated && r?.isRecord && validSplits(s.splits, s.total)) saveSplits(g.mode, s.splits);
      }} />
  );
}
