import { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from "react";
import { logDailyAnswer, logGameSession } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode, langNameNo } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  GameShell, ResultScreen, Instruction, SpeakableWord, FeedbackIcon, effectPrefs, playFeedback, useGameClock, useGameRecord,
  formatScore, instruction, BUTTON_TEXT, GAME_TEXT,
} from "../components/frame/index.js";
import { useActionBarMounted } from "../components/frame/chrome.js";
import {
  PUZZLES, DIFF_LABELS, DIFFICULTIES, generateClues, computeConflicts, isSolved, isValidSave, repairSave, readElapsed,
  wordToValue, rangeNumber,
} from "./sudokuLogic.js";
import { recordSubtitle } from "./spillALogic.js";
import { restartable } from "./speakAgain.js";
import "../styles/spill-c.css";

// Local wording until the shared text file gets these (see the report of package C).
const TEXT = {
  title: "Tallsudoku",
  difficulty: "Vanskelighet",
  startHere: "Start her",
  resume: "Fortsett der du slapp",
  tapEmpty: "Trykk en tom rute.",
  tapGiven: "Den ruten er gitt.",
  cellAt: (row, col) => `Rute: rad ${row}, kolonne ${col}`,
  unknownWord: (range) => `Det ordet finnes ikke i ${range}.`,
  placeholder: (word) => `f.eks. ${word}`,
  fieldLabel: () => `Skriv tallet på ${langNameNo}`,
  insert: "Sett inn tallet",
  clear: "Tøm ruten",
  showNumbers: "Vis tallene",
  hideNumbers: "Skjul tallene",
  numbersLabel: "Tallene",
  done: "Sudoku fullført!",
  changeRange: "Bytt tallrekke",
  filled: (n, total) => `${n} av ${total} ruter fylt`,
};

// ── Saved game ────────────────────────────────────────────────────────────────
const SAVE_KEY = "sudoku-save";
const saveGame = (s) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage full: play on */ } };
const clearSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing to remove */ } };

// A save that cannot be trusted is deleted, and the pick screen shows no «Fortsett».
function readSave(rangeIds) {
  let raw;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { return null; }
  if (raw == null) return null;
  try {
    const save = JSON.parse(raw);
    if (isValidSave(save, rangeIds)) return save;
  } catch { /* unreadable: deleted below */ }
  clearSave();
  return null;
}

// ── Small helpers ─────────────────────────────────────────────────────────────
// The visible area: the visual viewport shrinks when the on-screen keyboard opens.
const readViewport = () => ({ width: window.innerWidth, height: window.visualViewport?.height ?? window.innerHeight });

function useViewport() {
  const [viewport, setViewport] = useState(readViewport);
  useEffect(() => {
    const onResize = () => setViewport(readViewport());
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, []);
  return viewport;
}

// False while the page is hidden (another app, screen off): the clock waits.
function usePageVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState !== "hidden");
  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return visible;
}

// Width of the widest word in the card's own font. A hidden probe inside the grid inherits that font;
// zero widths (no layout, e.g. in tests) fall back to a character estimate.
function widestWordWidth(grid, words) {
  const size = parseFloat(getComputedStyle(grid).fontSize) || 15;
  const probe = document.createElement("span");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;pointer-events:none";
  grid.appendChild(probe);
  let widest = 0;
  for (const w of words) {
    probe.textContent = w;
    widest = Math.max(widest, probe.getBoundingClientRect().width || w.length * size * 0.62);
  }
  grid.removeChild(probe);
  return widest;
}

const speakerIcon = (
  <svg className="sd-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7" />
  </svg>
);

