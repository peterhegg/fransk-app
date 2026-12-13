import { useState, useEffect, useMemo, useRef } from "react";
import { logDailyAnswer, logGameSession, loadUserProfile } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode, langNameNo } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import AiFeedback from "../components/AiFeedback.jsx";
import { Dock } from "../components/GameUI.jsx";
import {
  GameShell, ResultScreen, NotEnoughWords, Instruction, AnswerInput, AnswerLine, PrimaryButton, SpeakableWord,
  FeedbackIcon, ExitConfirm, effectPrefs, useBackHandler, useGameClock, useGameRecord, sizeMode, loadRecord, formatScore,
  BUTTON_TEXT, EXIT_TEXT, FEEDBACK_TEXT, GAME_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import {
  MIN_WORDS, MAX_WORDS, eligibleWords, makeCrossword, wordOrder, filledCount, anyTyped, isFilled, nextUnfilledId, stepId,
  wordForCell, cellLetter, sanitizeTyped, checkAnswers, isPerfect, shownTyped, buildExplainPrompt, cellSizeFor,
} from "./kryssordLogic.js";
import { recordSubtitle } from "./spillALogic.js";
import "../styles/spill-b.css";

// Local wording until the shared text file gets these (see the report of package B).
const TEXT = {
  instruction: "Trykk et hint og skriv ordet.",
  filled: (n, total) => `${n} av ${total} ord fylt ut`,
  letters: (n) => `${n} bokstaver`,
  across: "→ Bortover",
  down: "↓ Nedover",
  newLabel: "Nytt ↺",
  newAria: "Nytt kryssord",
  newTitle: "Vil du lage et nytt kryssord?",
  newBody: "Det du har skrevet blir ikke lagret.",
  newLeave: "Nytt kryssord",
  nextWord: "Neste ord",
  perfect: "Perfekt!",
  recordNote: "Tiden blir rekord bare når alle ordene er riktige.",
  recordSize: (words) => `Rekorden gjelder kryssord med ${words} ord.`,
};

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

function KryssordRound({ board, lang, shell, onFinish, onNew }) {
  const { cw } = board;
  const order = useMemo(() => wordOrder(cw.words), [cw]);
  const across = order.filter(w => w.dir === "across");
  const down = order.filter(w => w.dir === "down");
  const starts = useMemo(() => Object.fromEntries(cw.words.map(w => [`${w.row},${w.col}`, w.number])), [cw]);
  const [typed, setTyped] = useState({});
  const [selected, setSelected] = useState(order[0].id);
  const [seconds, setSeconds] = useState(0);
  const [askNew, setAskNew] = useState(false);
  const inputRef = useRef(null);
  const blockRef = useRef(null);
  const viewport = useViewport();

  useGameClock(() => setSeconds(s => s + 1));
  useBackHandler(() => { setAskNew(false); return true; }, askNew);
  useEffect(() => { if (inputRef.current) inputRef.current.enterKeyHint = "next"; }, []);

  const total = cw.words.length;
  const filled = filledCount(cw.words, typed);
  const current = cw.words.find(w => w.id === selected);
  const size = cellSizeFor(cw.cols, cw.rows, viewport.width, viewport.height);
  const clock = formatScore(seconds, "seconds");
  // Same test as the bottom menu: a keyboard is open when the visible height is small. The check button waits then.
  const keyboardOpen = viewport.height < window.screen.height * 0.75;

  // Picks a word, opens the keyboard (inside the tap, so Android shows it) and brings the grid and field to the top.
  const pick = (id) => {
    setSelected(id);
    inputRef.current?.focus({ preventScroll: true });
    blockRef.current?.scrollIntoView?.({ block: "start", behavior: effectPrefs().animation ? "smooth" : "auto" });
  };
  const onType = (value) => setTyped(prev => ({ ...prev, [selected]: sanitizeTyped(value, lang, current.fr.length) }));
  // Enter: on to the next word that is not filled; when everything is filled, close the keyboard.
  const advance = () => {
    const next = nextUnfilledId(order, typed, selected);
    if (next != null) setSelected(next);
    else if (filled === total) inputRef.current?.blur();
  };
  const stepNext = () => {
    setSelected(stepId(order, selected, 1));
    inputRef.current?.focus({ preventScroll: true });
  };
  const requestNew = () => (anyTyped(typed) ? setAskNew(true) : onNew());
  const check = () => onFinish({ ...checkAnswers(cw.words, typed), seconds: Math.max(1, seconds) });

  const hintRow = (w) => {
    const t = typed[w.id] || "";
    return (
      <button key={w.id} type="button" className="kw-hint ex-btn press" aria-pressed={w.id === selected} data-word-id={w.id} onClick={() => pick(w.id)}>
        <span><span className="kw-hint-num">{w.number}.</span> {w.hint}</span>
        <span className="kw-hint-state" data-typed={t ? "true" : "false"} lang={t ? langCode : undefined}>
          {t ? (isFilled(w, typed) ? t : `${t}…`) : TEXT.letters(w.fr.length)}
        </span>
      </button>
    );
  };

  return (
    <GameShell {...shell} progress={{ done: filled, total }} answered={anyTyped(typed) ? 1 : 0}
      right={<button type="button" className="kw-new ex-btn press" onClick={requestNew} aria-label={TEXT.newAria}>{TEXT.newLabel}</button>}>
      <Instruction>{TEXT.instruction}</Instruction>

      <div className="kw-sticky" ref={blockRef}>
        <div className="kw-board" style={{ "--kw": `${size}px` }} role="group" aria-label="Kryssord">
          {cw.grid.map((row, r) => (
            <div className="kw-row" key={r}>
              {row.map((cell, c) => {
                if (!cell) return <div key={c} className="kw-blocked" aria-hidden="true" />;
                const letter = cellLetter(cell, r, c, cw.words, typed, selected);
                const number = starts[`${r},${c}`];
                return (
                  <button key={c} type="button" className="kw-cell ex-btn" data-selected={cell.wordIds.includes(selected)} data-numbered={number ? "true" : undefined}
                    aria-label={`Rute ${r + 1}, ${c + 1}${letter ? `: ${letter}` : ""}`}
                    onClick={() => pick(wordForCell(cell, selected))}>
                    {number && <span className="kw-num" aria-hidden="true">{number}</span>}
                    <span lang={langCode}>{letter}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="kw-status">
          <span data-progress>{TEXT.filled(filled, total)}</span>
          <span aria-label={`Tid ${clock}`}>{clock}</span>
        </div>
        <div className="kw-clue" data-clue>
          <span className="kw-clue-text"><strong>{current.number}{current.dir === "across" ? " →" : " ↓"}</strong> {current.hint}</span>
          <span className="kw-clue-len">{TEXT.letters(current.fr.length)}</span>
        </div>
        <div className="kw-entry">
          <AnswerInput value={typed[selected] || ""} onChange={onType} onSubmit={advance} inputRef={inputRef} autoFocus={false}
            placeholder={`Skriv på ${langNameNo}…`} label={`Ord ${current.number}`} lang={langCode} />
          <button type="button" className="kw-next ex-btn press" aria-label={TEXT.nextWord}
            onMouseDown={e => e.preventDefault()} onClick={stepNext}>→</button>
        </div>
      </div>

      <div className="kw-clues">
        {[[TEXT.across, across], [TEXT.down, down]].map(([label, list]) => list.length > 0 && (
          <section className="kw-group" key={label}>
            <h2 className="kw-group-title">{label}</h2>
            {list.map(hintRow)}
          </section>
        ))}
      </div>

      {anyTyped(typed) && !keyboardOpen && (
        <Dock>
          <div className="kw-dock">
            <PrimaryButton onClick={check}>{BUTTON_TEXT.check}</PrimaryButton>
          </div>
        </Dock>
      )}
      {askNew && (
        <ExitConfirm title={TEXT.newTitle} body={TEXT.newBody} stayLabel={EXIT_TEXT.stay} leaveLabel={TEXT.newLeave}
          onStay={() => setAskNew(false)} onLeave={() => { setAskNew(false); onNew(); }} />
      )}
    </GameShell>
  );
}

function WrongWords({ wrongWords, speak }) {
  return (
    <section className="kw-wrong" data-wrong-words>
      <h2 className="kw-wrong-title">{RESULT_TEXT.wrongWords}</h2>
      {wrongWords.map(({ word, typed }) => (
        <div className="kw-wrong-card" key={word.fr} data-wrong>
          <div className="kw-wrong-hint"><FeedbackIcon kind="wrong" size={20} /><span>{word.hint}</span></div>
          <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{shownTyped(word, typed) || "–"}</AnswerLine>
          <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={langCode}>
            <SpeakableWord text={word.shown} speak={speak}>{word.shown}</SpeakableWord>
          </AnswerLine>
        </div>
      ))}
    </section>
  );
}

export default function KryssordScreen({ words, onBack, isOnline, speak, screen, showWords, onNav, onGameComplete }) {
  const lang = getActiveLang();
  const g = useGameRecord("kryssord", { better: "lower", startPhase: "play" });
  const eligible = eligibleWords(words, lang);
  const [board, setBoard] = useState(() => ({ id: 0, cw: makeCrossword(eligible) }));
  const [stats, setStats] = useState(null);
  // Each new view starts at the top (the round was scrolled to the hint list).
  useEffect(() => { window.scrollTo?.(0, 0); }, [stats]);

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const shell = { title: "Kryssord", icon: "🔤", onBack, bottomNav };
  const regenerate = () => setBoard(b => ({ id: b.id + 1, cw: makeCrossword(eligibleWords(words, lang)) }));

  const finishRound = (res) => {
    logGameSession(res.total);
    for (let i = 0; i < res.correct; i++) logDailyAnswer("vocab");
    onGameComplete?.();
    setStats(res);
    if (isPerfect(res)) g.finish(res.seconds, sizeMode(res.total, MAX_WORDS));   // the time is a record only when every word is right
  };
  const again = () => { setStats(null); regenerate(); g.again(); };

  if (!board.cw) {
    // Fewer usable words than the game needs, or words that never cross (then one more word helps).
    const need = eligible.length < MIN_WORDS ? MIN_WORDS : eligible.length + 1;
    return (
      <GameShell {...shell} key="empty" confirmExit={false}>
        <NotEnoughWords have={eligible.length} need={need} onBack={onBack} />
      </GameShell>
    );
  }

  if (stats) {
    const perfect = isPerfect(stats);
    return (
      <GameShell {...shell} key="result" confirmExit={false}>
        <ResultScreen icon={perfect ? "🎉" : "🎯"} title={perfect ? TEXT.perfect : undefined} unit="seconds"
          record={perfect ? g.result ?? undefined : { isRecord: false, previous: loadRecord("kryssord", sizeMode(stats.total, MAX_WORDS))?.score ?? null }}
          subtitle={perfect ? recordSubtitle(g.result, "seconds") : TEXT.recordNote}
          stats={[
            { label: RESULT_TEXT.correct, value: stats.correct, tone: "success" },
            { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" },
            { label: GAME_TEXT.time, value: formatScore(stats.seconds, "seconds"), tone: "neutral" },
          ]}
          primary={{ label: BUTTON_TEXT.playAgain, onClick: again }}
          secondary={{ label: GAME_TEXT.home, onClick: () => onNav("home") }}>
          <p style={{ margin: 0, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{TEXT.recordSize(stats.total)}</p>
        </ResultScreen>
        {!perfect && <WrongWords wrongWords={stats.wrongWords} speak={speak} />}
        {!perfect && (
          <AiFeedback isOnline={isOnline} resetKey={board.id} style={{ maxWidth: "100%", minHeight: 44, fontSize: "var(--ex-small-size)", padding: "10px 16px" }}
            buildPrompt={() => buildExplainPrompt({ lang, level: loadUserProfile().level || "A1/A2", wrongWords: stats.wrongWords })} />
        )}
      </GameShell>
    );
  }

  return <KryssordRound key={`${g.round}-${board.id}`} board={board} lang={lang} shell={shell} onFinish={finishRound} onNew={regenerate} />;
}
