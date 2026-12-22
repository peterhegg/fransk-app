import { useState, useRef, useEffect, lazy, Suspense } from "react";
import { tutorName } from "../hooks/useTutorPrefs.js";
import { startRecording } from "../pronunciation/recorder.js";
import { assessPronunciation, fetchCoaching, shouldFallBack } from "../pronunciation/client.js";
import { summarize, wordLevel, LEVEL_UI } from "../pronunciation/scoring.js";
import { logAttempt, loadLog } from "../pronunciation/log.js";
import { buildFeedback, headline, praiseFor, weakestWord, evidenceFor } from "../pronunciation/feedback.js";
import { loadUserProfile } from "../utils.jsx";
import { speak as ttsSpeak, stop as ttsStop } from "../tts.js";
import { debugEnabled, setDebugEnabled, recordDiagnostics, latestDiagnostics } from "../pronunciation/debug.js";
import { noteAzureAttempt, invalidateAzureUsage } from "../pronunciation/usage.js";
import AzureUsageMeter from "./AzureUsageMeter.jsx";
import { revealOnMount } from "../reveal.js";

const PronunciationDebug = lazy(() => import("./PronunciationDebug.jsx"));
const DEBUG_PRESS_MS = 1500; // long press on the privacy line toggles the diagnostics panel

const CONSENT_KEY = "fransk-pronunciation-consent";
const readConsent = () => { try { return localStorage.getItem(CONSENT_KEY) === "1"; } catch { return false; } };

const MESSAGES = {
  no_speech: "Hørte ikke noe. Prøv igjen, litt høyere.",
  no_match: "Uttalemåleren fant ikke ordet. Vent litt, si det tydelig og prøv igjen.",
  rate_limited: "For mange forsøk på kort tid. Vent et minutt.",
  audio_too_short: "Opptaket var for kort. Prøv igjen.",
  audio_too_long: "Opptaket var for langt. Prøv en kortere setning.",
  audio_invalid: "Opptaket kunne ikke leses. Prøv igjen.",
  bad_response: "Fikk ikke målt uttalen. Prøv igjen.",
  unavailable: "Uttalemåleren er ikke tilgjengelig nå.",
  azure_daily_limit: "Dagens grense for uttalemåling er nådd. Prøv igjen i morgen.",
  azure_monthly_limit: "Azure-kvoten for måneden er brukt. Uttalescore er tilbake neste måned.",
  mic: "Mikrofonen er ikke tilgjengelig.",
  device_key_required: "Telefonen er ikke koblet til. Koble til under Brukerprofil.",
};

// Score of the most recent logged attempt at the same text (before this one).
function lastLoggedPron(referenceText) {
  try {
    const ref = referenceText.slice(0, 80);
    const hit = [...loadLog().attempts].reverse().find(a => a.ref === ref && typeof a.pron === "number");
    return hit ? hit.pron : null;
  } catch { return null; }
}

const btn = (primary) => ({
  minHeight: 56, borderRadius: 14, fontFamily: "var(--font-body)", fontSize: 17, fontWeight: 600, cursor: "pointer",
  padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
  ...(primary
    ? { background: "var(--cream)", color: "var(--bg)", border: "none", boxShadow: "0 4px 16px rgba(230,211,168,0.15)" }
    : { background: "var(--bg)", color: "var(--text)", border: "1.5px solid var(--border)" }),
});

