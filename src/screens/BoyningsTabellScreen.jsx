import { useState, useEffect, useRef } from "react";
import BottomNav from "../components/BottomNav.jsx";
import { checkQuizAnswer, logDailyAnswer, logGrammarSession } from "../utils.jsx";
import { formLabels, langCode } from "../content.js";
import {
  ExerciseFrame, EmptyState, AnswerInput, FeedbackBox, AnswerLine, SpeakableWord, PrimaryButton, ActionBar, useRetryOnce,
  instruction, FEEDBACK_TEXT, BUTTON_TEXT,
} from "../components/frame/index.js";
import { useFocusPrimary } from "./useFocusPrimary.js";
import { personLabel } from "./verbPerson.js";

// French defaults; the active language may override (e.g. German tenses + komp/sup).
const FORM_TYPE_LABELS = formLabels || {
  n: "Singulier",
  np: "Pluriel",
  "adj-f": "Féminin",
  "adj-mp": "Masc. pluriel",
  "adj-fp": "Fém. pluriel",
  pr: "Présent",
  pc: "Passé composé",
  imp: "Imparfait",
  f: "Futur simple",
  c: "Conditionnel",
  impv: "Impératif",
  pp: "Participe passé",
};

// komp/sup are German adjective forms; harmless extras for French (no such forms).
const TYPE_ORDER = ["n", "np", "adj-f", "adj-mp", "adj-fp", "komp", "sup", "pr", "pc", "imp", "f", "c", "impv", "pp"];

const VERB_TYPES = ["pr", "pc", "imp", "f", "c", "impv"];

function groupForms(forms) {
  const byType = {};
  const persons = {};
  for (const [form, type, translation] of (forms || [])) {
    if (!byType[type]) { byType[type] = []; persons[type] = []; }
    byType[type].push(form);
    persons[type].push(VERB_TYPES.includes(type) ? personLabel(type, translation) : "");
  }
  return TYPE_ORDER
    .filter(t => byType[t])
    .map(t => ({ type: t, label: FORM_TYPE_LABELS[t] || t, forms: byType[t], persons: persons[t] }));
}

// Same rules as the other grammar answers (accents/umlauts per language and profile);
// a near miss is wrong in the table.
export function checkForm(input, expected) {
  const res = checkQuizAnswer(input, { fr: expected, no: expected }, true, { strictParticles: true });
  return res === "correct" ? "correct" : "wrong";
}

function cellKey(type, idx) {
  return `${type}:${idx}`;
}

function WordTypeTag({ groups }) {
  const hasVerb = groups.some(g => ["pr", "pc", "imp", "f", "c", "impv", "pp"].includes(g.type));
  const hasNoun = groups.some(g => ["n", "np"].includes(g.type));
  const hasAdj = groups.some(g => g.type.startsWith("adj-"));
  if (hasVerb) return <span style={{ fontSize: 10, color: "var(--cream-deep)", background: "rgba(130,140,200,0.15)", borderRadius: 4, padding: "1px 6px", letterSpacing: 0.5 }}>verb</span>;
  if (hasAdj) return <span style={{ fontSize: 10, color: "var(--cream-deep)", background: "rgba(200,160,100,0.15)", borderRadius: 4, padding: "1px 6px", letterSpacing: 0.5 }}>adj.</span>;
  if (hasNoun) return <span style={{ fontSize: 10, color: "var(--cream-deep)", background: "rgba(100,180,150,0.15)", borderRadius: 4, padding: "1px 6px", letterSpacing: 0.5 }}>subst.</span>;
  return null;
}

