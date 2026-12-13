import { useState, useEffect, useMemo, useRef } from "react";
import { logDailyAnswer, logGameSession } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import { loadListeningSpeed, listeningRate } from "../tts.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, GameStart, ResultScreen, NotEnoughWords, Instruction, FeedbackBox, PrimaryButton, SpeakableWord,
  FeedbackIcon, GhostButton, effectPrefs, useGameRecord, useFeedbackEffects, BUTTON_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import {
  galgespillPool, wordOrder, keyboardLetters, keyRows, newGame, guess, statusOf, visibleSlots, keyState, inWord, isGuessed,
  canHear, cyclistStage, galgespillScore, GALGESPILL_MIN_WORDS, LIVES,
} from "./galgespillLogic.js";
import { recordSubtitle } from "./spillALogic.js";
import { restartable } from "./speakAgain.js";
import Cyclist from "./Cyclist.jsx";
import "../styles/spill-nye.css";

// Local wording until the shared text file gets these (see the report).
const TEXT = {
  title: "Galgespill",
  instruction: "Gjett ordet, én bokstav av gangen.",
  streak: (n) => `Ord på rad: ${n}`,
  rowLabel: "Ord på rad",
  hear: "Hør ordet",
  keyboard: "Bokstaver",
  wordLabel: (total, found) => `Ordet har ${total} bokstaver, ${found} gjettet`,
  rowWords: "Ordene i rekka",
  allSolved: "Alle ordene er løst!",
};

const READ_DELAY_MS = 500;     // the finished word is read after the right/wrong sound
const KEY_H = 48;
const KEY_GAP = 5;

function SpeakerIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" />
    </svg>
  );
}

