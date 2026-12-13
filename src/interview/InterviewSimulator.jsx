import { useState, useRef, useEffect, useCallback } from "react";
import { GameHeader, CountPill, PromptLabel, GhostButton, Card } from "../components/GameUI.jsx";
import { PrimaryButton } from "./ui.jsx";
import SpeakableWord from "../components/frame/SpeakableWord.jsx";
import { useBackHandler } from "../components/frame/backGuard.js";
import { useVoiceRecognition, micErrorText } from "../hooks/useVoiceRecognition.jsx";
import { speak as ttsSpeak, stop as ttsStop } from "../tts.js";
import { logVoiceSession, logGameSession } from "../utils.jsx";
import { QUESTIONS, QUESTION_GROUPS } from "./questions.js";
import { logInterviewSession, loadInterviewSessions, loadPracticeProgress, isQuestionReady } from "./progress.js";
import {
  requestTurn, requestFeedback, OPENING, PERSONA_NAME, LEVELS, SOFT_TURN_LIMIT, MIN_TURNS_FOR_FEEDBACK,
} from "./simulator.js";

const LEVEL_KEY = "fransk-interview-level";
const RATE_NORMAL = 0.9;
const RATE_SLOW = 0.6;

// Repair phrases are one tap away; each is sent as the learner's own line.
const QUICK_REPAIRS = [
  { fr: "Pourriez-vous répéter ?", no: "Kan du gjenta?" },
  { fr: "Plus lentement, s'il vous plaît.", no: "Saktere, takk." },
  { fr: "Pouvez-vous dire cela autrement ?", no: "Si det på en annen måte" },
  { fr: "Pouvez-vous donner un exemple ?", no: "Gi et eksempel" },
];

const loadLevel = () => { try { const l = localStorage.getItem(LEVEL_KEY); return LEVELS.includes(l) ? l : "A2"; } catch { return "A2"; } };

const control = { minHeight: 48, borderRadius: 14, border: "1.5px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", cursor: "pointer", padding: "0 14px" };
const pillOn = { ...control, background: "var(--accent-bg)", borderColor: "var(--cream)", color: "var(--cream)" };
const iconOnly = { justifyContent: "center", gap: 0, flexShrink: 0 };
const UNKNOWN_ERROR = "Noe gikk galt. Prøv igjen.";
// Only the simulator's own errors (they carry a status) are written for the user.
const errorText = (e) => (e?.status !== undefined && e.message ? e.message : UNKNOWN_ERROR);

