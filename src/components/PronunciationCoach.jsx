import { useState, useRef, useEffect, lazy, Suspense } from "react";
import { startRecording } from "../pronunciation/recorder.js";
import { assessPronunciation, fetchCoaching, shouldFallBack } from "../pronunciation/client.js";
import { summarize, scoreSentence, wordLevel, LEVEL_UI } from "../pronunciation/scoring.js";
import { logAttempt } from "../pronunciation/log.js";
import { soundsOfWord, SOUNDS } from "../pronunciation/sounds.js";
import { speak as ttsSpeak, stop as ttsStop } from "../tts.js";
import { debugEnabled, setDebugEnabled, recordDiagnostics, latestDiagnostics } from "../pronunciation/debug.js";
import { noteAzureAttempt, invalidateAzureUsage } from "../pronunciation/usage.js";
import AzureUsageMeter from "./AzureUsageMeter.jsx";

const PronunciationDebug = lazy(() => import("./PronunciationDebug.jsx"));
const DEBUG_PRESS_MS = 1500; // long press on the privacy line toggles the diagnostics panel

const CONSENT_KEY = "fransk-pronunciation-consent";
const readConsent = () => { try { return localStorage.getItem(CONSENT_KEY) === "1"; } catch { return false; } };

const MESSAGES = {
  no_speech: "Hørte ikke noe. Prøv igjen, litt høyere.",
  rate_limited: "For mange forsøk på kort tid. Vent et minutt.",
  audio_too_short: "Opptaket var for kort. Prøv igjen.",
  audio_too_long: "Opptaket var for langt. Prøv en kortere setning.",
  audio_invalid: "Opptaket kunne ikke leses. Prøv igjen.",
  bad_response: "Noe gikk galt. Prøv igjen.",
  unavailable: "Uttalemåleren er ikke tilgjengelig nå.",
  azure_daily_limit: "Dagens grense for uttalemåling er nådd. Prøv igjen i morgen.",
  azure_monthly_limit: "Azure-kvoten for måneden er brukt. Uttalescore er tilbake neste måned.",
  mic: "Mikrofonen er ikke tilgjengelig.",
};

// Built-in tips used until (or instead of) Claude's coaching. Order = what to fix first.
const TIP_PRIORITY = ["nasal", "u", "ou", "eu", "oi", "gn", "zhsh", "liaison", "silent", "r"];
function builtInTips(weakWords) {
  const present = new Set(weakWords.flatMap(w => soundsOfWord(w.word)));
  return TIP_PRIORITY.filter(id => present.has(id)).slice(0, 2).map(id => ({ focus: SOUNDS[id].label, tip: SOUNDS[id].tip }));
}

const btn = (primary) => ({
  minHeight: 56, borderRadius: 14, fontFamily: "var(--font-body)", fontSize: 17, fontWeight: 600, cursor: "pointer",
  padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
  ...(primary
    ? { background: "var(--cream)", color: "var(--bg)", border: "none", boxShadow: "0 4px 16px rgba(230,211,168,0.15)" }
    : { background: "var(--bg)", color: "var(--text)", border: "1.5px solid var(--border)" }),
});

