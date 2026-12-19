import { useState, useMemo, useEffect, lazy, Suspense } from "react";
import { GameHeader, GameProgress, CountPill, PromptLabel, OptionButton, GhostButton, Card } from "../components/GameUI.jsx";
import { PrimaryButton } from "./ui.jsx";
import PronunciationFallback from "../components/PronunciationFallback.jsx";
import FeedbackBox from "../components/frame/FeedbackBox.jsx";
import SpeakableWord from "../components/frame/SpeakableWord.jsx";
import { useExitConfirm } from "../components/frame/ExerciseFrame.jsx";
import { recordingSupported } from "../pronunciation/support.js";
import { speak as ttsSpeak, stop as ttsStop } from "../tts.js";
import { logDailyAnswer, logSpeakingAnswer } from "../utils.jsx";
import { REPAIR_PHRASES } from "./phrases.js";
import {
  loadPhraseProgress, savePhraseProgress, recordPhraseAnswer, pickPhraseSession, phraseOptions, phraseStats,
  PHRASE_SESSION_SIZE,
} from "./progress.js";

const PronunciationCoach = lazy(() => import("../components/PronunciationCoach.jsx"));

const shuffled = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export default function RepairPhrasesDrill({ onBack, onComplete }) {
  const [progress, setProgress] = useState(loadPhraseProgress);
  const [session, setSession] = useState(() => pickPhraseSession(REPAIR_PHRASES, loadPhraseProgress()));
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState("pick");        // pick | speak | done
  const [picked, setPicked] = useState(null);
  const [scored, setScored] = useState(false);
  const [coachDown, setCoachDown] = useState(() => (recordingSupported() ? null : "unsupported"));
  const [tally, setTally] = useState({ right: 0, wrong: 0 });

  useEffect(() => () => ttsStop(), []);

  const answered = phase === "done" ? 0 : tally.right + tally.wrong;
  const [requestBack, exitDialog] = useExitConfirm(() => { ttsStop(); onBack(); }, answered);

  const card = session[idx];
  const options = useMemo(() => (card ? phraseOptions(card, REPAIR_PHRASES, 3) : []), [card]);

  const answer = (opt) => {
    if (picked) return;
    const correct = opt.id === card.id;
    setPicked(opt.id);
    setTally(t => ({ right: t.right + (correct ? 1 : 0), wrong: t.wrong + (correct ? 0 : 1) }));
    const next = recordPhraseAnswer(progress, card.id, correct);
    setProgress(next);
    savePhraseProgress(next);
    logDailyAnswer("vocab");
    ttsSpeak(card.fr, { rate: 0.8 });
    setPhase("speak");
  };

  const next = () => {
    ttsStop();
    if (idx + 1 >= session.length) { setPhase("done"); onComplete?.(); return; }
    setIdx(idx + 1);
    setPicked(null);
    setScored(false);
    setPhase("pick");
  };

  const again = () => {
    const due = pickPhraseSession(REPAIR_PHRASES, progress);
    setSession(due.length ? due : shuffled(REPAIR_PHRASES).slice(0, PHRASE_SESSION_SIZE));
    setIdx(0); setPicked(null); setScored(false); setTally({ right: 0, wrong: 0 }); setPhase("pick");
  };

  const wrap = { minHeight: "100dvh", background: "var(--bg)", display: "flex", flexDirection: "column", fontFamily: "var(--font-body)", color: "var(--text)" };

  if (!session.length || phase === "done") {
    const s = phraseStats(REPAIR_PHRASES, progress);
    const noneDue = !session.length;
    return (
      <div style={wrap}>
        <GameHeader onBack={onBack} backLabel="Intervju" title="Reparasjonsfraser" />
        <div style={{ flex: 1, padding: "24px 20px", display: "flex", flexDirection: "column", gap: 16, alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontSize: 44 }} aria-hidden="true">{noneDue ? "👌" : "✅"}</div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 24, textAlign: "center" }}>
            {noneDue ? "Ingenting å øve nå" : `${tally.right} av ${tally.right + tally.wrong} riktig`}
          </div>
          <div style={{ fontSize: 16, color: "var(--text-subtle)", textAlign: "center", lineHeight: 1.5 }}>
            {s.known} av {s.total} fraser sitter.{noneDue ? " Kom tilbake i morgen." : s.due > 0 ? ` ${s.due} er klare for ny runde.` : " Resten kommer tilbake senere."}
          </div>
          <PrimaryButton onClick={again} style={{ width: "100%", maxWidth: 360, minHeight: 60, fontSize: 17 }}>{noneDue ? "Øv likevel" : "Én runde til"}</PrimaryButton>
          <GhostButton onClick={onBack} style={{ width: "100%", maxWidth: 360, minHeight: 60, fontSize: 17 }}>Ferdig</GhostButton>
        </div>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <GameHeader onBack={requestBack} backLabel="Avslutt" title="Reparasjonsfraser" right={<CountPill>{idx + 1}/{session.length}</CountPill>} />
      <GameProgress total={session.length} current={idx} />
      <div style={{ flex: 1, overflowY: "auto", padding: "8px 20px 32px", display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
        {phase === "pick" ? (
          <>
            <PromptLabel>Hva sier du?</PromptLabel>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 22, lineHeight: 1.35, textAlign: "center", maxWidth: 360 }}>{card.situation}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxWidth: 360 }}>
              {options.map(o => (
                <OptionButton key={o.id} onClick={() => answer(o)} align="left" style={{ minHeight: 64, fontSize: 18 }}>{o.fr}</OptionButton>
              ))}
            </div>
          </>
        ) : (
          <>
            <FeedbackBox kind={picked === card.id ? "correct" : "wrong"} title={picked === card.id ? "Riktig" : "Feil. Se riktig frase."} silent style={{ maxWidth: 360, boxSizing: "border-box" }} />
            <Card feature style={{ width: "100%", maxWidth: 360, boxSizing: "border-box", textAlign: "center" }}>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 26, lineHeight: 1.3 }}>{card.fr}</div>
              <div style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, color: "var(--text-subtle)", marginTop: 8 }}>{card.phon}</div>
              <div style={{ fontSize: 16, color: "var(--text-subtle)", marginTop: 6 }}>{card.no}</div>
              <button onClick={() => ttsSpeak(card.fr, { rate: 0.7 })} className="press" style={{ marginTop: 12, minHeight: 56, padding: "0 22px", borderRadius: 14, border: "1.5px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: 16, cursor: "pointer" }}>🔊 Hør</button>
            </Card>
            {card.say !== card.fr && (
              <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", textAlign: "center", maxWidth: 340, lineHeight: 1.5 }}>
                Si den med et eksempelord: «<SpeakableWord text={card.say} lang="fr" rate={0.7} />»
              </div>
            )}
            <PromptLabel>Si den høyt</PromptLabel>
            {!coachDown ? (
              <Suspense fallback={<div style={{ color: "var(--text-subtle)" }}>Laster …</div>}>
                <PronunciationCoach key={card.id} referenceText={card.say} kind="sentence" onUnavailable={setCoachDown}
                  onResult={() => { setScored(true); logSpeakingAnswer(); }} onNext={next} nextLabel={idx + 1 >= session.length ? "Se resultat" : "Neste"} />
              </Suspense>
            ) : (
              <PronunciationFallback reason={coachDown} onRetry={() => setCoachDown(null)} />
            )}
            {(!scored || coachDown) && (
              <GhostButton onClick={next} style={{ width: "100%", maxWidth: 360, minHeight: 56, fontSize: 16 }}>
                {coachDown ? (idx + 1 >= session.length ? "Se resultat" : "Neste") : "Hopp over uttale"}
              </GhostButton>
            )}
          </>
        )}
      </div>
      {exitDialog}
    </div>
  );
}