function QuestionPicker({ onPick, onClose, help }) {
  const [group, setGroup] = useState(QUESTION_GROUPS[0].id);
  const items = QUESTIONS.filter(q => q.group === group);
  const [practice] = useState(loadPracticeProgress);
  return (
    <div role="dialog" aria-label="Velg spørsmål" style={{ position: "fixed", inset: 0, zIndex: 300, background: "var(--bg)", display: "flex", flexDirection: "column", fontFamily: "var(--font-body)", color: "var(--text)" }}>
      <GameHeader onBack={onClose} backLabel="Lukk" title="Velg spørsmål" />
      <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "4px 16px 12px", flexShrink: 0 }}>
        {QUESTION_GROUPS.map(g => (
          <button key={g.id} onClick={() => setGroup(g.id)} aria-pressed={group === g.id} style={{ ...(group === g.id ? pillOn : control), whiteSpace: "nowrap", flexShrink: 0 }}>{g.label}</button>
        ))}
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 24px", display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map(q => (
          <div key={q.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button onClick={() => onPick(q)} className="press" style={{ flex: 1, minWidth: 0, textAlign: "left", minHeight: 64, padding: "14px 16px", borderRadius: 14, border: "1.5px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontFamily: "var(--font-body)", cursor: "pointer" }}>
            <div style={{ fontSize: 18, lineHeight: 1.4 }}>{q.fr}{isQuestionReady(practice[q.id]) && <span aria-label="Klar" style={{ color: "var(--color-success)", marginLeft: 8, fontSize: 15 }}>✓ klar</span>}</div>
            {help && <div style={{ fontSize: "var(--ex-small-size)", lineHeight: 1.4, color: "var(--text-subtle)", marginTop: 4 }}>{q.no}</div>}
          </button>
          <SpeakableWord text={q.fr} lang="fr" iconSize={22} style={iconOnly}>{""}</SpeakableWord>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function InterviewSimulator({ onBack, onComplete }) {
  const [stage, setStage] = useState("intro");            // intro | chat | ending | feedback
  const [level, setLevel] = useState(loadLevel);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [inputVia, setInputVia] = useState("text");
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [help, setHelp] = useState(false);               // Norwegian help: off by default
  const [slow, setSlow] = useState(false);
  const [hideText, setHideText] = useState(false);
  const [revealed, setRevealed] = useState(() => new Set());
  const [showPicker, setShowPicker] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [tooShort, setTooShort] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [feedbackError, setFeedbackError] = useState(null);

  const msgsRef = useRef([]);
  const abortRef = useRef(null);
  const startedAtRef = useRef(0);
  const loggedRef = useRef(false);
  const scrollRef = useRef(null);
  const nextId = useRef(1);
  const slowRef = useRef(false);
  slowRef.current = slow;

  const { status: micStatus, error: micError, startListening, stopListening } = useVoiceRecognition();
  const listening = micStatus === "listening";

  useEffect(() => () => { abortRef.current?.abort(); ttsStop(); }, []);
  useEffect(() => { scrollRef.current?.scrollTo?.({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy, error]);

  const say = useCallback((text, rate) => ttsSpeak(text, { rate: rate ?? (slowRef.current ? RATE_SLOW : RATE_NORMAL) }), []);
  const pushMsg = (m) => { msgsRef.current = [...msgsRef.current, { id: nextId.current++, ...m }]; setMsgs(msgsRef.current); };

  const start = () => {
    try { localStorage.setItem(LEVEL_KEY, level); } catch { /* ignore */ }
    msgsRef.current = [];
    nextId.current = 1;
    loggedRef.current = false;
    startedAtRef.current = Date.now();
    pushMsg({ role: "assistant", ...OPENING });
    setStage("chat");
    say(OPENING.fr);
  };

  const fetchReply = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError(null);
    try {
      const r = await requestTurn({ level, history: msgsRef.current, signal: controller.signal });
      pushMsg({ role: "assistant", fr: r.fr, no: r.no });
      say(r.fr);
    } catch (e) {
      // A timeout aborts inside proxyFetch and must still be reported.
      if (controller.signal.aborted) return;
      setError(errorText(e));
    } finally {
      if (abortRef.current === controller) setBusy(false);
    }
  };

  const send = (raw, via = inputVia) => {
    const text = String(raw || "").trim();
    if (!text || busy) return;
    ttsStop();
    stopListening();
    pushMsg({ role: "user", fr: text, via });
    setInput(""); setInputVia("text"); setPicked(null); setTooShort(false);
    fetchReply();
  };

  const toggleMic = () => {
    if (listening) { stopListening(); return; }
    ttsStop();
    // Mic errors are shown from the hook's own error state, next to the mic button.
    startListening((text) => {
      if (text?.trim()) { setInput(text.trim()); setInputVia("voice"); }
    }, { timeoutMs: 20000, accumulateFinals: true, silenceMs: 1800 });
  };

  const userTurns = () => msgsRef.current.filter(m => m.role === "user");

  const finish = async () => {
    setConfirmExit(false);
    const turns = msgsRef.current;
    if (userTurns().length < MIN_TURNS_FOR_FEEDBACK) { setTooShort(true); return; }
    ttsStop(); stopListening(); abortRef.current?.abort();
    setBusy(false); setError(null);
    setStage("ending");
    setFeedbackError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    let fb = null;
    try {
      fb = await requestFeedback({ turns, signal: controller.signal });
      setFeedback(fb);
      setStage("feedback");
    } catch (e) {
      if (controller.signal.aborted) return;
      setFeedbackError(errorText(e));
      setStage("feedback");
    } finally {
      if (!loggedRef.current && !controller.signal.aborted) {
        loggedRef.current = true;
        const mine = userTurns();
        logInterviewSession({
          level, turns: mine.length, voiceTurns: mine.filter(m => m.via === "voice").length,
          corrections: fb?.corrections.length || 0, durationSec: (Date.now() - startedAtRef.current) / 1000, hadFeedback: !!fb,
        });
        logVoiceSession();
        logGameSession(mine.length);
        onComplete?.();
      }
    }
  };

  const leave = () => { abortRef.current?.abort(); ttsStop(); stopListening(); onBack(); };
  const tryExit = () => {
    if (stage === "chat" && userTurns().length > 0) setConfirmExit(true);
    else leave();
  };
  // The phone's back button does what the on-screen button on top does.
  useBackHandler(() => {
    if (showPicker) setShowPicker(false);
    else if (confirmExit) setConfirmExit(false);
    else tryExit();
    return true;
  });

  const wrap = { height: "100dvh", display: "flex", flexDirection: "column", background: "var(--bg)", fontFamily: "var(--font-body)", color: "var(--text)" };
  const helpBtn = (
    <button onClick={() => setHelp(h => !h)} aria-pressed={help} style={{ ...(help ? pillOn : control), minHeight: 44, padding: "0 10px" }}>🇳🇴 Hjelp</button>
  );

  // ── Intro ──────────────────────────────────────────────────────────────────
  if (stage === "intro") {
    const done = loadInterviewSessions().length;
    return (
      <div style={wrap}>
        <GameHeader onBack={onBack} backLabel="Intervju" title="Simulator" />
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 20px 32px", display: "flex", flexDirection: "column", gap: 18, alignItems: "center" }}>
          <div style={{ fontSize: 44 }} aria-hidden="true">🎙️</div>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 24, textAlign: "center", lineHeight: 1.3 }}>Intervju med {PERSONA_NAME}</div>
          <div style={{ fontSize: 16, color: "var(--text-subtle)", lineHeight: 1.55, textAlign: "center", maxWidth: 340 }}>
            En oppdiktet forfatter, ikke en ekte person. Du stiller spørsmålene på fransk. Han svarer kort og er litt reservert.
          </div>
          <Card style={{ width: "100%", maxWidth: 360, boxSizing: "border-box" }}>
            <PromptLabel style={{ marginBottom: 10 }}>Nivå</PromptLabel>
            <div style={{ display: "flex", gap: 10 }}>
              {LEVELS.map(l => (
                <button key={l} onClick={() => setLevel(l)} aria-pressed={level === l} style={{ ...(level === l ? pillOn : control), flex: 1, minHeight: 56, fontSize: 17 }}>
                  {l}<div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{l === "A2" ? "enklere" : "litt vanskeligere"}</div>
                </button>
              ))}
            </div>
          </Card>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.55, textAlign: "center", maxWidth: 340 }}>
            Forstår du ikke? Trykk på en frase som «Pourriez-vous répéter ?». Du kan snakke eller skrive.
          </div>
          <PrimaryButton onClick={start} style={{ width: "100%", maxWidth: 360, minHeight: 60, fontSize: 17 }}>Start intervjuet</PrimaryButton>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center", maxWidth: 340, lineHeight: 1.5 }}>
            🔒 Det du sier og skriver sendes til en AI (Claude) via appens tjener.{done > 0 ? ` Du har gjort ${done} intervju${done === 1 ? "" : "er"}.` : ""}
          </div>
        </div>
      </div>
    );
  }

  // ── Ending / feedback ──────────────────────────────────────────────────────
  if (stage === "ending") {
    return (
      <div style={wrap}>
        <GameHeader onBack={leave} backLabel="Avbryt" title="Tilbakemelding" />
        <div role="status" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-subtle)", fontSize: 17 }}>Lager tilbakemelding …</div>
      </div>
    );
  }

  if (stage === "feedback") {
    return (
      <div style={wrap}>
        <GameHeader onBack={leave} backLabel="Intervju" title="Tilbakemelding" />
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 20px 32px", display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
          {feedbackError ? (
            <>
              <div role="alert" style={{ fontSize: 16, textAlign: "center", lineHeight: 1.5, maxWidth: 340 }}>{feedbackError}</div>
              <PrimaryButton onClick={finish} style={{ width: "100%", maxWidth: 360, minHeight: 56 }}>Prøv igjen</PrimaryButton>
            </>
          ) : feedback && (
            <>
              {feedback.praise && (
                <Card style={{ width: "100%", maxWidth: 360, boxSizing: "border-box" }}>
                  <PromptLabel style={{ marginBottom: 6 }}>✓ Dette gikk bra</PromptLabel>
                  <div style={{ fontSize: 17, lineHeight: 1.5 }}>{feedback.praise}</div>
                </Card>
              )}
              {feedback.corrections.length > 0 ? feedback.corrections.map((c, i) => (
                <Card key={i} style={{ width: "100%", maxWidth: 360, boxSizing: "border-box" }}>
                  <PromptLabel style={{ marginBottom: 8 }}>Rettelse {i + 1}</PromptLabel>
                  <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Du sa</div>
                  <div style={{ fontSize: 18, lineHeight: 1.4 }}><SpeakableWord text={c.said} lang="fr" style={{ textDecoration: "line-through", textDecorationColor: "var(--fb-wrong)" }} /></div>
                  <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 8 }}>Bedre</div>
                  <div style={{ fontSize: 18, lineHeight: 1.4, color: "var(--fb-correct)", fontWeight: 600 }}>{c.better}</div>
                  <div style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, marginTop: 8 }}>{c.why}</div>
                  <button onClick={() => ttsSpeak(c.better, { rate: 0.75 })} style={{ ...control, marginTop: 10, minHeight: 48 }}>🔊 Lytt</button>
                </Card>
              )) : (
                <div style={{ fontSize: 16, color: "var(--text-subtle)", textAlign: "center" }}>Ingen tydelige feil denne gangen.</div>
              )}
              {feedback.next && (
                <Card style={{ width: "100%", maxWidth: 360, boxSizing: "border-box" }}>
                  <PromptLabel style={{ marginBottom: 6 }}>Til neste gang</PromptLabel>
                  <div style={{ fontSize: 17, lineHeight: 1.5 }}>{feedback.next}</div>
                </Card>
              )}
              <PrimaryButton onClick={() => { setFeedback(null); setMsgs([]); msgsRef.current = []; setStage("intro"); }} style={{ width: "100%", maxWidth: 360, minHeight: 56 }}>Nytt intervju</PrimaryButton>
              <GhostButton onClick={leave} style={{ width: "100%", maxWidth: 360, minHeight: 56 }}>Ferdig</GhostButton>
            </>
          )}
        </div>
      </div>
    );
  }

  // ── Chat ───────────────────────────────────────────────────────────────────
  const turns = msgs.filter(m => m.role === "user").length;

  return (
    <div style={wrap}>
      {showPicker && <QuestionPicker help={help} onClose={() => setShowPicker(false)} onPick={(q) => { setInput(q.fr); setInputVia("text"); setPicked(q); setShowPicker(false); }} />}
      <GameHeader onBack={tryExit} backLabel="Avslutt" title={PERSONA_NAME.split(" ")[0]} right={<>{helpBtn}{turns > 0 && <CountPill>{turns} spm.</CountPill>}</>} />

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "4px 16px 12px", display: "flex", flexDirection: "column", gap: 10 }}>
        {msgs.map(m => {
          const mine = m.role === "user";
          const hidden = !mine && hideText && !revealed.has(m.id);
          return (
            <div key={m.id} style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}>
              <div style={{ maxWidth: "88%", background: mine ? "var(--accent-bg)" : "var(--surface)", border: "1px solid var(--border)", borderRadius: mine ? "18px 18px 4px 18px" : "18px 18px 18px 4px", padding: "12px 16px" }}>
                {hidden ? (
                  <button onClick={() => setRevealed(s => new Set(s).add(m.id))} style={{ ...control, minHeight: 48 }}>Vis teksten</button>
                ) : (
                  <div lang="fr" style={{ fontSize: 18, lineHeight: 1.5 }}>
                    {mine ? <SpeakableWord text={m.fr} lang="fr" speak={(t) => say(t)} /> : m.fr}
                  </div>
                )}
                {!mine && help && m.no && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 6, lineHeight: 1.45 }}>{m.no}</div>}
                {!mine && (
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button onClick={() => say(m.fr, RATE_NORMAL)} aria-label="Lytt igjen" style={{ ...control, minHeight: 44, minWidth: 56 }}>🔊</button>
                    <button onClick={() => say(m.fr, RATE_SLOW)} aria-label="Lytt sakte" style={{ ...control, minHeight: 44, minWidth: 56 }}>🐢</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {busy && <div role="status" style={{ color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", padding: "6px 4px" }}>{PERSONA_NAME.split(" ")[0]} tenker …</div>}
        {error && (
          <div role="alert" style={{ background: "var(--color-error-bg)", border: "1.5px solid var(--color-error-border)", borderRadius: 14, padding: "12px 16px", fontSize: "var(--ex-body-size)", lineHeight: 1.5 }}>
            {error}
            <div style={{ marginTop: 10 }}><button onClick={fetchReply} style={{ ...control, minHeight: 48 }}>Prøv igjen</button></div>
          </div>
        )}
        {turns >= SOFT_TURN_LIMIT && !busy && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center" }}>Det holder nå. Avslutt og få tilbakemelding.</div>}
      </div>

      {/* Bottom panel */}
      <div style={{ flexShrink: 0, padding: "8px 16px calc(env(safe-area-inset-bottom, 0px) + 12px)", borderTop: "1px solid var(--border)", background: "var(--bg)", display: "flex", flexDirection: "column", gap: 8 }}>
        {tooShort && <div role="alert" style={{ fontSize: "var(--ex-small-size)", lineHeight: 1.4, color: "var(--text)" }}>Still minst to spørsmål før du får tilbakemelding. <button onClick={leave} style={{ background: "none", border: "none", color: "var(--cream)", textDecoration: "underline", fontSize: "var(--ex-small-size)", cursor: "pointer", minHeight: 44 }}>Avslutt uten</button></div>}
        <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
          {QUICK_REPAIRS.map(r => (
            <div key={r.fr} style={{ display: "flex", alignItems: "center", gap: 2, flexShrink: 0 }}>
              <button onClick={() => send(r.fr, "text")} disabled={busy} style={{ ...control, minHeight: 48, opacity: busy ? 0.5 : 1, textAlign: "left", padding: "6px 12px", lineHeight: 1.4 }}>
                <span lang="fr">{r.fr}</span>
                {help && <span style={{ display: "block", color: "var(--text-subtle)" }}>{r.no}</span>}
              </button>
              <SpeakableWord text={r.fr} lang="fr" speak={(t) => say(t)} iconSize={20} style={iconOnly}>{""}</SpeakableWord>
            </div>
          ))}
        </div>
        {help && picked && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.45 }}>
            <SpeakableWord text={picked.fr} lang="fr" speak={(t) => say(t)} iconSize={20} style={iconOnly}>{""}</SpeakableWord>
            <span>{picked.phon} — {picked.no}</span>
          </div>
        )}
        {listening && <div role="status" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Jeg hører på deg … trykk igjen for å stoppe.</div>}
        {!listening && micError && micError !== "no-speech" && <div role="alert" style={{ fontSize: "var(--ex-small-size)", lineHeight: 1.4, color: "var(--text)" }}>{micErrorText(micError)}</div>}
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {micStatus !== "unsupported" && (
            <button onClick={toggleMic} aria-label={listening ? "Stopp opptak" : "Snakk"} aria-pressed={listening}
              style={{ ...(listening ? pillOn : control), width: 56, height: 56, minHeight: 56, padding: 0, fontSize: 22, flexShrink: 0 }}>{listening ? "■" : "🎤"}</button>
          )}
          <input value={input} lang="fr" onChange={e => { setInput(e.target.value); setInputVia("text"); }}
            onKeyDown={e => { if (e.key === "Enter") send(input); }}
            placeholder={micStatus === "unsupported" ? "Skriv på fransk" : "Snakk eller skriv"}
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-label="Ditt spørsmål"
            style={{ flex: 1, minWidth: 0, height: 56, boxSizing: "border-box", borderRadius: 14, border: "1.5px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: 17, padding: "0 14px", outline: "none" }} />
          <button onClick={() => send(input)} disabled={!input.trim() || busy} aria-label="Send"
            style={{ ...control, width: 56, height: 56, minHeight: 56, padding: 0, fontSize: 20, flexShrink: 0, background: input.trim() && !busy ? "var(--cream)" : "var(--surface)", color: input.trim() && !busy ? "var(--bg)" : "var(--text-subtle)" }}>➤</button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => setShowPicker(true)} style={{ ...control, flex: 1 }}>📋 Spørsmål</button>
          <button onClick={() => setSlow(s => !s)} aria-pressed={slow} style={{ ...(slow ? pillOn : control), minWidth: 56 }}>🐢 Sakte</button>
          <button onClick={() => setHideText(h => !h)} aria-pressed={hideText} aria-label="Skjul svarteksten (lytteøvelse)" style={{ ...(hideText ? pillOn : control), minWidth: 56 }}>🙈 Skjul</button>
        </div>
        <button onClick={finish} style={{ ...control, color: "var(--text-subtle)" }}>Avslutt og få tilbakemelding</button>
      </div>

      {confirmExit && (
        <div role="dialog" aria-label="Avslutte intervjuet?" style={{ position: "fixed", inset: 0, zIndex: 400, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <div style={{ width: "100%", maxWidth: 420, background: "var(--bg)", borderRadius: "20px 20px 0 0", padding: "20px 20px 28px", display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 20 }}>Avslutte intervjuet?</div>
            <PrimaryButton onClick={finish} style={{ minHeight: 56 }}>Få tilbakemelding</PrimaryButton>
            <GhostButton onClick={leave} style={{ minHeight: 56 }}>Avslutt uten</GhostButton>
            <GhostButton onClick={() => setConfirmExit(false)} style={{ minHeight: 56 }}>Fortsett</GhostButton>
          </div>
        </div>
      )}
    </div>
  );
}