// The word as underlines and letters. Words are kept together when the line breaks; hyphens and apostrophes are shown at once.
function Slots({ game }) {
  const status = statusOf(game);
  const groups = [[]];
  for (const slot of visibleSlots(game)) {
    if (slot.sep && /\s/.test(slot.ch)) groups.push([]); else groups[groups.length - 1].push(slot);
  }
  return (
    <span className="gg-word" data-status={status}>
      {groups.map((group, g) => (
        <span className="gg-wgroup" key={g}>
          {group.map((slot, i) => (
            <span key={i} className="gg-slot" data-sep={slot.sep ? "true" : "false"} data-shown={slot.shown ? "true" : "false"} data-missed={slot.missed ? "true" : "false"}>
              {slot.shown ? slot.ch : ""}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

function Keyboard({ keys, game, onPress }) {
  const { rows, perRow } = keyRows(keys);
  return (
    <div className="gg-keys" style={{ "--gg-cols": perRow }} role="group" aria-label={TEXT.keyboard}>
      {rows.map((row, r) => (
        <div className="gg-row" key={r}>
          {row.map(k => {
            const state = keyState(game, k);
            return (
              <button key={k} type="button" lang={langCode} className="gg-key press" data-state={state} disabled={state !== "idle"} onClick={() => onPress(k)}>
                {k}
                {state !== "idle" && <span className="gg-key-icon"><FeedbackIcon kind={state === "hit" ? "correct" : "wrong"} size={14} /></span>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function WordList({ title, words, speak, kind }) {
  if (!words.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul data-list={kind}>
        {words.map(e => (
          <li key={e.key}>
            <SpeakableWord text={e.text} speak={speak} lang={langCode}>{e.shown}</SpeakableWord>
            <span lang="nb">{e.hint}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function GalgespillRound({ pool, lang, shell, speak, onDone, onGameComplete }) {
  const [order] = useState(() => wordOrder(pool));
  const keys = useMemo(() => keyboardLetters(lang), [lang]);
  const [idx, setIdx] = useState(0);
  const [game, setGame] = useState(() => newGame(order[0], lang));
  const gameRef = useRef(game);               // always the latest game, so two quick taps are both counted
  const setBoth = (g) => { gameRef.current = g; setGame(g); };
  const [solved, setSolved] = useState([]);       // entries solved in this row
  const [guesses, setGuesses] = useState(0);      // letters pressed in the round
  const [last, setLast] = useState(null);         // { hit, n } of the latest letter
  const [animate] = useState(() => effectPrefs().animation);
  const [rate] = useState(() => listeningRate(loadListeningSpeed()));
  const finishedRef = useRef(false);
  const speakRef = useRef(speak);
  speakRef.current = speak;

  const status = statusOf(game);
  const entry = game.entry;
  const count = solved.length + (status === "won" ? 1 : 0);

  // A letter plays its own right/wrong effect while the word is open; the finished word has its own box and effect.
  useFeedbackEffects(last ? (last.hit ? "correct" : "wrong") : null, `${idx}-${last?.n}`, status === "playing");

  // The finished word, right or wrong, is read aloud once.
  useEffect(() => {
    if (status === "playing") return undefined;
    const id = setTimeout(() => speakRef.current?.(entry.text, rate), READ_DELAY_MS);
    return () => clearTimeout(id);
  }, [status, idx, entry.text, rate]);

  const press = (key) => {
    const now = gameRef.current;
    if (statusOf(now) !== "playing" || isGuessed(now, key)) return;
    setLast(prev => ({ hit: inWord(now, key), n: (prev?.n ?? 0) + 1 }));
    setGuesses(n => n + 1);
    setBoth(guess(now, key));
  };

  const finish = (row, lostEntry, all) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    logGameSession(row.length + (lostEntry ? 1 : 0));
    for (let i = 0; i < row.length; i++) logDailyAnswer("vocab");
    onGameComplete?.();
    onDone({ solved: row, lost: lostEntry, all });
  };

  const next = () => {
    if (status === "won") {
      const row = [...solved, entry];
      setSolved(row);
      if (idx + 1 >= order.length) { finish(row, null, true); return; }
      setIdx(idx + 1);
      setBoth(newGame(order[idx + 1], lang));
      setLast(null);
    } else if (status === "lost") {
      finish(solved, entry, false);
    }
  };

  const found = visibleSlots(game).filter(s => !s.sep && s.shown).length;
  const total = game.slots.filter(s => !s.sep).length;
  const { rows } = keyRows(keys);
  const keysHeight = rows.length * KEY_H + (rows.length - 1) * KEY_GAP;
  const isLastWord = idx + 1 >= order.length;
  const word = <Slots game={game} />;

  return (
    <GameShell {...shell} key="play" answered={guesses} progress={{ done: game.wrong, total: LIVES }}
      right={<span style={{ fontSize: "var(--ex-small-size)", fontWeight: 700, color: "var(--text)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{TEXT.streak(count)}</span>}>
      <div className="gg-play">
        <Instruction>{TEXT.instruction}</Instruction>
        <div className="gg-card">
          <Cyclist stage={cyclistStage(game)} animate={animate} />
          <p className="gg-hint" lang="nb">{entry.hint}</p>
        </div>

        <div className="gg-word-area" role="group" aria-label={TEXT.wordLabel(total, found)}>
          {status === "playing" ? word : (
            <SpeakableWord text={entry.text} speak={speak} rate={rate} lang={langCode} iconSize={24} className="gg-word-speak">{word}</SpeakableWord>
          )}
        </div>

        {/* «Hør ordet» is offered after 3 wrong letters and costs no life; the slot keeps its height before that. */}
        <div className="gg-help-slot">
          {canHear(game) && (
            <button type="button" className="gg-hear press" onClick={() => speak?.(entry.text, rate)}>
              <SpeakerIcon /><span>{TEXT.hear}</span>
            </button>
          )}
        </div>

        <div className="gg-bottom" style={{ minHeight: keysHeight }}>
          {status === "playing" ? <Keyboard keys={keys} game={game} onPress={press} /> : (
            <div className="gg-end">
              <FeedbackBox kind={status === "won" ? "correct" : "wrong"} effectKey={idx} style={{ padding: "10px 16px" }} />
              <PrimaryButton onClick={next}>{status === "lost" || isLastWord ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next}</PrimaryButton>
            </div>
          )}
        </div>
      </div>
    </GameShell>
  );
}

export default function GalgespillScreen({ words, onBack, speak: appSpeak, screen, showWords, onNav, onGameComplete }) {
  // A tap on a listen button plays the word, or plays it again; it never stops the sound.
  const speak = useMemo(() => restartable(appSpeak), [appSpeak]);
  const lang = getActiveLang();
  const g = useGameRecord("galgespill");
  const [stats, setStats] = useState(null);
  const pool = useMemo(() => galgespillPool(words, lang), [words, lang]);
  const [animate] = useState(() => effectPrefs().animation);

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: TEXT.title, icon: "🚴", onBack, bottomNav };

  if (pool.length < GALGESPILL_MIN_WORDS) {
    return (
      <GameShell {...shell} key="empty" confirmExit={false}>
        <NotEnoughWords icon="🚴" have={pool.length} need={GALGESPILL_MIN_WORDS} onBack={onBack} />
      </GameShell>
    );
  }

  if (g.phase === "start") {
    return (
      <GameShell {...shell} key="start" confirmExit={false}>
        <GameStart icon="🚴" title={TEXT.title} instruction={TEXT.instruction} record={g.record} onStart={g.start}>
          <div className="gg-start-figure"><Cyclist stage={0} animate={animate} /></div>
        </GameStart>
      </GameShell>
    );
  }

  if (g.phase === "result" && stats) {
    return (
      <GameShell {...shell} key="result" confirmExit={false}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon={g.result?.isRecord ? "🏆" : "🚴"} title={stats.all ? TEXT.allSolved : undefined}
            record={g.result} subtitle={recordSubtitle(g.result)}
            stats={[{ label: TEXT.rowLabel, value: stats.solved.length, tone: "success" }]}>
            {/* The buttons come before the word lists, so they stay in reach when the row is long. */}
            <div className="sn-actions">
              <PrimaryButton reveal onClick={g.again}>{BUTTON_TEXT.playAgain}</PrimaryButton>
              <GhostButton onClick={() => onNav("home")}>{GAME_TEXT.home}</GhostButton>
            </div>
            <div className="lj-missed gg-words">
              <WordList title={TEXT.rowWords} words={stats.solved} speak={speak} kind="solved" />
              <WordList title={RESULT_TEXT.wrongWords} words={stats.lost ? [stats.lost] : []} speak={speak} kind="lost" />
            </div>
          </ResultScreen>
        </div>
      </GameShell>
    );
  }

  return (
    <GalgespillRound key={g.round} pool={pool} lang={lang} shell={shell} speak={speak} onGameComplete={onGameComplete}
      onDone={(s) => { setStats(s); g.finish(galgespillScore(s.solved.length)); }} />
  );
}
