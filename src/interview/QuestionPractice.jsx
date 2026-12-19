import { logSpeakingAnswer } from "../utils.jsx";
import { useState, useEffect, lazy, Suspense } from "react";
import { GameHeader, PromptLabel, GhostButton, Card } from "../components/GameUI.jsx";
import PronunciationFallback from "../components/PronunciationFallback.jsx";
import { useBackHandler } from "../components/frame/backGuard.js";
import SpeakableWord from "../components/frame/SpeakableWord.jsx";
import { recordingSupported } from "../pronunciation/support.js";
import { speak as ttsSpeak, stop as ttsStop } from "../tts.js";
import { QUESTIONS, QUESTION_GROUPS } from "./questions.js";
import {
  loadPracticeProgress, savePracticeProgress, recordPracticeAttempt, practiceStats, nextQuestionToPractice,
  isQuestionReady, attemptsToReady, READY_SCORE, READY_STREAK,
} from "./progress.js";

const PronunciationCoach = lazy(() => import("../components/PronunciationCoach.jsx"));

const chip = (ready, score) => ready
  ? { label: "✓ Klar", color: "var(--color-success)", bg: "var(--color-success-bg)", border: "var(--color-success-border)" }
  : score != null
    ? { label: `${score}`, color: "var(--text)", bg: "var(--surface)", border: "var(--border)" }
    : { label: "Ny", color: "var(--text-subtle)", bg: "var(--surface)", border: "var(--border)" };

const smallBtn = { minHeight: 48, padding: "0 16px", borderRadius: 14, border: "1.5px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", cursor: "pointer" };

