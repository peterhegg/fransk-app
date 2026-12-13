import { useState, lazy, Suspense } from "react";
import { useBackHandler } from "../components/frame/backGuard.js";
import BottomNav from "../components/BottomNav.jsx";
import { IcoArrow, IcoChat, IcoSpeak, IcoMic } from "../components/Icons.jsx";
import { brand } from "../content.js";
import { REPAIR_PHRASES } from "../interview/phrases.js";
import { loadPhraseProgress, phraseStats, loadInterviewSessions, sessionStats, loadPracticeProgress, practiceStats } from "../interview/progress.js";
import { QUESTIONS } from "../interview/questions.js";

const RepairPhrasesDrill = lazy(() => import("../interview/RepairPhrasesDrill.jsx"));
const QuestionPractice = lazy(() => import("../interview/QuestionPractice.jsx"));
const InterviewSimulator = lazy(() => import("../interview/InterviewSimulator.jsx"));

// Interview hub — entry point from Snakk. Each mode is a view inside this screen so App.jsx
// needs a single route. Sub-views own their own header and back button.
// initialView: Dagens økt opens a sub-view directly; leaving it then goes back to Hjem (onBack).
export default function InterviewScreen({ onBack, onComplete, initialView = "hub", ...navProps }) {
  const [view, setView] = useState(initialView);
  const toHub = () => (initialView !== "hub" ? onBack() : setView("hub"));
  // The sub-views answer the phone's back button themselves.
  useBackHandler(() => { onBack(); return true; }, view === "hub");

  if (view === "phrases") {
    return (
      <Suspense fallback={<div style={{ padding: 40, color: "var(--text-subtle)" }}>Laster …</div>}>
        <RepairPhrasesDrill onBack={toHub} onComplete={onComplete} />
      </Suspense>
    );
  }

  if (view === "practice") {
    return (
      <Suspense fallback={<div style={{ padding: 40, color: "var(--text-subtle)" }}>Laster …</div>}>
        <QuestionPractice onBack={toHub} onComplete={onComplete} autoStart={initialView === "practice"} />
      </Suspense>
    );
  }

  if (view === "simulator") {
    return (
      <Suspense fallback={<div style={{ padding: 40, color: "var(--text-subtle)" }}>Laster …</div>}>
        <InterviewSimulator onBack={toHub} onComplete={onComplete} />
      </Suspense>
    );
  }

  const sessions = sessionStats(loadInterviewSessions());
  const qs = practiceStats(QUESTIONS, loadPracticeProgress());
  const ps = phraseStats(REPAIR_PHRASES, loadPhraseProgress());
  const entries = [
    { id: "simulator", label: "Intervjusimulator", sub: sessions.count ? `Intervju en fiktiv forfatter. ${sessions.count} gjennomført` : "Intervju en fiktiv forfatter på fransk", Icon: IcoSpeak },
    { id: "practice", label: "Spørsmålstrening", sub: `Si spørsmålene høyt og få uttalescore. ${qs.ready} av ${qs.total} klare`, Icon: IcoMic },
    { id: "phrases", label: "Reparasjonsfraser", sub: `«Kan du gjenta?» og mer. ${ps.known} av ${ps.total} sitter`, Icon: IcoChat },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 66 }}>
      <div style={{ padding: "22px 24px 6px", flexShrink: 0 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", padding: 0, minHeight: 44 }}>← Snakk</button>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--cream)", marginBottom: 4 }}>{brand}</div>
        <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 500, fontSize: 30, letterSpacing: "-0.5px", color: "var(--text)" }}>Intervju</h1>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>Øv på intervju på fransk</div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", scrollbarWidth: "none", display: "flex", flexDirection: "column", gap: 14, paddingTop: 18 }}>
        {entries.map(c => (
          <button key={c.id} className="choice-card" onClick={() => setView(c.id)}>
            <span className="hub-row-icon"><c.Icon size={20} stroke="var(--accent)" sw={1.6} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 500, color: "var(--text)", letterSpacing: "-0.2px" }}>{c.label}</span>
              <span style={{ display: "block", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2, lineHeight: 1.4 }}>{c.sub}</span>
            </span>
            <IcoArrow size={18} stroke="var(--text-muted)" sw={1.5} />
          </button>
        ))}
      </div>
      <BottomNav {...navProps} />
    </div>
  );
}
