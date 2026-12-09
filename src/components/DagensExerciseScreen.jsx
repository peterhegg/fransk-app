import { useState, useRef, useEffect } from "react";
import BottomNav from "./BottomNav.jsx";
import { checkQuizAnswer, shuffle } from "../utils.jsx";
import { langCode } from "../content.js";
import PointsBadge, { Fireworks, TierPop, ConfettiBurst } from "./PointsBadge.jsx";
import { AutoPlayToggle, SpeakButton } from "./AudioControls.jsx";
import Tutor, { TutorAnimated } from "./Tutor/Tutor.jsx";
import { tutorVisible } from "../hooks/useTutorPrefs.js";

// Build the phase-0 queue: one "meet" card per word (see + hear), then recall rounds with a
// single input. The first of several rounds asks for the meaning (recognition), the rest ask
// for the French word (production). A single round goes straight to production.
function buildIntroCards(words, rounds) {
  const meet = words.map(w => ({ ...w, mode: "meet" }));
  const recall = Array.from({ length: rounds }, (_, r) => {
    const reverse = !(r === 0 && rounds > 1);
    return shuffle([...words]).map(w => ({ ...w, mode: "recall", reverse, round: r + 1 }));
  }).flat();
  return [...meet, ...recall];
}

const MAX_RETRIES = 2;
const RETRY_GAP = 3;