export default function PronunciationCoach({ referenceText, kind = "word", phonetic, onResult, onUnavailable, onNext, nextLabel = "Neste" }) {
  const [phase, setPhase] = useState("idle"); // idle | recording | scoring | result
  const [profile] = useState(loadUserProfile); // level + readingMode drive how much feedback is shown
  const [previousPron, setPreviousPron] = useState(null);
  const [attemptsHere, setAttemptsHere] = useState(0);
  const [showMore, setShowMore] = useState(false);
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
      // Azure got audio but could not find the words in it: a different hint than "too quiet".
      const key = e.code === "no_speech" && e.recognitionStatus && e.recognitionStatus !== "InitialSilenceTimeout" ? "no_match" : e.code;
      setMessage(MESSAGES[key] || MESSAGES.bad_response);
      setPhase("idle");
      return;
    }
    noteAzureAttempt(durationSec);
    if (!mountedRef.current) return;
    const s = summarize(data);
    setPreviousPron(lastLoggedPron(referenceText));
    logAttempt({ referenceText, kind, result: data });
    setAttemptsHere(n => n + 1);
    setResult(data);
    setSummary(s);
    setSelected(null);
    setShowMore(false);
    // Claude is asked only when Azure measured sounds in the weakest word; with
    // word scores only, the honest tip is "listen slowly and repeat" (built locally).
    const ev = evidenceFor(weakestWord(data));
    const askCoach = s.level !== "good" && (ev.kind === "sound" || ev.kind === "phoneme");
    setCoaching(askCoach ? null : false);
    setPhase("result");
    onResult?.(s);

    if (askCoach) {
      const onCoachDiag = current && ((c) => {
        current.coach = c;
        if (mountedRef.current && attemptRef.current === attempt) setDiag({ ...current });
      });
      const tips = await fetchCoaching({ referenceText, words: data.words, level: profile.level, signal: controller.signal, onDiagnostics: onCoachDiag || undefined });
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

  const hearModel = (text, rate = 0.7) => { stopOwnAudio(); ttsSpeak(text, { rate }); };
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
    <div {...longPress} style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center", lineHeight: 1.5, maxWidth: 340, ...noSelect }}>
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
        <div role="status" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Jeg hører på deg …</div>
      </div>
    );
  }

  if (phase === "scoring") {
    return <div style={wrap} role="status"><div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", padding: 20 }}>Måler uttalen …</div></div>;
  }

  if (phase === "result" && result && summary) {
    const head = headline(summary);
    const ui = LEVEL_UI[summary.level];
    const fb = buildFeedback({ result, summary, level: profile.level, kind, phonetic, coach: coaching || null, previousPron });
    const weak = weakestWord(result);
    const sel = selected !== null ? result.words[selected] : null;
    const easy = !!profile.readingMode;
    const text = { fontSize: easy ? 18 : 17, lineHeight: easy ? 1.8 : 1.6, maxWidth: easy ? "28ch" : "34ch", fontStyle: "normal" };
    const small = { ...btn(false), minHeight: 48, fontSize: "var(--ex-small-size)", padding: "4px 8px", flex: 1 };
    const retryPrimary = fb.retryFirst && (attemptsHere <= 1 || !summary.passed);
    const primary = retryPrimary || !onNext ? { label: "🎙 Prøv igjen", act: start } : { label: nextLabel, act: onNext };
    const secondary = retryPrimary ? (onNext ? { label: nextLabel, act: onNext } : null) : { label: "🎙 Prøv igjen", act: start };

    return (
      <div style={wrap}>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: ui.color, fontWeight: 700, fontSize: 24 }}>{head.title}</div>
          {head.score && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>{head.score}</div>}
          {fb.improvement && <div style={{ fontSize: "var(--ex-body-size)", fontWeight: 600, marginTop: 6 }}>🎉 {fb.improvement.text}</div>}
        </div>

        {fb.tone === "good" ? (
          <div style={{ ...text, textAlign: "center" }}>{praiseFor(summary.pron)}</div>
        ) : (
          <div style={{ width: "100%", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 16px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
            {coaching === null ? (
              <div style={{ ...text, color: "var(--text-subtle)" }}>{tutorName()} lytter …</div>
            ) : fb.main && (
              <div style={{ ...text, textAlign: "center" }}>{fb.main}</div>
            )}
            {weak && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, width: "100%" }}>
                <button onClick={() => hearModel(weak.word)} aria-label={`Hør ${weak.word}`} style={small}>🔊 Hør</button>
                <button onClick={() => hearModel(weak.word, 0.4)} aria-label={`Hør ${weak.word} sakte`} style={small}>🐢 Sakte</button>
                <button onClick={() => hearOwn(weak)} aria-label={`Hør deg selv si ${weak.word}`} style={small}>▶ Deg</button>
              </div>
            )}
            {fb.listenAgain && <div style={{ ...text, fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", textAlign: "center" }}>Hør sakte, og prøv igjen.</div>}
            {fb.more.length > 0 && (
              <>
                <button onClick={() => setShowMore(v => !v)} aria-expanded={showMore}
                  style={{ background: "none", border: "none", color: "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", cursor: "pointer", minHeight: 44, textDecoration: "underline" }}>
                  {showMore ? "Vis mindre" : "Vis mer"}
                </button>
                {showMore && fb.more.map((t, i) => <div key={i} style={{ ...text, fontSize: "var(--ex-body-size)", textAlign: "center" }}>{t}</div>)}
              </>
            )}
          </div>
        )}

        {kind === "sentence" && (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              {result.words.map((w, i) => {
                const lv = LEVEL_UI[wordLevel(w)];
                const active = selected === i;
                return (
                  <button key={i} onClick={() => { setSelected(active ? null : i); if (!active) hearModel(w.word); }} aria-pressed={active}
                    aria-label={`${w.word}, ${lv.label}`}
                    style={{ minHeight: 48, minWidth: 48, padding: "6px 12px", borderRadius: 12, cursor: "pointer", fontFamily: "var(--font-body)", background: lv.bg, color: "var(--text)", border: `${active ? 3 : 1.5}px solid ${lv.border}`, fontSize: 18, fontWeight: 600 }}>
                    <span aria-hidden="true" style={{ color: lv.color, marginRight: 4 }}>{lv.icon}</span>{w.word}
                  </button>
                );
              })}
            </div>
            {sel ? (
              <div style={{ display: "flex", gap: 8, width: "100%" }}>
                <button onClick={() => hearModel(sel.word)} style={small}>🔊 Fasit</button>
                <button onClick={() => hearOwn(sel)} style={small}>▶ Deg</button>
              </div>
            ) : (
              <button onClick={() => hearOwn(null)} style={{ ...small, flex: "none", width: "100%" }}>▶ Hør hele opptaket ditt</button>
            )}
          </>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
          <button ref={revealOnMount} onClick={primary.act} style={btn(true)}>{primary.label}</button>
          {secondary && <button onClick={secondary.act} style={btn(false)}>{secondary.label}</button>}
        </div>
        {privacy}
        {debugPanel}
      </div>
    );
  }

  // idle
  return (
    <div style={wrap}>
      {message && <div role="alert" style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.5, color: "var(--text)", textAlign: "center" }}>{message}</div>}
      {!consent && (
        <div {...longPress} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 16px", fontSize: "var(--ex-body-size)", lineHeight: 1.6, textAlign: "center", ...noSelect }}>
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