export default function PronunciationCoach({ referenceText, kind = "word", onResult, onUnavailable, onNext, nextLabel = "Neste →" }) {
  const [phase, setPhase] = useState("idle"); // idle | recording | scoring | result
  const [level, setLevel] = useState(0);
  const [result, setResult] = useState(null);
  const [summary, setSummary] = useState(null);
  const [coaching, setCoaching] = useState(null); // null = loading, false = none, object = tips
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(readConsent);
  const [debugOn, setDebugOn] = useState(debugEnabled);
  const [diag, setDiag] = useState(() => (debugEnabled() ? latestDiagnostics() : null));

  const sessionRef = useRef(null);
  const handledRef = useRef(false);
  const abortRef = useRef(null);
  const wavRef = useRef(null);      // last recording (WAV bytes), kept in memory only
  const bufferRef = useRef(null);   // decoded copy for replay
  const playCtxRef = useRef(null);
  const sourceRef = useRef(null);
  const mountedRef = useRef(true);
  const startingRef = useRef(false); // guards against a double tap opening two recordings
  const attemptRef = useRef(0);      // drops late coaching replies from an earlier attempt
  const debugRef = useRef(debugOn);  // read inside recorder callbacks, which outlive a render
  const pressRef = useRef(null);

  const stopOwnAudio = () => { try { sourceRef.current?.stop(); } catch {} sourceRef.current = null; };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(pressRef.current);
      sessionRef.current?.cancel();
      abortRef.current?.abort();
      stopOwnAudio();
      ttsStop();
      playCtxRef.current?.close?.();
    };
  }, []);

  const toggleDebug = () => {
    const next = !debugRef.current;
    debugRef.current = next;
    setDebugEnabled(next);
    setDebugOn(next);
    setDiag(next ? latestDiagnostics() : null);
  };
  const cancelPress = () => { clearTimeout(pressRef.current); pressRef.current = null; };
  const longPress = {
    onPointerDown: () => { cancelPress(); pressRef.current = setTimeout(toggleDebug, DEBUG_PRESS_MS); },
    onPointerUp: cancelPress, onPointerLeave: cancelPress, onPointerCancel: cancelPress,
    onContextMenu: (e) => e.preventDefault(),
  };
  const noSelect = { userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" };

  // Diagnostics for failures that never reach the Worker (microphone, encoding).
  const noteLocalFailure = (reason) => {
    if (!debugRef.current) return false;
    const d = recordDiagnostics({ at: new Date().toISOString(), referenceText, kind, recorder: null, client: { outcome: "skipped", reason }, audio: {} });
    if (mountedRef.current) setDiag(d);
    return true;
  };
  const recordingFailed = (e) => {
    noteLocalFailure(`opptaket kunne ikke leses: ${String(e?.name || e?.message || "ukjent feil").slice(0, 60)}`);
    if (mountedRef.current) { setMessage(MESSAGES.bad_response); setPhase("idle"); }
  };

  const handleRecorded = async ({ wav, durationSec, heardSpeech, info }) => {
    if (handledRef.current || !mountedRef.current) return;
    handledRef.current = true;
    setLevel(0);

    // Diagnostics (hidden panel): one entry per attempt, also when nothing is sent.
    const base = debugRef.current
      ? { at: new Date().toISOString(), referenceText, kind, recorder: info ? { ...info, heardSpeech } : null }
      : null;
    let current = null;
    const pushDiag = (d) => {
      current = recordDiagnostics({ ...base, ...d });
      if (mountedRef.current) setDiag(current);
    };

    // Silence is not an attempt: don't spend an Azure call or log a score.
    if (!heardSpeech || durationSec < 0.4) {
      if (base) pushDiag({ client: { outcome: "skipped", reason: heardSpeech ? "opptaket var under 0,4 s" : "hørte ingen tale lokalt" }, audio: { wavBytes: wav.length, seconds: durationSec } });
      setMessage(MESSAGES.no_speech); setPhase("idle"); return;
    }

    wavRef.current = wav;
    bufferRef.current = null;
    setPhase("scoring");
    const attempt = ++attemptRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    let data;
    try {
      data = await assessPronunciation({ wav, referenceText, signal: controller.signal, onDiagnostics: base ? pushDiag : undefined });
    } catch (e) {
      if (e?.name === "AbortError" || !mountedRef.current) return;
      if (shouldFallBack(e.code)) {
        if (e.code === "azure_daily_limit" || e.code === "azure_monthly_limit") invalidateAzureUsage();
        // The parent normally swaps in the Web Speech fallback; stay usable if it doesn't.
        setMessage(MESSAGES[e.code] || MESSAGES.unavailable);
        setPhase("idle");
        // With diagnostics on, stay here so the panel with the failure stays visible.
        if (!base) onUnavailable?.(e.code);
        return;
      }
      setMessage(MESSAGES[e.code] || MESSAGES.bad_response);
      setPhase("idle");
      return;
    }
    noteAzureAttempt(durationSec);
    if (!mountedRef.current) return;
    const s = summarize(data);
    logAttempt({ referenceText, kind, result: data });
    setResult(data);
    setSummary(s);
    setSelected(null);
    setCoaching(s.weak.length ? null : false);
    setPhase("result");
    onResult?.(s);

    if (s.weak.length) {
      const onCoachDiag = current && ((c) => {
        current.coach = c;
        if (mountedRef.current && attemptRef.current === attempt) setDiag({ ...current });
      });
      const tips = await fetchCoaching({ referenceText, words: data.words, signal: controller.signal, onDiagnostics: onCoachDiag || undefined });
      if (mountedRef.current && attemptRef.current === attempt) setCoaching(tips && tips.tips.length ? tips : false);
    }
  };

  const start = async () => {
    if (startingRef.current) return;
    startingRef.current = true;
    setMessage("");
    handledRef.current = false;
    stopOwnAudio();
    ttsStop();
    try {
      const session = await startRecording({
        maxSeconds: kind === "word" ? 6 : 15,
        silenceMs: kind === "word" ? 1000 : 1500,
        onLevel: (l) => { if (mountedRef.current) setLevel(l); },
        onAutoStop: (p) => p.then(handleRecorded).catch(recordingFailed),
      });
      // Left the screen while the mic prompt was open: release the microphone at once.
      if (!mountedRef.current) { session.cancel(); return; }
      sessionRef.current = session;
      setPhase("recording");
    } catch (e) {
      const code = e.code === "not-allowed" ? "mic-blocked" : e.code || "mic";
      // With diagnostics on, stay here so the panel shows why nothing was recorded.
      if (noteLocalFailure(`mikrofonfeil: ${code}`)) setMessage(MESSAGES.mic);
      else onUnavailable?.(code);
    } finally {
      startingRef.current = false;
    }
  };

  const grantConsentAndStart = () => {
    try { localStorage.setItem(CONSENT_KEY, "1"); } catch {}
    setConsent(true);
    start();
  };

  const stop = async () => {
    try { await handleRecorded(await sessionRef.current.stop()); }
    catch (e) { recordingFailed(e); }
  };

  const hearModel = (text) => { stopOwnAudio(); ttsSpeak(text, { rate: 0.7 }); };
  // Replays the user's own recording (one word when Azure gave its offsets).
  // Web Audio instead of <audio src=blob:> so the page CSP needs no media-src.
  const hearOwn = async (w) => {
    if (!wavRef.current) return;
    ttsStop();
    stopOwnAudio();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = playCtxRef.current || (playCtxRef.current = new Ctx());
      if (ctx.state === "suspended") await ctx.resume();
      if (!bufferRef.current) bufferRef.current = await ctx.decodeAudioData(wavRef.current.slice().buffer);
      const buffer = bufferRef.current;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      const hasRange = w && typeof w.start === "number" && typeof w.dur === "number" && w.start < buffer.duration;
      if (hasRange) {
        const from = Math.max(0, w.start - 0.1);
        src.start(0, from, Math.min(buffer.duration - from, w.dur + 0.25));
      } else src.start(0);
      sourceRef.current = src;
    } catch {}
  };

  const privacy = (
    <div {...longPress} style={{ fontSize: 13, color: "var(--text-subtle)", textAlign: "center", lineHeight: 1.5, maxWidth: 340, ...noSelect }}>
      🔒 Opptaket sendes til Microsoft Azure for å måle uttalen. Det lagres ikke i appen.
    </div>
  );
  const debugPanel = debugOn && (
    <Suspense fallback={null}><PronunciationDebug diag={diag} onTurnOff={toggleDebug} /></Suspense>
  );

  const wrap = { display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: "100%", maxWidth: 360 };

  if (phase === "recording") {
    return (
      <div style={wrap}>
        <div aria-hidden="true" style={{ width: "100%", height: 10, borderRadius: 5, background: "var(--border)", overflow: "hidden" }}>
          <div style={{ width: `${Math.max(4, level * 100)}%`, height: "100%", background: "var(--accent)", transition: "width 0.08s" }} />
        </div>
        <button onClick={stop} style={{ ...btn(true), width: "100%" }}>■ Stopp</button>
        <div role="status" style={{ fontSize: 14, color: "var(--text-subtle)" }}>Jeg hører på deg …</div>
      </div>
    );
  }

  if (phase === "scoring") {
    return <div style={wrap} role="status"><div style={{ fontSize: 16, color: "var(--text-subtle)", padding: 20 }}>Måler uttalen …</div></div>;
  }

  if (phase === "result" && result && summary) {
    const ui = LEVEL_UI[summary.level];
    const tips = coaching ? coaching.tips : builtInTips(summary.weak);
    const sel = selected !== null ? result.words[selected] : null;
    return (
      <div style={wrap}>
        <div style={{ textAlign: "center", color: ui.color, fontWeight: 700, fontSize: 22 }}>{scoreSentence(summary)}</div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          {result.words.map((w, i) => {
            const lv = LEVEL_UI[wordLevel(w)];
            const active = selected === i;
            return (
              <button key={i} onClick={() => setSelected(active ? null : i)} aria-pressed={active}
                aria-label={`${w.word}, ${Math.round(w.accuracy ?? 0)} av 100, ${lv.label}`}
                style={{ minHeight: 56, minWidth: 56, padding: "8px 14px", borderRadius: 12, cursor: "pointer", fontFamily: "var(--font-body)", background: lv.bg, color: "var(--text)", border: `${active ? 3 : 1.5}px solid ${lv.border}`, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                <span style={{ fontSize: 20, fontWeight: 600 }}>{w.word}</span>
                <span style={{ fontSize: 13, color: lv.color, fontWeight: 700 }}>{lv.icon} {Math.round(w.accuracy ?? 0)}</span>
              </button>
            );
          })}
        </div>

        {sel ? (
          <div style={{ display: "flex", gap: 10, width: "100%" }}>
            <button onClick={() => hearModel(sel.word)} style={{ ...btn(false), flex: 1 }}>🔊 Fasit</button>
            <button onClick={() => hearOwn(sel)} style={{ ...btn(false), flex: 1 }}>▶ Deg</button>
          </div>
        ) : (
          <div style={{ fontSize: 13, color: "var(--text-subtle)" }}>Trykk på et ord for å høre det.</div>
        )}
        {!sel && kind === "sentence" && (
          <button onClick={() => hearOwn(null)} style={{ ...btn(false), width: "100%" }}>▶ Hør opptaket ditt</button>
        )}

        {summary.weak.length > 0 && (
          <div style={{ width: "100%", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 16px", boxSizing: "border-box" }}>
            {coaching === null ? (
              <div style={{ fontSize: 14, color: "var(--text-subtle)" }}>Pierre tenker …</div>
            ) : (
              <>
                {coaching?.summary && <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{coaching.summary}</div>}
                {tips.map((t, i) => (
                  <div key={i} style={{ fontSize: 15, lineHeight: 1.6, marginTop: i ? 8 : 0 }}>
                    <b>{t.focus}:</b> {t.tip}
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
          <button onClick={summary.passed && onNext ? onNext : start} style={btn(true)}>
            {summary.passed && onNext ? nextLabel : "🎙 Prøv igjen"}
          </button>
          {summary.passed ? (
            <button onClick={start} style={btn(false)}>🎙 Prøv igjen</button>
          ) : onNext && <button onClick={onNext} style={btn(false)}>{nextLabel}</button>}
        </div>
        {privacy}
        {debugPanel}
      </div>
    );
  }

  // idle
  return (
    <div style={wrap}>
      {message && <div role="alert" style={{ fontSize: 15, color: "var(--text)", textAlign: "center" }}>{message}</div>}
      {!consent && (
        <div {...longPress} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 16px", fontSize: 15, lineHeight: 1.6, textAlign: "center", ...noSelect }}>
          🔒 Opptaket sendes til <b>Microsoft Azure</b> for å måle uttalen. Det lagres ikke i appen.
        </div>
      )}
      <button onClick={consent ? start : grantConsentAndStart} style={{ ...btn(true), width: "100%" }}>
        {consent ? (message ? "🎙 Prøv igjen" : "🎙 Si det") : "OK – start opptak"}
      </button>
      {consent && privacy}
      {consent && <AzureUsageMeter onlyWhenLow style={{ maxWidth: 340 }} />}
      {debugPanel}
    </div>
  );
}