// The nine number words of the range, each tappable to hear it. Columns: as many as fit the longest word, 2 to 5.
function NumberCard({ range, speak, open, onToggle }) {
  const say = useMemo(() => restartable(speak), [speak]);
  const wordsRef = useRef(null);
  const [need, setNeed] = useState(0);
  useLayoutEffect(() => {
    const el = wordsRef.current;
    if (!el) return undefined;
    const read = () => setNeed(Math.ceil(widestWordWidth(el, range.words)) + 6);
    read();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(read) : null;
    ro?.observe(el);
    document.fonts?.ready?.then(read);
    return () => ro?.disconnect();
  }, [range, open]);

  return (
    <section className="sd-card" aria-label={TEXT.numbersLabel}>
      <button type="button" className="sd-card-toggle ex-btn press" aria-expanded={open} onClick={onToggle}>
        <span>{open ? TEXT.hideNumbers : TEXT.showNumbers}</span>
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="sd-words" ref={wordsRef} style={{ "--sd-need": `${need}px` }} data-numbers>
          {range.words.map((word, i) => (
            <SpeakableWord key={i} text={word} speak={say} icon={false} className="sd-num">
              <span className="sd-num-n">{rangeNumber(range, i + 1)}{speakerIcon}</span>
              <span className="sd-num-w">{word}</span>
            </SpeakableWord>
          ))}
        </div>
      )}
    </section>
  );
}