export default function BoyningsTabellScreen({ words, grammarWords = [], onBack, speak, screen, showWords, onNav }) {
  const allWords = [...words, ...grammarWords]
    .filter(w => w.forms?.length > 0)
    .sort((a, b) => (b.forms?.length || 0) - (a.forms?.length || 0));

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [mode, setMode] = useState("learn");
  const [results, setResults] = useState({});
  const [activeCell, setActiveCell] = useState(null);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [checkResult, setCheckResult] = useState("");
  const [sessionDone, setSessionDone] = useState(false);
  const [secondInput, setSecondInput] = useState("");
  const [attempt, setAttempt] = useState(0);
  const retry = useRetryOnce({ enabled: true, firstResult: checked ? checkResult : null, resetKey: `${selectedIdx}|${attempt}` });

  const word = allWords[selectedIdx];
  const groups = word ? groupForms(word.forms) : [];
  const totalCells = groups.reduce((s, g) => s + g.forms.length, 0);
  const correctCount = Object.values(results).filter(r => r === "correct").length;
  const isComplete = mode === "test" && totalCells > 0 && correctCount === totalCells;

  useEffect(() => {
    setResults({});
    setActiveCell(null);
    setInput("");
    setChecked(false);
    setCheckResult("");
    setMode("learn");
    setSessionDone(false);
  }, [selectedIdx]);

  useEffect(() => {
    if (isComplete && !sessionDone) {
      logGrammarSession();
      setSessionDone(true);
    }
  }, [isComplete, sessionDone]);

  useFocusPrimary(retry.stage === "done" && !!activeCell, attempt);

  // The finished message and «Neste ord» sit under the table, below the fold.
  const completeRef = useRef(null);
  useEffect(() => {
    if (isComplete && !activeCell) completeRef.current?.scrollIntoView?.({ block: "center" });
  }, [isComplete, activeCell]);

  const handleCellTap = (type, idx, form) => {
    if (mode === "learn") {
      speak?.(form, 0.85);
      return;
    }
    if (results[cellKey(type, idx)] === "correct") return;
    openCell({ type, idx, expected: form, person: groups.find(g => g.type === type).persons[idx] });
  };

  const openCell = (cell) => {
    setActiveCell(cell);
    setAttempt(a => a + 1);
    setSecondInput("");
    setInput("");
    setChecked(false);
    setCheckResult("");
  };

  const handleSubmit = () => {
    if (!input.trim() || !activeCell || checked) return;
    const res = checkForm(input, activeCell.expected);
    setChecked(true);
    setCheckResult(res);
    setResults(prev => ({ ...prev, [cellKey(activeCell.type, activeCell.idx)]: res }));
    if (res === "correct") logDailyAnswer("grammar");
  };

  // Second try counts as an answer; the cell keeps the result of the first try.
  const submitSecond = () => {
    if (!secondInput.trim() || retry.stage !== "retry") return;
    const res = checkForm(secondInput, activeCell.expected);
    retry.submitSecond(res, secondInput);
    if (res === "correct") logDailyAnswer("grammar");
  };

  const handleNext = () => {
    const allCells = [];
    for (const g of groups) {
      g.forms.forEach((form, i) => allCells.push({ type: g.type, idx: i, expected: form, person: g.persons[i] }));
    }
    const updatedResults = { ...results, [cellKey(activeCell.type, activeCell.idx)]: checkResult };
    const remaining = allCells.filter(c => updatedResults[cellKey(c.type, c.idx)] !== "correct");
    if (remaining.length === 0) {
      setActiveCell(null);
      return;
    }
    openCell(remaining[0]);
  };

  const startTest = () => {
    setMode("test");
    setResults({});
    setActiveCell(null);
    setInput("");
    setChecked(false);
    setCheckResult("");
    setSessionDone(false);
  };

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;

  if (!word) {
    return (
      <ExerciseFrame title="Bøyningstabellen" icon="◑" onBack={onBack} bottomNav={bottomNav}>
        <EmptyState icon="◑" message="Ingen ord med bøyningsformer ennå. Gjør Dagens gloser for å lære ord med former." />
      </ExerciseFrame>
    );
  }

  const testing = mode === "test";
  const effectKey = `${selectedIdx}|${attempt}|${retry.stage}`;
  const prompt = activeCell
    ? `${FORM_TYPE_LABELS[activeCell.type] || activeCell.type}${activeCell.person ? ` · ${activeCell.person} ___` : ""}`
    : "";
  const answerField = (value, onChange, onSubmit, key) => (
    <>
      <AnswerInput key={key} value={value} onChange={onChange} onSubmit={onSubmit} placeholder="Skriv bøyningsformen…" label={prompt} lang={langCode} />
    </>
  );

  const answerPanel = testing && activeCell && (
    <div style={{ flexShrink: 0, maxHeight: "60dvh", overflowY: "auto", padding: "12px 16px max(16px, env(safe-area-inset-bottom, 0px))", background: "var(--surface)", borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      {retry.stage !== "done" && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{prompt}</div>}
      {retry.stage === "answer" && answerField(input, setInput, handleSubmit, attempt)}
      {retry.stage === "retry" && (
        <>
          <FeedbackBox kind="retry" effectKey={effectKey}>
            <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{input}</AnswerLine>
          </FeedbackBox>
          {answerField(secondInput, setSecondInput, submitSecond, `${attempt}-retry`)}
        </>
      )}
      {retry.stage === "done" && (
        <>
          <FeedbackBox kind={retry.result} effectKey={effectKey}
            title={retry.usedRetry && retry.result === "correct" ? FEEDBACK_TEXT.correctOnRetry : undefined}>
            {retry.result === "wrong" && (
              <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>
                <SpeakableWord text={activeCell.expected} speak={speak} />
              </AnswerLine>
            )}
          </FeedbackBox>
        </>
      )}
      {retry.stage !== "done" && (
        <button className="ex-btn" onClick={() => setActiveCell(null)}
          style={{ background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", padding: "0 12px", minHeight: 44 }}>
          Avbryt
        </button>
      )}
    </div>
  );

  const primary = retry.stage === "answer" ? { label: BUTTON_TEXT.check, onClick: handleSubmit, disabled: !input.trim() }
    : retry.stage === "retry" ? { label: BUTTON_TEXT.check, onClick: submitSecond, disabled: !secondInput.trim() }
    : { label: BUTTON_TEXT.next, onClick: handleNext };

  return (
    <ExerciseFrame
      title="Bøyningstabellen" icon="◑" onBack={onBack}
      progress={testing && totalCells > 0 ? { done: correctCount, total: totalCells } : null}
      answered={testing ? Object.keys(results).length : 0} confirmExit={!isComplete}
      instruction={testing && !isComplete ? instruction("fillTable") : null}
      bottomNav={answerPanel ? <>{answerPanel}<ActionBar primary={primary} /></> : bottomNav}>
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "var(--ex-gap)", paddingBottom: answerPanel ? 0 : 66 }}>
        {/* Word navigation */}
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button onClick={() => setSelectedIdx(i => Math.max(0, i - 1))} disabled={selectedIdx === 0}
            style={{ background: "none", border: "none", color: selectedIdx === 0 ? "var(--border)" : "var(--cream)", fontSize: 22, cursor: selectedIdx === 0 ? "default" : "pointer", padding: "4px 6px", minWidth: 44, minHeight: 44, lineHeight: 1, flexShrink: 0 }}>‹</button>

          <div style={{ flex: 1, textAlign: "center", padding: "0 4px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              <SpeakableWord text={word.fr} speak={speak} style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 22, color: "var(--text)" }} />
              <WordTypeTag groups={groups} />
            </div>
            <div style={{ fontSize: 12, color: "var(--text-subtle)", marginTop: 1 }}>
              {word.no}{word.phonetic ? <> · <em>{word.phonetic}</em></> : ""}
            </div>
            <select aria-label="Velg ord" value={selectedIdx} onChange={e => setSelectedIdx(Number(e.target.value))}
              style={{ marginTop: 4, minHeight: 44, maxWidth: "100%", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: 14, padding: "0 10px" }}>
              {allWords.map((w, i) => <option key={i} value={i}>{i + 1} / {allWords.length}: {w.fr}</option>)}
            </select>
          </div>

          <button onClick={() => setSelectedIdx(i => Math.min(allWords.length - 1, i + 1))} disabled={selectedIdx === allWords.length - 1}
            style={{ background: "none", border: "none", color: selectedIdx === allWords.length - 1 ? "var(--border)" : "var(--cream)", fontSize: 22, cursor: selectedIdx === allWords.length - 1 ? "default" : "pointer", padding: "4px 6px", minWidth: 44, minHeight: 44, lineHeight: 1, flexShrink: 0 }}>›</button>
        </div>

        {/* Mode toggle */}
        <div style={{ display: "flex", borderRadius: 10, overflow: "hidden", border: "1px solid var(--border)" }}>
          <button onClick={() => { setMode("learn"); setActiveCell(null); setInput(""); setChecked(false); }}
            style={{ flex: 1, background: mode === "learn" ? "var(--cream)" : "none", border: "none", color: mode === "learn" ? "var(--bg)" : "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: 13, padding: "9px", minHeight: 44, cursor: "pointer", fontWeight: mode === "learn" ? 600 : 400 }}>
            📖 Lær
          </button>
          <button onClick={startTest}
            style={{ flex: 1, background: mode === "test" ? "var(--cream)" : "none", border: "none", color: mode === "test" ? "var(--bg)" : "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: 13, padding: "9px", minHeight: 44, cursor: "pointer", fontWeight: mode === "test" ? 600 : 400 }}>
            ✏️ Test
          </button>
        </div>

        <div>
        {mode === "learn" && (
          <div style={{ fontSize: 12, color: "var(--text-subtle)", marginBottom: 12, textAlign: "center" }}>
            Trykk på en form for å høre uttalen
          </div>
        )}
        {mode === "test" && !activeCell && !isComplete && (
          <div style={{ fontSize: 12, color: "var(--text-subtle)", marginBottom: 12, textAlign: "center" }}>
            Trykk på et felt for å teste deg
          </div>
        )}

        {groups.map(group => (
          <div key={group.type} style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 10, color: "var(--cream-deep)", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 8, paddingBottom: 4, borderBottom: "1px solid var(--border)" }}>
              {group.label}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {group.forms.map((form, idx) => {
                const key = cellKey(group.type, idx);
                const res = results[key];
                const isActive = activeCell?.type === group.type && activeCell?.idx === idx;
                const isCorrect = res === "correct";
                const isWrong = res === "wrong" && !isActive;

                let bg = "var(--surface)";
                let border = "var(--border)";
                let textColor = "var(--text)";
                if (isCorrect) { bg = "var(--fb-correct-bg)"; border = "var(--fb-correct-border)"; textColor = "var(--fb-correct)"; }
                else if (isWrong) { bg = "var(--fb-wrong-bg)"; border = "var(--fb-wrong-border)"; textColor = "var(--fb-wrong)"; }
                else if (isActive) { bg = "var(--accent-bg)"; border = "var(--cream)"; }

                const showForm = mode === "learn" || isCorrect || isWrong || isActive;

                return (
                  <button key={idx} onClick={() => handleCellTap(group.type, idx, form)} disabled={isCorrect}
                    style={{ background: bg, border: `1px solid ${border}`, borderRadius: 10, padding: "11px 14px", minHeight: "var(--ex-touch)", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: isCorrect ? "default" : "pointer", fontFamily: "var(--font-body)", textAlign: "left", width: "100%", transition: "all 0.15s" }}>
                    <span style={{ fontSize: "var(--ex-body-size)", fontStyle: "italic", fontFamily: "var(--font-display)", color: textColor, letterSpacing: "-0.1px" }}>
                      {showForm ? form : group.persons[idx] ? `${group.persons[idx]} ___` : "· · ·"}
                    </span>
                    <span style={{ fontSize: 14, flexShrink: 0, marginLeft: 8 }}>
                      {mode === "learn"
                        ? <span style={{ color: "var(--cream-deep)", fontSize: 13 }}>🔊</span>
                        : isCorrect ? <span style={{ color: "var(--fb-correct)" }}>✓</span>
                        : isWrong ? <span style={{ color: "var(--fb-wrong)" }}>✗</span>
                        : isActive ? <span style={{ color: "var(--cream)" }}>✏</span>
                        : <span style={{ color: "var(--border)" }}>○</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {isComplete && (
          <div ref={completeRef} style={{ textAlign: "center", padding: "28px 0 16px" }}>
            <div style={{ fontSize: 44 }}>🎉</div>
            <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 20, color: "var(--cream)", marginTop: 10 }}>Alle former riktige!</div>
            <div style={{ fontSize: 13, color: "var(--text-subtle)", marginTop: 4 }}>{totalCells} av {totalCells} mestret</div>
            <div style={{ marginTop: 20, display: "flex", justifyContent: "center" }}>
              <PrimaryButton reveal onClick={() => setSelectedIdx(i => Math.min(allWords.length - 1, i + 1))}>Neste ord</PrimaryButton>
            </div>
          </div>
        )}
        </div>
      </div>
    </ExerciseFrame>
  );
}