export default function QuestionPractice({ onBack, onComplete, autoStart = false }) {
  const [progress, setProgress] = useState(loadPracticeProgress);
  // autoStart (Dagens økt): open the next question that is not ready yet straight away.
  const [currentId, setCurrentId] = useState(() => (autoStart ? nextQuestionToPractice(QUESTIONS, loadPracticeProgress())?.id ?? null : null));
  const [showNo, setShowNo] = useState(false);
  const [coachDown, setCoachDown] = useState(() => (recordingSupported() ? null : "unsupported"));
  const [outcome, setOutcome] = useState(null);   // { score, ready, justReady }

  useEffect(() => () => ttsStop(), []);

  const stats = practiceStats(QUESTIONS, progress);
  const wrap = { minHeight: "100dvh", background: "var(--bg)", display: "flex", flexDirection: "column", fontFamily: "var(--font-body)", color: "var(--text)" };

  const open = (id) => { setCurrentId(id); setShowNo(false); setOutcome(null); };
  const toList = () => { ttsStop(); setCurrentId(null); };
  useBackHandler(() => { if (currentId) toList(); else onBack(); return true; });

  // ── List ──────────────────────────────────────────────────────────────────
  if (!currentId) {
    return (
      <div style={wrap}>
        <GameHeader onBack={onBack} backLabel="Intervju" title="Spørsmålstrening" />
        <div style={{ flex: 1, overflowY: "auto", padding: "4px 16px 32px", display: "flex", flexDirection: "column", gap: 10 }}>
          <Card style={{ textAlign: "center" }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 26 }}>{stats.ready} av {stats.total} klare</div>
            <div aria-hidden="true" style={{ height: 8, borderRadius: 4, background: "var(--border)", margin: "12px 0 8px", overflow: "hidden" }}>
              <div style={{ width: `${stats.percent}%`, height: "100%", background: "var(--color-success)" }} />
            </div>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.5 }}>Klar = {READY_STREAK} forsøk på {READY_SCORE} eller mer</div>
            {nextQuestionToPractice(QUESTIONS, progress) && (
              <button onClick={() => open(nextQuestionToPractice(QUESTIONS, progress).id)} className="press" style={{ ...smallBtn, marginTop: 12, minHeight: 56, width: "100%", background: "var(--cream)", color: "var(--bg)", border: "none", fontWeight: 700, fontSize: 17 }}>
                {stats.practised ? "Neste spørsmål" : "Start"}
              </button>
            )}
          </Card>
          {QUESTION_GROUPS.map(g => (
            <div key={g.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <PromptLabel style={{ marginTop: 12 }}>{g.label}</PromptLabel>
              {QUESTIONS.filter(q => q.group === g.id).map(q => {
                const e = progress[q.id];
                const c = chip(isQuestionReady(e), e?.last);
                return (
                  <div key={q.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button onClick={() => open(q.id)} className="press" style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, textAlign: "left", minHeight: 64, padding: "12px 14px", borderRadius: 14, border: "1.5px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontFamily: "var(--font-body)", cursor: "pointer" }}>
                    <span lang="fr" style={{ flex: 1, fontSize: 17, lineHeight: 1.4 }}>{q.fr}</span>
                    <span style={{ flexShrink: 0, minWidth: 56, textAlign: "center", fontSize: "var(--ex-small-size)", fontWeight: 700, padding: "6px 8px", borderRadius: 10, background: c.bg, border: `1.5px solid ${c.border}`, color: c.color }}>{c.label}</span>
                  </button>
                  <SpeakableWord text={q.fr} lang="fr" iconSize={22} style={{ justifyContent: "center", gap: 0, flexShrink: 0 }}>{""}</SpeakableWord>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── Practice one question ─────────────────────────────────────────────────
  const q = QUESTIONS.find(x => x.id === currentId);
  const entry = progress[q.id];
  const next = nextQuestionToPractice(QUESTIONS, progress, q.id);

  const handleResult = (summary) => {
    logSpeakingAnswer();
    const before = isQuestionReady(progress[q.id]);
    const updated = recordPracticeAttempt(progress, q.id, summary.pron);
    if (updated === progress) { setOutcome(null); return; }
    setProgress(updated);
    savePracticeProgress(updated);
    const ready = isQuestionReady(updated[q.id]);
    setOutcome({ score: Math.round(summary.pron), ready, justReady: ready && !before });
    if (ready && !before) onComplete?.();
  };

  const toNext = () => { if (next) open(next.id); else toList(); };
  const left = attemptsToReady(entry);

  return (
    <div style={wrap}>
      <GameHeader onBack={toList} backLabel="Liste" title="Spørsmålstrening" />
      <div style={{ flex: 1, overflowY: "auto", padding: "4px 20px 32px", display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
        <PromptLabel>{QUESTION_GROUPS.find(g => g.id === q.group)?.label}</PromptLabel>
        <Card feature style={{ width: "100%", maxWidth: 360, boxSizing: "border-box", textAlign: "center" }}>
          <div lang="fr" style={{ fontFamily: "var(--font-display)", fontSize: 25, lineHeight: 1.35 }}>{q.fr}</div>
          <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", marginTop: 10, lineHeight: 1.5 }}>{q.phon}</div>
          {showNo && <div style={{ fontSize: 16, marginTop: 10, lineHeight: 1.5 }}>{q.no}</div>}
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 14, flexWrap: "wrap" }}>
            <button onClick={() => ttsSpeak(q.fr, { rate: 0.85 })} style={smallBtn}>🔊 Hør</button>
            <button onClick={() => ttsSpeak(q.fr, { rate: 0.55 })} style={smallBtn} aria-label="Hør sakte">🐢 Sakte</button>
            <button onClick={() => setShowNo(v => !v)} aria-pressed={showNo} style={smallBtn}>🇳🇴 {showNo ? "Skjul" : "Vis norsk"}</button>
          </div>
        </Card>

        <div style={{ fontSize: "var(--ex-body-size)", textAlign: "center", color: "var(--text-subtle)", lineHeight: 1.5 }} role="status">
          {isQuestionReady(entry)
            ? "✓ Klar. Du kan øve mer når du vil."
            : left === READY_STREAK ? `Klar etter ${READY_STREAK} forsøk på ${READY_SCORE} eller mer.` : `Ett forsøk til på ${READY_SCORE}+, så er den klar.`}
        </div>

        <PromptLabel>Si spørsmålet høyt</PromptLabel>
        {!coachDown ? (
          <Suspense fallback={<div style={{ color: "var(--text-subtle)" }}>Laster …</div>}>
            <PronunciationCoach key={q.id} referenceText={q.fr} kind="sentence" onUnavailable={setCoachDown}
              onResult={handleResult} onNext={toNext} nextLabel={next ? "Neste" : "Til listen"} />
          </Suspense>
        ) : (
          <>
            <PronunciationFallback reason={coachDown} onRetry={() => setCoachDown(null)} />
            <div style={{ fontSize: "var(--ex-small-size)", lineHeight: 1.4, color: "var(--text-subtle)", textAlign: "center", maxWidth: 320 }}>Uten uttalescore kan ikke spørsmålet markeres som klart.</div>
          </>
        )}
        {outcome && (
          <div role="status" style={{ fontSize: 16, fontWeight: 600, textAlign: "center", color: outcome.ready ? "var(--color-success)" : "var(--text)" }}>
            {outcome.justReady ? `✓ Spørsmålet er klart! ${outcome.score}/100` : outcome.ready ? `✓ ${outcome.score}/100` : outcome.score >= READY_SCORE ? `${outcome.score}/100. Ett til, så er den klar.` : `${outcome.score}/100. Prøv igjen for ${READY_SCORE}+.`}
          </div>
        )}
        <GhostButton onClick={toList} style={{ width: "100%", maxWidth: 360, minHeight: 56 }}>Til listen</GhostButton>
      </div>
    </div>
  );
}