// ── One game ──────────────────────────────────────────────────────────────────
// init: { rangeId, puzzleIdx, difficulty, clues, board, elapsed } (a new game or a resumed one).
function SudokuRound({ init, range, shell, speak, onGameComplete, onDone, onLeave }) {
  // The grid and the number card need the whole screen: the bottom menu steps aside (same switch as a fixed button row).
  useActionBarMounted();
  const { clues } = init;
  const [board, setBoard] = useState(init.board);
  const [selected, setSelected] = useState(null);
  const [inputVal, setInputVal] = useState("");
  const [message, setMessage] = useState(null); // { kind: "error" | "hint", text }
  const [shake, setShake] = useState(false);
  const [showRef, setShowRef] = useState(true);
  const [seconds, setSeconds] = useState(init.elapsed);
  const [done, setDone] = useState(false);
  const [animate] = useState(() => effectPrefs().animation);
  const inputRef = useRef(null);
  const pinRef = useRef(null);
  const gridRef = useRef(null);
  const doneRef = useRef(false);
  const latest = useRef({ board: init.board, seconds: init.elapsed });
  const timers = useRef(new Set());
  const viewport = useViewport();
  const visible = usePageVisible();

  const conflicts = useMemo(() => computeConflicts(board), [board]);
  const toFill = useMemo(() => clues.filter(v => v === 0).length, [clues]);
  const filled = useMemo(() => board.reduce((n, v, i) => n + (v !== 0 && clues[i] === 0 ? 1 : 0), 0), [board, clues]);

  // The clock stops while the page is hidden and after the last number. No exit dialog here: leaving saves.
  useGameClock(() => setSeconds(s => s + 1), !done && visible);
  useEffect(() => { latest.current = { board, seconds }; });
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Saved on every change, when the page is hidden, and when the screen closes (also by the bottom menu).
  const persist = useCallback(() => {
    if (doneRef.current) return;
    saveGame({
      rangeId: init.rangeId, puzzleIdx: init.puzzleIdx, difficulty: init.difficulty,
      board: latest.current.board, clues: init.clues, elapsed: latest.current.seconds,
    });
  }, [init]);
  useEffect(() => { persist(); }, [board, persist]);
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") persist(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", persist);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [persist]);

  // On-screen keyboard open: the visible area is much lower than the screen. Same test as the bottom menu.
  const keyboardOpen = viewport.height < window.screen.height * 0.75;
  const keyboardSpace = keyboardOpen ? Math.max(0, Math.round(window.innerHeight - viewport.height)) : 0;
  const cellSize = Math.min(38, Math.floor((Math.min(viewport.width, 440) - 40 - 6) / 9));

  // With the keyboard open, bring the selected square into the visible area, below the pinned field.
  useEffect(() => {
    if (!keyboardOpen || selected === null) return;
    const cell = gridRef.current?.querySelector(`[data-idx="${selected}"]`);
    if (!cell) return;
    const top = window.visualViewport?.offsetTop ?? 0;
    const visibleBottom = top + viewport.height - 8;
    const pinBottom = pinRef.current?.getBoundingClientRect().bottom ?? 0;
    const r = cell.getBoundingClientRect();
    if (r.bottom > visibleBottom) window.scrollBy?.({ top: r.bottom - visibleBottom, behavior: "smooth" });
    else if (r.top < pinBottom + 8) window.scrollBy?.({ top: r.top - pinBottom - 8, behavior: "smooth" });
  }, [keyboardOpen, selected, viewport.height]);

  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.current.delete(id); fn(); }, ms);
    timers.current.add(id);
  };

  const selectCell = (idx) => {
    if (clues[idx] !== 0) { setMessage({ kind: "hint", text: TEXT.tapGiven }); return; }
    setSelected(idx);
    setInputVal("");
    setMessage(null);
    // Inside the tap, so Android shows the keyboard.
    inputRef.current?.focus({ preventScroll: true });
  };

  const submit = () => {
    if (selected === null) { setMessage({ kind: "hint", text: TEXT.tapEmpty }); return; }
    const text = inputVal.trim();
    if (!text) return;
    const value = wordToValue(range, text);
    if (value === null) {
      setMessage({ kind: "error", text: TEXT.unknownWord(range.label) });
      setShake(true);
      later(() => setShake(false), 500);
      playFeedback("wrong");
      return;
    }
    const next = [...board];
    next[selected] = value;
    setBoard(next);
    setInputVal("");
    setSelected(null);
    setMessage(null);
    logDailyAnswer("vocab");
    speak?.(range.words[value - 1]);
    if (isSolved(next)) {
      doneRef.current = true;
      setDone(true);
      clearSave();
      logGameSession(81 - PUZZLES[init.puzzleIdx % PUZZLES.length].clues.filter(v => v !== 0).length);
      onGameComplete?.();
      playFeedback("correct");
      onDone(Math.max(1, latest.current.seconds));
    }
  };

  const clearCell = () => {
    if (selected === null || clues[selected] !== 0) return;
    const next = [...board];
    next[selected] = 0;
    setBoard(next);
    setInputVal("");
    setMessage(null);
  };

  const leave = () => { persist(); onLeave(); };

  const selRow = selected !== null ? Math.floor(selected / 9) : -1;
  const selCol = selected !== null ? selected % 9 : -1;
  const selectedVal = selected !== null ? board[selected] : 0;
  const status = message ?? (selected === null ? { kind: "hint", text: TEXT.tapEmpty } : { kind: "cell", text: TEXT.cellAt(selRow + 1, selCol + 1) });
  const clock = formatScore(seconds, "seconds");

  return (
    <GameShell {...shell} key="play" onBack={leave} confirmExit={false} progress={{ done: filled, total: toFill }}
      right={
        <span style={{ display: "flex", gap: 10, alignItems: "baseline", fontSize: "var(--ex-small-size)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          <span style={{ color: "var(--text)", fontWeight: 700 }} aria-label={TEXT.filled(filled, toFill)} data-filled>{filled}/{toFill}</span>
          <span style={{ color: "var(--text-subtle)" }} aria-label={`Tid ${clock}`} data-clock>{clock}</span>
        </span>
      }>
      <div className="sd-play" data-anim={animate}>
        <div className="sd-pin" ref={pinRef}>
          <div className={`sd-entry ${shake && animate ? "fb-anim-wrong" : ""}`}>
            <input ref={inputRef} className="ex-input" value={inputVal} lang={langCode}
              onChange={e => { setInputVal(e.target.value); if (message) setMessage(null); }}
              onKeyDown={e => { if (e.key === "Enter") submit(); if (e.key === "Escape") { setSelected(null); setInputVal(""); } }}
              placeholder={TEXT.placeholder(range.words[0])} aria-label={TEXT.fieldLabel()} enterKeyHint="done"
              autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} />
            <button type="button" className="sd-btn ex-btn press" aria-label={TEXT.insert} disabled={selected === null || !inputVal.trim()}
              onMouseDown={e => e.preventDefault()} onClick={submit}>→</button>
            <button type="button" className="sd-btn ex-btn press" aria-label={TEXT.clear} disabled={selected === null || board[selected] === 0}
              onMouseDown={e => e.preventDefault()} onClick={clearCell}>✕</button>
          </div>
          <div className="sd-status" role="status" data-kind={status.kind}>
            {status.kind === "error" && <FeedbackIcon kind="wrong" size={18} />}
            <span>{status.text}</span>
          </div>
        </div>

        <NumberCard range={range} speak={speak} open={showRef} onToggle={() => setShowRef(v => !v)} />

        <div className="sd-grid" ref={gridRef} style={{ "--sd-cell": `${cellSize}px` }} role="group" aria-label="Sudoku">
          {board.map((val, idx) => {
            const r = Math.floor(idx / 9), c = idx % 9;
            const isGiven = clues[idx] !== 0;
            const isSel = idx === selected;
            const inGroup = selected !== null && (r === selRow || c === selCol || (Math.floor(r / 3) === Math.floor(selRow / 3) && Math.floor(c / 3) === Math.floor(selCol / 3)));
            const isSame = !isSel && selectedVal !== 0 && val === selectedVal;
            const isConflict = conflicts.has(idx);
            const number = val ? rangeNumber(range, val) : "";
            return (
              <button key={idx} type="button" className="sd-cell ex-btn" data-idx={idx}
                data-given={isGiven} data-own={!isGiven && val !== 0} data-selected={isSel} data-peer={inGroup && !isSel}
                data-same={isSame} data-conflict={isConflict}
                data-box-r={c % 3 === 2 && c < 8} data-box-b={r % 3 === 2 && r < 8} data-last-c={c === 8} data-last-r={r === 8}
                aria-label={`Rad ${r + 1}, kolonne ${c + 1}${val ? `: ${number}` : ", tom"}${isGiven ? ", gitt" : ""}${isConflict ? ", samme tall to ganger" : ""}`}
                aria-pressed={isSel} onClick={() => selectCell(idx)}>
                {val !== 0 && <span className="sd-n">{number}</span>}
                {isSel && val === 0 && <span className="sd-dot" aria-hidden="true" />}
                {isConflict && <span className="sd-x" aria-hidden="true"><FeedbackIcon kind="wrong" size={11} /></span>}
              </button>
            );
          })}
        </div>
        {keyboardSpace > 0 && <div aria-hidden="true" style={{ height: keyboardSpace, flex: "none" }} />}
      </div>
    </GameShell>
  );
}