function DagensIntroPhase({ words, speak, onDone, icon, title, onBack, screen, showWords, onNav, exerciseRounds = 5, autoPlay, onToggleAutoPlay, onSkipWord }) {
  const [cards, setCards] = useState(() => buildIntroCards(words, exerciseRounds));
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [result, setResult] = useState("");

  const card = cards[idx];
  const isLast = idx === cards.length - 1;
  const isMeet = card.mode === "meet";
  const checked = !!result;
  const meetCount = cards.filter(c => c.mode === "meet").length;

  const inputRef = useRef(null);
  const handleFocus = () => setTimeout(() => inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);

  const next = () => {
    setInput(""); setResult("");
    if (isLast) onDone(); else setIdx(i => i + 1);
  };

  const skip = () => {
    const skipFr = card.fr;
    const replacement = onSkipWord?.(skipFr) ?? null;
    const remaining = cards.slice(idx + 1).filter(c => c.fr !== skipFr);
    // A replacement word is introduced right away and recalled once at the end.
    const upcoming = replacement
      ? [{ ...replacement, mode: "meet" }, ...remaining, { ...replacement, mode: "recall", reverse: true, round: exerciseRounds }]
      : remaining;
    if (upcoming.length === 0) { onDone(); return; }
    setInput(""); setResult("");
    setCards(prev => [...prev.slice(0, idx), ...upcoming]);
  };

  const grade = (res) => {
    setResult(res);
    if (res === "wrong" && (card.retries || 0) < MAX_RETRIES) {
      // Re-ask a missed word a few cards later (spaced retrieval) instead of moving on.
      setCards(prev => {
        const at = Math.min(idx + 1 + RETRY_GAP, prev.length);
        return [...prev.slice(0, at), { ...card, retries: (card.retries || 0) + 1 }, ...prev.slice(at)];
      });
    }
    if (autoPlay && card.reverse) speak(card.fr);
  };

  const submit = () => {
    if (!input.trim() || checked) return;
    grade(checkQuizAnswer(input, card, !!card.reverse));
  };

  // Auto-play the French word when it is on screen; never before a French-production answer.
  useEffect(() => {
    if (autoPlay && card?.fr && !card.reverse) {
      const t = setTimeout(() => speak(card.fr), 400);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- replay only when the card changes, not when speak's identity does
  }, [idx, card?.fr, card?.reverse, autoPlay]);

  // Enter advances when the "Neste" button is shown. A listener (not autoFocus on the button)
  // keeps the Enter that submitted an answer from also skipping its feedback.
  const canAdvance = isMeet || checked;
  const nextRef = useRef(next);
  nextRef.current = next;
  useEffect(() => {
    if (!canAdvance) return;
    const onKey = (e) => {
      if (e.key !== "Enter" || e.repeat || e.target.closest?.("button, input, textarea")) return;
      e.preventDefault();
      nextRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canAdvance, idx]);

  const stageLabel = isMeet
    ? `Bli kjent · ${idx + 1} av ${meetCount}`
    : exerciseRounds > 1 ? `Husk ordet · runde ${card.round} av ${exerciseRounds}` : "Husk ordet";

  const feedbackColor = result === "correct" ? "var(--color-success)" : result === "close" ? "var(--amber)" : "var(--color-error)";
  const answer = card.reverse ? card.fr : card.no;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: 14, cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: "0 8px" }}>← Tilbake</button>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, color: "var(--text)" }}>
          <span style={{ color: "var(--cream)" }}>{icon}</span>{title}
        </div>
        <AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />
      </div>
      <div style={{ height: 3, background: "var(--border)" }}>
        <div style={{ height: "100%", background: "var(--cream)", width: `${((idx + 1) / cards.length) * 100}%`, transition: "width 0.3s" }} />
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 16px", gap: 16 }}>
        <div style={{ fontSize: 12, color: "var(--text-muted)", letterSpacing: 1 }}>{stageLabel}</div>

        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "24px 28px", textAlign: "center", width: "100%", maxWidth: 340, boxShadow: "var(--shadow-md)" }}>
          {isMeet || checked || !card.reverse ? (
            <>
              <div style={{ fontSize: 28, color: "var(--text)", fontStyle: "italic", fontFamily: "var(--font-display)", marginBottom: 2 }}>{card.fr}</div>
              {card.phonetic && <div style={{ fontSize: 13, color: "var(--text-subtle)", marginBottom: 4 }}>({card.phonetic})</div>}
            </>
          ) : (
            <div style={{ fontSize: 24, color: "var(--text)", marginBottom: 4 }}>{card.no}</div>
          )}
          {(isMeet || checked) && <div style={{ fontSize: 18, color: "var(--text-subtle)", marginBottom: 10 }}>{card.no}</div>}

          {(isMeet || checked || !card.reverse) && (
            <div style={{ display: "flex", gap: 10, justifyContent: "center", margin: "8px 0 16px" }}>
              <SpeakButton onClick={() => speak(card.fr)} />
              <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
            </div>
          )}

          {!isMeet && !checked && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: card.reverse ? 12 : 0 }}>
              <input key={idx} ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && submit()}
                onFocus={handleFocus}
                aria-label={card.reverse ? "Skriv ordet på fransk" : "Skriv hva ordet betyr på norsk"}
                placeholder={card.reverse ? "Skriv på fransk…" : "Hva betyr det?"} className="input-glow"
                lang={card.reverse ? langCode : "no"}
                autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: 16, padding: "12px 14px", outline: "none", textAlign: "center" }}
                autoFocus />
              <button onClick={submit} disabled={!input.trim()} className="btn-shine"
                style={{ background: "var(--cream)", opacity: input.trim() ? 1 : 0.4, border: "none", borderRadius: 12, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "600", fontSize: 15, padding: "12px", cursor: input.trim() ? "pointer" : "default" }}>
                Sjekk
              </button>
              <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                {card.reverse && (
                  <button onClick={() => speak(card.fr, 0.6)}
                    style={{ background: "none", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text-subtle)", fontSize: 13, cursor: "pointer", fontFamily: "var(--font-body)", padding: "8px 12px", minHeight: 40 }}>
                    🔊 Hør hint
                  </button>
                )}
                <button onClick={() => grade("wrong")}
                  style={{ background: "none", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text-subtle)", fontSize: 13, cursor: "pointer", fontFamily: "var(--font-body)", padding: "8px 12px", minHeight: 40 }}>
                  Vis svaret
                </button>
              </div>
            </div>
          )}

          {checked && (
            <div role="status" style={{
              borderRadius: 10, padding: "10px 12px", marginTop: 4,
              background: result === "correct" ? "rgba(0,184,148,0.10)" : result === "close" ? "rgba(212,165,116,0.08)" : "rgba(225,112,85,0.08)",
              border: `1px solid ${result === "correct" ? "rgba(0,184,148,0.35)" : result === "close" ? "rgba(212,165,116,0.3)" : "rgba(225,112,85,0.3)"}`,
              fontSize: 15, color: feedbackColor, fontWeight: 500,
            }}>
              {result === "correct" ? `✓ Riktig: ${answer}`
                : result === "close" ? `Nesten! ${input} → ${answer}`
                : input.trim() ? `${input} → ${answer}. Du får ordet igjen snart.`
                : `Svaret er ${answer}. Du får ordet igjen snart.`}
            </div>
          )}
        </div>

        {!checked && (
          <button onClick={skip}
            style={{ background: "none", border: "none", color: "var(--text-subtle)", fontSize: 12, cursor: "pointer", fontFamily: "var(--font-body)", opacity: 0.7, textDecoration: "underline", padding: "8px", minHeight: 40 }}>
            Hopp over — kan dette allerede
          </button>
        )}

        {(isMeet || checked) && (
          <button onClick={next} className="btn-shine"
            style={{ background: "var(--cream)", border: "none", borderRadius: 14, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: 15, padding: "14px 48px", cursor: "pointer", boxShadow: "0 4px 16px rgba(230,211,168,0.12)" }}>
            {isLast ? "Start testing →" : isMeet && cards[idx + 1]?.mode !== "meet" ? "Test deg selv →" : "Neste →"}
          </button>
        )}

        <div style={{ fontSize: 11, color: "var(--text-subtle)" }}>{idx + 1} av {cards.length} totalt</div>
      </div>
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}

