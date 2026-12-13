import { useState, useEffect, useRef } from "react";
import { logGameSession } from "../utils.jsx";
import { langCode } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, ResultScreen, NotEnoughWords, Instruction, FeedbackIcon, effectPrefs, useGameRecord, useFeedbackEffects,
  formatScore, instruction, BUTTON_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import { memoryPool, memoryRound, recordSubtitle, MEMORY_MIN_PAIRS } from "./spillALogic.js";

const FLIP_DELAY = 900;
const RESULT_DELAY = 700;
const CARD_HEIGHT = 104;

// Face-up colours: foreign side blue-ish, Norwegian side warm; text stays --text.
// Right and wrong use the shared feedback colours plus a check or cross.
const LOOK = {
  back: { bg: "var(--surface-solid)", bd: "var(--border)", fg: "var(--text-subtle)" },
  fr: { bg: "var(--color-info-bg)", bd: "var(--color-info)", fg: "var(--text)" },
  no: { bg: "var(--accent-bg)", bd: "var(--cream)", fg: "var(--text)" },
  correct: { bg: "var(--fb-correct-bg)", bd: "var(--fb-correct-border)", fg: "var(--fb-correct)" },
  wrong: { bg: "var(--fb-wrong-bg)", bd: "var(--fb-wrong-border)", fg: "var(--fb-wrong)" },
};

function MemoryRound({ words, speak, shell, onDone }) {
  const [cards] = useState(() => memoryRound(words).cards);
  const totalPairs = cards.length / 2;
  const [flipped, setFlipped] = useState(() => new Set());
  const [matched, setMatched] = useState(() => new Set());
  const [first, setFirst] = useState(null);
  const [wrongIds, setWrongIds] = useState([]);
  const [mistakes, setMistakes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const [fb, setFb] = useState(null);
  const lockedRef = useRef(false);
  const timers = useRef(new Set());
  const [animate] = useState(() => effectPrefs().animation);

  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.current.delete(id); fn(); }, ms);
    timers.current.add(id);
  };
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // The clock starts with the board and stops at the last pair.
  useEffect(() => {
    if (done) return undefined;
    const id = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [done]);

  useFeedbackEffects(fb?.kind, fb?.key);

  const flip = (card) => {
    if (lockedRef.current || done) return;
    if (flipped.has(card.id) || matched.has(card.pairId)) return;
    setStarted(true);
    if (card.side === "fr") speak?.(card.text, 0.8);
    setFlipped(new Set(flipped).add(card.id));

    if (!first) { setFirst(card); return; }
    setFirst(null);

    if (first.pairId === card.pairId && first.side !== card.side) {
      const next = new Set(matched).add(card.pairId);
      setMatched(next);
      setFb({ kind: "correct", key: next.size });
      if (next.size === totalPairs) {
        setDone(true);
        logGameSession(totalPairs);
        later(() => onDone({ seconds, mistakes, pairs: totalPairs }), RESULT_DELAY);
      }
      return;
    }
    lockedRef.current = true;
    setMistakes(m => m + 1);
    setWrongIds([first.id, card.id]);
    setFb({ kind: "wrong", key: `w${mistakes + 1}` });
    later(() => {
      setFlipped(prev => { const n = new Set(prev); n.delete(first.id); n.delete(card.id); return n; });
      setWrongIds([]);
      lockedRef.current = false;
    }, FLIP_DELAY);
  };

  const clock = formatScore(seconds, "seconds");
  return (
    <GameShell {...shell} key="play" progress={{ done: matched.size, total: totalPairs }} answered={started ? 1 : 0}
      right={
        <span style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: "var(--ex-small-size)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          <span style={{ color: "var(--fb-correct)", fontWeight: 700 }} aria-label={`${matched.size} av ${totalPairs} par`}>{matched.size}/{totalPairs}</span>
          <span style={{ color: "var(--text-subtle)" }} aria-label={`Tid ${clock}`}>{clock}</span>
        </span>
      }>
      <Instruction>{instruction("matchPairs")}</Instruction>
      {/* Board sits low, in thumb reach. */}
      <div aria-hidden="true" style={{ flex: 1 }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, width: "100%", maxWidth: 420, alignSelf: "center", marginBottom: 12 }}>
        {cards.map(card => {
          const isMatched = matched.has(card.pairId);
          const isWrong = wrongIds.includes(card.id);
          const faceUp = flipped.has(card.id) || isMatched;
          const state = isMatched ? "correct" : isWrong ? "wrong" : faceUp ? card.side : "back";
          const look = LOOK[state];
          return (
            <button key={card.id} type="button" onClick={() => flip(card)} data-state={state} data-pair={card.pairId}
              aria-label={faceUp ? card.text : "Skjult kort"} aria-disabled={isMatched || undefined}
              className={`press ${isWrong && animate ? "fb-anim-wrong" : ""}`}
              style={{
                position: "relative", height: CARD_HEIGHT, minWidth: 0, padding: "6px 4px", borderRadius: "var(--radius-control)",
                border: `2px solid ${look.bd}`, background: look.bg, color: look.fg,
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: isMatched ? "default" : "pointer", transition: "background 0.18s ease, border-color 0.18s ease",
              }}>
              {faceUp ? (
                <span lang={card.side === "fr" ? langCode : "nb"}
                  style={{ fontSize: "var(--ex-small-size)", fontWeight: 600, textAlign: "center", lineHeight: 1.2, overflowWrap: "anywhere", hyphens: "auto", fontFamily: "var(--font-body)" }}>
                  {card.text}
                </span>
              ) : (
                <span aria-hidden="true" style={{ fontSize: 28, lineHeight: 1 }}>?</span>
              )}
              {(isMatched || isWrong) && (
                <span style={{ position: "absolute", top: 3, right: 3, display: "flex" }}>
                  <FeedbackIcon kind={isMatched ? "correct" : "wrong"} size={16} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </GameShell>
  );
}

export default function MemoryMatchScreen({ words, onBack, speak, screen, showWords, onNav }) {
  const g = useGameRecord("memory", { better: "lower", startPhase: "play" });
  const [stats, setStats] = useState(null);
  const available = memoryPool(words).length;

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: "Memory", icon: "🧠", onBack, bottomNav };

  if (available < MEMORY_MIN_PAIRS) {
    return (
      <GameShell {...shell} key="empty" confirmExit={false}>
        <NotEnoughWords have={available} need={MEMORY_MIN_PAIRS} onBack={onBack} />
      </GameShell>
    );
  }

  if (g.phase === "result" && stats) {
    return (
      <GameShell {...shell} key="result" confirmExit={false}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon="🎉" title="Fullført!" unit="seconds" record={g.result} subtitle={recordSubtitle(g.result, "seconds")}
            stats={[
              { label: GAME_TEXT.time, value: formatScore(stats.seconds, "seconds"), tone: "success" },
              { label: RESULT_TEXT.wrong, value: stats.mistakes, tone: "error" },
            ]}
            primary={{ label: BUTTON_TEXT.playAgain, onClick: g.again }}
            secondary={{ label: GAME_TEXT.home, onClick: () => onNav("home") }} />
        </div>
      </GameShell>
    );
  }

  return (
    <MemoryRound key={g.round} words={words} speak={speak} shell={shell}
      onDone={(s) => { setStats(s); g.finish(s.seconds); }} />
  );
}