// ── Screen: pick, play, result ────────────────────────────────────────────────
export default function SudokuScreen({ onBack, speak, screen, showWords, onNav, onGameComplete }) {
  const RANGES = useMemo(() => getActiveLang().numberRanges, []);
  const rangeIds = useMemo(() => RANGES.map(r => r.id), [RANGES]);
  const g = useGameRecord("sudoku", { modes: ["middels", "lett", "vanskelig"], better: "lower" });
  const [save, setSave] = useState(() => readSave(rangeIds));
  const [game, setGame] = useState(null);
  const [stats, setStats] = useState(null);

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: TEXT.title, icon: "🔢", onBack, bottomNav };
  const range = game ? RANGES.find(r => r.id === game.rangeId) : null;

  const newGame = (rangeId, puzzleIdx) => {
    const puzzle = PUZZLES[puzzleIdx % PUZZLES.length];
    const seed = puzzleIdx * 100 + RANGES.findIndex(r => r.id === rangeId) + 1;
    const clues = generateClues(puzzle, g.mode, seed);
    setGame({ rangeId, puzzleIdx, difficulty: g.mode, clues, board: clues, elapsed: 0 });
  };
  const pick = (rangeId) => { newGame(rangeId, Math.floor(Math.random() * PUZZLES.length)); g.start(); };
  const resume = () => {
    const s = repairSave(save);
    const difficulty = s.difficulty ?? "middels";
    g.setMode(difficulty);
    setGame({ rangeId: s.rangeId, puzzleIdx: s.puzzleIdx, difficulty, clues: s.clues, board: s.board, elapsed: readElapsed(s) });
    g.start();
  };
  // Back from a game (or the result) goes to the pick screen, which then shows «Fortsett» for a saved game.
  const toPick = () => { setSave(readSave(rangeIds)); g.toStart(); };
  const finish = (seconds) => {
    setSave(null);
    setStats({ seconds });
    g.finish(seconds);
  };

  if (g.phase === "play" && game && range) {
    return <SudokuRound key={g.round} init={game} range={range} shell={shell} speak={speak} onGameComplete={onGameComplete} onDone={finish} onLeave={toPick} />;
  }

  if (g.phase === "result" && game && range && stats) {
    return (
      <GameShell {...shell} key="result" confirmExit={false} onBack={toPick}>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <ResultScreen icon="🎉" title={TEXT.done} subtitle={`${range.label} · ${DIFF_LABELS[game.difficulty]}`} unit="seconds" record={g.result}
            stats={[{ label: GAME_TEXT.time, value: formatScore(stats.seconds, "seconds"), tone: "success" }]}
            primary={{ label: BUTTON_TEXT.playAgain, onClick: () => { newGame(game.rangeId, game.puzzleIdx + 1); g.again(); } }}
            secondary={{ label: TEXT.changeRange, onClick: toPick }}>
            {recordSubtitle(g.result, "seconds") && (
              <p style={{ margin: 0, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{recordSubtitle(g.result, "seconds")}</p>
            )}
          </ResultScreen>
        </div>
      </GameShell>
    );
  }

  const savedRange = save ? RANGES.find(r => r.id === save.rangeId) : null;
  return (
    <GameShell {...shell} key="pick" confirmExit={false}>
      <div className="sd-pick">
        <Instruction>{instruction("sudokuNumbers")}</Instruction>
        <div className="sd-diffs" role="radiogroup" aria-label={TEXT.difficulty}>
          {DIFFICULTIES.map(d => (
            <button key={d} type="button" role="radio" aria-checked={g.mode === d} className="sd-diff ex-btn press" onClick={() => g.setMode(d)}>
              {DIFF_LABELS[d]}
            </button>
          ))}
        </div>
        <div className="sd-record" data-record>
          {g.record == null ? GAME_TEXT.noRecord : <>{GAME_TEXT.record}: <strong>{formatScore(g.record, "seconds")}</strong></>}
        </div>
        {save && savedRange && (
          <button type="button" className="sd-resume ex-btn press" onClick={resume} data-resume>
            <span>
              <span className="sd-resume-title">{TEXT.resume}</span>
              <span className="sd-resume-sub">{savedRange.label} · {DIFF_LABELS[save.difficulty ?? "middels"]} · {formatScore(readElapsed(save), "seconds")}</span>
            </span>
            <span aria-hidden="true" style={{ fontSize: 20 }}>→</span>
          </button>
        )}
        <div className="sd-ranges">
          {RANGES.map((r, i) => (
            <button key={r.id} type="button" className="sd-range ex-btn press" data-range={r.id} onClick={() => pick(r.id)}>
              <span>
                <span className="sd-range-label">{r.label}</span>
                <span className="sd-range-desc">{r.desc}</span>
              </span>
              {i === 0 && <span className="sd-range-tag">{TEXT.startHere}</span>}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