// Shared screen for Dagens øvelse – glose AND Daglig grammatikk
export default function DagensExerciseScreen({
  title, icon,
  phase,
  topic,
  dailyWords,
  queue,
  card,
  input, setInput,
  checked, result, stats, history = [],
  onStartExercise,
  onSubmit, onNext,
  onBack,
  speak, speaking,
  screen, showWords, onNav,
  exerciseRounds = 5,
  pointsInfo,
  autoPlay,
  onToggleAutoPlay,
  onSkipWord,
  tutorPrefs,
}) {
  const [fireworksDone, setFireworksDone] = useState(false);
  const [tierPopDone, setTierPopDone] = useState(false);
  const [mestretDone, setMestretDone] = useState(false);
  useEffect(() => { setFireworksDone(false); setTierPopDone(false); setMestretDone(false); }, [card?.fr, card?.reverse]);

  // Grammar topics step through the theory card first, then the same learn-by-typing
  // walkthrough the glose flow uses, so the pairs are taught before they are tested.
  const [topicIntroDone, setTopicIntroDone] = useState(false);
  useEffect(() => { setTopicIntroDone(false); }, [topic?.id, phase]);

  useEffect(() => {
    if (autoPlay && card?.fr && !card.reverse) {
      const t = setTimeout(() => speak(card.fr), 400);
      return () => clearTimeout(t);
    }
  }, [card?.fr, card?.reverse, autoPlay]);

  useEffect(() => {
    if (checked && autoPlay && card?.reverse && card?.fr && (result === "correct" || result === "close")) {
      const t = setTimeout(() => speak(card.fr), 300);
      return () => clearTimeout(t);
    }
  }, [checked]);

  const isReverse = card?.reverse;
  const totalCards = queue.length + stats.correct + stats.wrong;
  const done = stats.correct + stats.wrong;

  const navBar = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
      <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: 14, cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: "0 8px" }}>← Tilbake</button>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, color: "var(--text)" }}>
        <span style={{ color: "var(--cream)" }}>{icon}</span>{title}
      </div>
      <AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />
    </div>
  );

  if (phase === 0 && !topic) return (
    <DagensIntroPhase words={dailyWords} speak={speak} onDone={onStartExercise} icon={icon} title={title} onBack={onBack} screen={screen} showWords={showWords} onNav={onNav} exerciseRounds={exerciseRounds} autoPlay={autoPlay} onToggleAutoPlay={onToggleAutoPlay} onSkipWord={onSkipWord} />
  );

  if (phase === 0 && topic && topicIntroDone) return (
    <DagensIntroPhase words={topic.pairs} speak={speak} onDone={onStartExercise} icon={icon} title={title} onBack={onBack} screen={screen} showWords={showWords} onNav={onNav} exerciseRounds={1} autoPlay={autoPlay} onToggleAutoPlay={onToggleAutoPlay} />
  );

  if (phase === 0 && topic) return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 0 }}>
      {navBar}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 24px", gap: 20, textAlign: "center" }}>
        <div style={{ fontSize: 11, color: "var(--text-subtle)", letterSpacing: 3 }}>Dagens tema</div>
        <div style={{ fontSize: 28, color: "var(--text)", fontStyle: "italic", fontFamily: "var(--font-display)", lineHeight: 1.3 }}>{topic.title}</div>
        <div style={{ fontSize: 14, color: "var(--text-subtle)", fontStyle: "italic" }}>{topic.subtitle}</div>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "20px 24px", maxWidth: 340, width: "100%", fontSize: 14, color: "var(--text)", lineHeight: 1.7, boxShadow: "var(--shadow-sm)" }}>
          {topic.description}
        </div>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "14px 20px", maxWidth: 340, width: "100%", boxShadow: "var(--shadow-sm)" }}>
          {topic.pairs.slice(0, 3).map((p, i) => (
            <div key={i} style={{ fontSize: 13, display: "flex", justifyContent: "space-between", padding: "3px 0", borderBottom: i < 2 ? "1px solid var(--border)" : "none" }}>
              <span style={{ fontStyle: "italic", color: "var(--cream)" }}>{p.fr}</span>
              <span style={{ color: "var(--text-subtle)" }}>{p.no}</span>
            </div>
          ))}
          {topic.pairs.length > 3 && <div style={{ fontSize: 11, color: "var(--text-subtle)", marginTop: 6, textAlign: "center" }}>+ {topic.pairs.length - 3} til</div>}
        </div>
        <button onClick={() => setTopicIntroDone(true)} className="btn-shine"
          style={{ background: "var(--cream)", border: "none", borderRadius: 14, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: 16, padding: "16px 48px", cursor: "pointer", marginTop: 8, boxShadow: "0 4px 16px rgba(230,211,168,0.12)" }}>
          Lær ordene →
        </button>
      </div>
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );

  if (phase === 3) return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)" }}>
      <div style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: 14, cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: "0 8px" }}>← Tilbake</button>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, color: "var(--text)" }}><span style={{ color: "var(--cream)" }}>{icon}</span>{title}</div>
        <div style={{ fontSize: 11, color: "var(--text-subtle)", letterSpacing: 1 }}>Fullført ✦</div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "28px 24px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 16, textAlign: "center", scrollbarWidth: "none" }}>
        <div style={{ fontSize: 48 }}>✦</div>
        <div style={{ fontSize: 22, color: "var(--cream)", fontStyle: "italic" }}>{topic ? `${topic.title} — ferdig!` : "Dagens øvelse fullført!"}</div>
        <div style={{ fontSize: 14, color: "var(--text-subtle)", lineHeight: 1.8 }}>
          {topic ? "Alle par er lagt til i grammatikkøvelsen din." : `Du har øvd på ${dailyWords.length} ord i begge retninger.\nKom tilbake i morgen for 5 nye ord.`}
        </div>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 24px", width: "100%", maxWidth: 340, boxShadow: "var(--shadow-sm)" }}>
          {(topic ? topic.pairs : dailyWords).map((w, i) => (
            <div key={i} style={{ fontSize: 14, color: "var(--text)", padding: "4px 0", borderBottom: i < (topic ? topic.pairs : dailyWords).length - 1 ? "1px solid var(--border)" : "none" }}>
              <span style={{ color: "var(--color-success)" }}>✓</span> <strong>{w.fr}</strong> = {w.no}
              {w.phonetic && <span style={{ color: "var(--text-subtle)", fontSize: 12 }}> ({w.phonetic})</span>}
            </div>
          ))}
        </div>
      </div>
      <div style={{ flexShrink: 0, padding: "12px 24px", paddingBottom: "calc(12px + 66px)", background: "var(--bg)", borderTop: "1px solid var(--border)" }}>
        <button onClick={onBack} className="btn-shine"
          style={{ width: "100%", background: "var(--cream)", border: "none", borderRadius: 14, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: 15, padding: "14px", cursor: "pointer", boxShadow: "0 4px 16px rgba(230,211,168,0.12)" }}>
          Tilbake til hjem
        </button>
      </div>
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );

  const phaseLabel = phase === 1
    ? "Del 1 — gjenkjenning (fr → no)"
    : "Del 2 — produksjon (no → fr)";
  const prompt = isReverse ? card?.no : card?.fr;
  const phonetic = !isReverse && card?.phonetic;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: 14, cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: "0 8px" }}>← Tilbake</button>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, color: "var(--text)" }}><span style={{ color: "var(--cream)" }}>{icon}</span>{title}</div>
        <AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />
      </div>
      <div style={{ height: 3, background: "var(--border)" }}>
        <div style={{ height: "100%", background: "var(--cream)", width: `${totalCards > 0 ? (done / totalCards) * 100 : 0}%`, transition: "width 0.3s" }} />
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 16px", gap: 20 }}>
        <div style={{ fontSize: 10, color: "var(--text-muted)", letterSpacing: 2, textAlign: "center" }}>{phaseLabel}</div>

        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "28px 36px", textAlign: "center", width: "100%", maxWidth: 340, boxShadow: "var(--shadow-md)" }}>
          <div style={{ fontSize: 11, color: "var(--text-subtle)", letterSpacing: 2, marginBottom: 10 }}>
            {isReverse ? "Skriv på fransk:" : "Hva betyr dette?"}
          </div>
          <div style={{ fontSize: 32, color: "var(--text)", fontStyle: isReverse ? "normal" : "italic", marginBottom: 8, fontFamily: isReverse ? "var(--font-body)" : "var(--font-display)" }}>
            {prompt}
          </div>
          {phonetic && <div style={{ fontSize: 14, color: "var(--cream-deep)", opacity: 0.8, marginBottom: 8 }}>({phonetic})</div>}
          {!isReverse && (
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <SpeakButton onClick={() => speak(card.fr)} />
              <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
            </div>
          )}
        </div>

        {!checked ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxWidth: 340 }}>
            <input value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && onSubmit()}
              placeholder={isReverse ? "Skriv ordet..." : "Skriv norsk oversettelse..."}
              lang={isReverse ? langCode : "no"}
              className="input-glow"
              style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: 16, padding: "14px 16px", outline: "none", textAlign: "center" }}
              autoFocus />
            <button onClick={onSubmit} disabled={!input.trim()} className="btn-shine"
              style={{ background: "var(--cream)", opacity: input.trim() ? 1 : 0.4, border: "none", borderRadius: 14, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: 15, padding: "14px", cursor: input.trim() ? "pointer" : "default" }}>
              Sjekk svar
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", maxWidth: 340, alignItems: "center" }}>
            {/* Placement 04 — milestone: 5-i-rad */}
            {checked && result !== "wrong" && tutorPrefs && tutorVisible(tutorPrefs) &&
              history.length >= 5 && history.slice(-5).every(r => r === "correct") && (
              <div style={{
                background: "rgba(0,200,150,0.12)", border: "1px solid rgba(0,200,150,0.30)",
                borderRadius: 18, padding: 16, width: "100%",
                display: "flex", alignItems: "flex-start", gap: 14,
              }}>
                <div style={{ color: "#00c896", flexShrink: 0 }}>
                  <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="encouraging" crop="bust" size={76} title={tutorPrefs.tutorName} nodOnMount />
                </div>
                <div style={{ flex: 1, paddingTop: 4 }}>
                  <div style={{ fontSize: 11, color: "#00c896", letterSpacing: 1, marginBottom: 4 }}>FEM PÅ RAD</div>
                  <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 17, lineHeight: 1.45, color: "var(--text)" }}>
                    {["Fem på rad — det sitter!", "Du er inne i en god rytme.", "Excellent! Fortsett sånn.", "Bra! Disse kan du nå.", "Flott fremgang!"][card.fr.charCodeAt(0) % 5]}
                  </div>
                </div>
              </div>
            )}
            {result === "correct" && (
              <div style={{ background: "rgba(0,184,148,0.10)", border: "1px solid rgba(0,184,148,0.35)", borderRadius: 12, padding: "14px 20px", textAlign: "center", width: "100%" }}>
                <div style={{ fontSize: 16, color: "var(--color-success)", fontWeight: "bold", marginBottom: isReverse ? 8 : 0 }}>✓ Riktig!</div>
                {isReverse && (
                  <>
                    <div style={{ fontSize: 22, color: "var(--text)", fontStyle: "italic", fontFamily: "var(--font-display)", marginBottom: 2 }}>{card.fr}</div>
                    {card.phonetic && <div style={{ fontSize: 13, color: "var(--cream-deep)", opacity: 0.8, marginBottom: 6 }}>({card.phonetic})</div>}
                    <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                      <SpeakButton onClick={() => speak(card.fr)} />
                      <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
                    </div>
                  </>
                )}
                <PointsBadge pointsInfo={pointsInfo} />
              </div>
            )}
            {result === "close" && (
              <div style={{ background: "rgba(230,211,168,0.06)", border: "1px solid rgba(230,211,168,0.18)", borderRadius: 12, padding: "14px 20px", textAlign: "center", width: "100%" }}>
                <div style={{ fontSize: 15, color: "var(--amber)", fontWeight: "bold", marginBottom: 4 }}>~ Nesten!</div>
                <div style={{ fontSize: 13, color: "var(--text-subtle)", marginBottom: 4 }}>Du svarte: <em>{input}</em></div>
                <div style={{ fontSize: 14, color: "var(--text)" }}>Riktig: <strong>{isReverse ? card.fr : card.no}</strong></div>
                {card.phonetic && <div style={{ fontSize: 12, color: "var(--text-subtle)", marginTop: 4 }}>{card.phonetic}</div>}
                <PointsBadge pointsInfo={pointsInfo} />
              </div>
            )}
            {result === "wrong" && (
              <>
                {/* Placement 05 — wrong answer with tutor */}
                <div style={{
                  background: tutorPrefs && tutorVisible(tutorPrefs)
                    ? "linear-gradient(135deg, rgba(240,138,117,0.10), rgba(15,31,52,0.6))"
                    : "rgba(225,112,85,0.08)",
                  border: "1px solid rgba(240,138,117,0.30)",
                  borderRadius: 20, padding: 16, width: "100%",
                  display: "flex", gap: 14, alignItems: "flex-start",
                }}>
                  {tutorPrefs && tutorVisible(tutorPrefs) && (
                    <div style={{ color: "#f08a75", flexShrink: 0 }}>
                      <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="wrong" crop="bust" size={76} title={tutorPrefs.tutorName} />
                    </div>
                  )}
                  <div style={{ flex: 1, paddingTop: tutorPrefs && tutorVisible(tutorPrefs) ? 4 : 0 }}>
                    <div style={{ fontSize: 13, color: "var(--text-subtle)", marginBottom: 4 }}>Du svarte: <em>{input}</em></div>
                    <div style={{ fontSize: 16, color: "var(--text)", fontWeight: 500 }}>{isReverse ? card.fr : card.no}</div>
                    {card.phonetic && <div style={{ fontSize: 13, color: "var(--cream-deep)", marginTop: 4 }}>({card.phonetic})</div>}
                    <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
                      <SpeakButton onClick={() => speak(card.fr)} />
                      <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
                    </div>
                    <PointsBadge pointsInfo={pointsInfo} />
                  </div>
                </div>
                {topic && (
                  <div style={{ background: "rgba(230,211,168,0.04)", border: "1px solid rgba(230,211,168,0.14)", borderRadius: 12, padding: "12px 16px", width: "100%" }}>
                    <div style={{ fontSize: 10, color: "var(--cream-deep)", letterSpacing: 2, marginBottom: 6 }}>Huskeregel</div>
                    <div style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.65 }}>{topic.description}</div>
                  </div>
                )}
              </>
            )}
            <button onClick={onNext} className="btn-shine"
              style={{ background: "var(--cream)", border: "none", borderRadius: 14, color: "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: 15, padding: "14px 40px", cursor: "pointer", boxShadow: "0 4px 16px rgba(230,211,168,0.12)" }}>
              {queue.length <= 1 && phase === 2 ? "Fullfør!" : queue.length <= 1 ? "Del 2 →" : result === "wrong" ? "Prøv igjen →" : "Neste →"}
            </button>
          </div>
        )}

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
          {Array.from({ length: Math.min(totalCards, 20) }).map((_, i) => (
            <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: history[i] === "correct" ? "var(--color-success)" : history[i] === "wrong" ? "var(--color-error)" : "var(--border)" }} />
          ))}
        </div>
      </div>
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
      {pointsInfo?.justMastered && !fireworksDone && (
        <Fireworks onDone={() => setFireworksDone(true)} />
      )}
      {/* Placement 06 — mestret hero overlay */}
      {pointsInfo?.justMastered && tutorPrefs && tutorVisible(tutorPrefs) && !mestretDone && (
        <div
          onClick={() => setMestretDone(true)}
          style={{
            position: "fixed", inset: 0, zIndex: 200,
            background: "rgba(9,21,38,0.92)",
            display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: "center", textAlign: "center", padding: "0 24px",
          }}>
          <div style={{ fontSize: 10, letterSpacing: 3, textTransform: "uppercase", color: "rgba(232,237,245,0.4)", marginBottom: 18 }}>MESTRET</div>
          <div style={{ color: "#ffd700", position: "relative", marginBottom: 22 }}>
            <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="proud" crop="full" size={130} title={tutorPrefs.tutorName} heroMode />
            <span style={{ position: "absolute", top: 10, left: -18, color: "#ffd700", fontSize: 16, opacity: 0.7 }}>✦</span>
            <span style={{ position: "absolute", top: -8, right: -14, color: "#ffd700", fontSize: 22, opacity: 0.85 }}>✦</span>
            <span style={{ position: "absolute", top: 40, right: -28, color: "#ffd700", fontSize: 12, opacity: 0.6 }}>✦</span>
          </div>
          <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 22, lineHeight: 1.2, marginBottom: 8, color: "var(--text)" }}>
            <em style={{ color: "#ffd700" }}>{card?.fr}</em> er mestret.
          </div>
          <div style={{ fontSize: 13, color: "rgba(232,237,245,0.55)", letterSpacing: 0.3, marginBottom: 28 }}>
            Stille framgang.
          </div>
          <div style={{ fontSize: 11, color: "rgba(232,237,245,0.35)", letterSpacing: 1 }}>trykk for å fortsette</div>
        </div>
      )}
      {pointsInfo?.tierAfter > pointsInfo?.tierBefore && !pointsInfo?.justMastered && !tierPopDone && (
        <>
        <ConfettiBurst />
        <TierPop tierAfter={pointsInfo.tierAfter} onDone={() => setTierPopDone(true)} />
      </>
      )}
    </div>
  );
}
