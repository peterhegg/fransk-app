import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { logGameSession } from "../utils.jsx";
import { langCode } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, ResultScreen, NotEnoughWords, Instruction, FeedbackIcon, effectPrefs, useGameRecord, sizeMode, useFeedbackEffects, useGameClock,
  formatScore, instruction, BUTTON_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import { memoryPool, memoryRound, recordSubtitle, memoryTokens, memoryColumns, MEMORY_MIN_PAIRS, MEMORY_MAX_PAIRS } from "./spillALogic.js";
import { restartable } from "./speakAgain.js";

const FLIP_DELAY = 900;
const RESULT_DELAY = 700;
// Card height by column count: fewer columns mean wider cards, so they can be lower and the board still fits.
const CARD_HEIGHTS = { 4: 104, 3: 84, 2: 60, 1: 60 };
const GRID_GAP = 8;
// Screen height the board does not get: top bar, instruction, bottom menu and spacing.
const BOARD_CHROME = 200;
// Cards shrink on low screens so the whole board fits without scrolling (never below a 52px tap target).
const cardSize = (cols, count) => ({
  height: CARD_HEIGHTS[cols],
  maxHeight: `calc((100dvh - ${BOARD_CHROME}px) / ${Math.ceil(count / cols)} - ${GRID_GAP}px)`,
  minHeight: Math.min(52, CARD_HEIGHTS[cols]),
});
const CARD_SIDE = 13; // border (2 x 2) and padding (2 x 4) left and right of the text, plus 1 px of air

// Width of the widest word of the board in the board's own font. A hidden probe inside the grid
// inherits that font; zero widths (no layout, e.g. in tests) fall back to a character estimate.
function widestTokenWidth(grid, tokens) {
  const size = parseFloat(getComputedStyle(grid).fontSize) || 15;
  const probe = document.createElement("span");
  probe.setAttribute("data-probe", "");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;pointer-events:none";
  grid.appendChild(probe);
  let widest = 0;
  for (const t of tokens) {
    probe.textContent = t;
    widest = Math.max(widest, probe.getBoundingClientRect().width || t.length * size * 0.62);
  }
  grid.removeChild(probe);
  return widest;
}

// Face-up colours: foreign side blue, Norwegian side a neutral tint of --text (never --cream/--accent: red in light
// French mode, and red means wrong); text stays --text.
// Right and wrong use the shared feedback colours plus a check or cross.
const LOOK = {
  back: { bg: "var(--surface-solid)", bd: "var(--border)", fg: "var(--text-subtle)" },
  fr: { bg: "var(--color-info-bg)", bd: "var(--color-info)", fg: "var(--text)" },
  no: { bg: "color-mix(in srgb, var(--text) 8%, var(--surface-solid))", bd: "var(--text-muted)", fg: "var(--text)" },
  correct: { bg: "var(--fb-correct-bg)", bd: "var(--fb-correct-border)", fg: "var(--fb-correct)" },
  wrong: { bg: "var(--fb-wrong-bg)", bd: "var(--fb-wrong-border)", fg: "var(--fb-wrong)" },
};

function SpeakerIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7" />
    </svg>
  );
}

function MemoryRound({ words, speak, shell, onDone }) {
  const say = useMemo(() => restartable(speak), [speak]);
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

  // The clock starts with the board, stops at the last pair and stands still while the exit dialog is open.
  useGameClock(() => setSeconds(s => s + 1), !done);

  // 4 columns, fewer when the widest word of the board would not fit a card: never smaller text and
  // never a word cut in two. Measured in the browser (the width of a letter depends on the font);
  // wider cards are lower, so the board still fits the screen.
  const gridRef = useRef(null);
  const [cols, setCols] = useState(4);
  const tokens = memoryTokens(cards);
  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return undefined;
    const read = () => setCols(memoryColumns(el.getBoundingClientRect().width, widestTokenWidth(el, tokens) + CARD_SIDE, GRID_GAP));
    read();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(read) : null;
    ro?.observe(el);
    document.fonts?.ready?.then(read);
    return () => ro?.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the tokens only change with the cards, which never change
  }, []);

  useFeedbackEffects(fb?.kind, fb?.key);

  const flip = (card) => {
    const open = flipped.has(card.id) || matched.has(card.pairId);
    // An open foreign card is tapped to hear it again (the whole card is the target); it never flips back.
    if (open && card.side === "fr") { say?.(card.text, 0.8); return; }
    if (lockedRef.current || done) return;
    if (open) return;
    setStarted(true);
    if (card.side === "fr") say?.(card.text, 0.8);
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
      <div ref={gridRef} data-cols={cols}
        style={{
          display: "grid", gap: GRID_GAP, width: "calc(100% + 16px)", maxWidth: 436, alignSelf: "center", marginBottom: 12,
          fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", fontWeight: 600,
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        }}>
        {cards.map(card => {
          const isMatched = matched.has(card.pairId);
          const isWrong = wrongIds.includes(card.id);
          const faceUp = flipped.has(card.id) || isMatched;
          const state = isMatched ? "correct" : isWrong ? "wrong" : faceUp ? card.side : "back";
          const look = LOOK[state];
          const hearable = faceUp && card.side === "fr";
          return (
            <button key={card.id} type="button" onClick={() => flip(card)} data-state={state} data-pair={card.pairId} data-hearable={hearable ? "true" : undefined}
              aria-label={hearable ? `Hør: ${card.text}` : faceUp ? card.text : "Skjult kort"} aria-disabled={(isMatched && !hearable) || undefined}
              className={`press ${isWrong && animate ? "fb-anim-wrong" : ""}`}
              style={{
                position: "relative", ...cardSize(cols, cards.length), minWidth: 0, padding: "6px 4px", borderRadius: "var(--radius-control)",
                border: `2px solid ${look.bd}`, background: look.bg, color: look.fg,
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: isMatched && !hearable ? "default" : "pointer", transition: "background 0.18s ease, border-color 0.18s ease",
              }}>
              {faceUp ? (
                <span key="face" lang={card.side === "fr" ? langCode : "nb"}
                  style={{ fontSize: "var(--ex-small-size)", fontWeight: 600, textAlign: "center", lineHeight: 1.4, overflowWrap: "normal", hyphens: "auto", fontFamily: "var(--font-body)" }}>
                  {card.text}
                </span>
              ) : (
                <span key="back" aria-hidden="true" style={{ fontSize: 28, lineHeight: 1 }}>?</span>
              )}
              {hearable && (
                <span data-speaker style={{ position: "absolute", top: 4, left: 4, display: "flex" }}>
                  <SpeakerIcon />
                </span>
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
              { label: GAME_TEXT.time, value: formatScore(stats.seconds, "seconds"), tone: "neutral" },
              { label: RESULT_TEXT.wrong, value: stats.mistakes, tone: "error" },
            ]}
            primary={{ label: BUTTON_TEXT.playAgain, onClick: g.again }}
            secondary={{ label: GAME_TEXT.home, onClick: () => onNav("home") }}>
            <p style={{ margin: 0, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Rekorden gjelder brett med {stats.pairs} par.</p>
          </ResultScreen>
        </div>
      </GameShell>
    );
  }

  return (
    <MemoryRound key={g.round} words={words} speak={speak} shell={shell}
      onDone={(s) => { setStats(s); g.finish(s.seconds, sizeMode(s.pairs, MEMORY_MAX_PAIRS)); }} />
  );
}
