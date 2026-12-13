import { proxyFetch, apiErrorText } from "../api.js";
import { useState, useRef, useEffect, lazy, Suspense } from "react";
import { shuffle, loadUserProfile, logDailyAnswer, logSentenceAnswer } from "../utils.jsx";
import BottomNav from "../components/BottomNav.jsx";
import { useVoiceRecognition, micErrorText } from "../hooks/useVoiceRecognition.jsx";
import { recordingSupported } from "../pronunciation/support.js";
import PronunciationFallback from "../components/PronunciationFallback.jsx";
import { revealOnMount } from "../reveal.js";
import { getActiveLang } from "../languages/index.js";
import { ExerciseFrame, PromptCard, FeedbackBox, ResultScreen, EmptyState, GhostButton, SpeakableWord, useBackHandler, instruction, BUTTON_TEXT, RESULT_TEXT } from "../components/frame/index.js";

// Recording + scoring code only loads when this screen actually shows the coach.
const PronunciationCoach = lazy(() => import("../components/PronunciationCoach.jsx"));
const WeakSoundsPanel = lazy(() => import("../components/WeakSoundsPanel.jsx"));

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Tense names come from the language file (fr: passé composé / imparfait).
function levelInstructions(level, { pastTense, narrativeTense }) {
  const l = level || "A1/A2";
  if (l === "A1") return "Maks 5 ord. Kun presens, enkle pronomen.";
  if (l === "A1/A2") return "Maks 8 ord. Presens, enkel negasjon.";
  if (l === "A2") return `8-9 ord. Presens og ${pastTense}, spørsmål.`;
  if (l === "A2/B1") return `9-11 ord. ${capitalize(pastTense)}, ${narrativeTense}, konjunksjoner.`;
  if (l === "B1") return `10-13 ord. ${capitalize(narrativeTense)}, futur, objektpronomen.`;
  return "12+ ord. Komplekse strukturer med variert grammatikk.";
}

function buildPrompt(words, grammarWords) {
  const allWords = [...words, ...grammarWords];
  if (!allWords.length) return null;
  const sample = shuffle([...allWords]).slice(0, 40);
  const wordList = sample.map(w => `${w.fr} = ${w.no}`).join(", ");
  const count = Math.min(8, Math.max(2, Math.floor(allWords.length / 5)));
  const profile = loadUserProfile();
  const lvl = profile.level || "A1/A2";
  const { nameNo, quizPrompt } = getActiveLang();
  return `Du er en ${nameNo}tutor som lager uttalelsesoppgaver for en norsk ${lvl}-elev${profile.dysleksi ? " med dysleksi" : ""}.

ORDBANK (bruk KUN disse ${nameNo}e ordene + konjugerte former + funksjonsord): ${wordList}

Lag nøyaktig ${count} norske setninger som eleven skal si høyt på ${nameNo}.

NIVÅKRAV (${lvl}): ${levelInstructions(lvl, quizPrompt)}
- Enkle setninger som er lette å uttale

Svar KUN med en gyldig JSON-array, ingen markdown:
[{"no":"norsk setning","fr":"korrekt ${nameNo} oversettelse"}]`;
}

function normalizeSentence(s) {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:«»"""]/g, " ")
    .replace(/[''`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return dp[m][n];
}

function matchSentence(recognized, correctFr) {
  if (!recognized || !correctFr) return { matched: false, score: 0 };
  const corWords = normalizeSentence(correctFr).split(" ").filter(Boolean);
  if (!corWords.length) return { matched: false, score: 0 };
  const tol = (w) => Math.max(1, Math.floor(w.length / 4));

  // Check all alternatives (pipe-separated from recognition engine)
  let bestScore = 0;
  for (const alt of recognized.split("|")) {
    const recWords = normalizeSentence(alt).split(" ").filter(Boolean);
    if (!recWords.length) continue;
    const matched = corWords.filter(cw =>
      recWords.some(rw => rw === cw || levenshtein(rw, cw) <= tol(cw))
    ).length;
    const s = matched / corWords.length;
    if (s > bestScore) bestScore = s;
  }
  return { matched: bestScore >= 0.65, score: bestScore };
}

export default function SaySentenceScreen({ words, grammarWords, isOnline, onBack, speak, speaking, screen, showWords, onNav }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [apiError, setApiError] = useState("");
  const [sentences, setSentences] = useState([]);
  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState(null); // null | "correct" | "incorrect"
  const [heard, setHeard] = useState("");
  const [done, setDone] = useState(false);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const hasSpoken = useRef(false);
  const abortRef = useRef(null);
  const { status, error: micError, startListening } = useVoiceRecognition();
  // null = Azure pronunciation scoring; a reason string = old Web Speech flow ("ikke uttalescore").
  const [coachDown, setCoachDown] = useState(() => (recordingSupported() ? null : "unsupported"));
  const [showWeak, setShowWeak] = useState(false);
  const [attempted, setAttempted] = useState(false); // current sentence has a scored try (progress + exit question)
  useBackHandler(() => { setShowWeak(false); return true; }, showWeak);

  const current = sentences[idx] || null;

  useEffect(() => {
    const allWords = [...(words || []), ...(grammarWords || [])];
    if (!allWords.length) { setLoading(false); setError("no-words"); return; }
    if (!isOnline) { setLoading(false); setError("offline"); return; }
    fetchSentences();
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch once on open
  }, []);

  useEffect(() => {
    if (current && !hasSpoken.current && !loading) {
      hasSpoken.current = true;
      setTimeout(() => speak(current.fr, 0.8), 400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- speaks once per sentence
  }, [idx, loading, current]);

  const retryFetch = () => {
    setError("");
    setLoading(true);
    fetchSentences();
  };

  const fetchSentences = async () => {
    const prompt = buildPrompt(words || [], grammarWords || []);
    if (!prompt) { setLoading(false); setError("no-words"); return; }
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await proxyFetch({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 600,
          system: `You are a ${getActiveLang().promptName} sentence generator. Respond only with a valid JSON array, no markdown.`,
          messages: [{ role: "user", content: prompt }],
        }, { signal: controller.signal });
      const data = await res.json().catch(() => ({}));
      if (res.ok === false) { setApiError(apiErrorText(data, res.status)); setLoading(false); setError("api"); return; }
      const text = data.content?.find(b => b.type === "text")?.text || "";
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        const valid = Array.isArray(parsed) ? parsed.filter(s => s.no && s.fr) : [];
        if (valid.length) {
          setSentences(valid);
          setLoading(false);
          return;
        }
      }
      setLoading(false); setError("parse");
    } catch (err) {
      // A timeout aborts inside proxyFetch and must still be reported.
      if (!controller.signal.aborted) { setLoading(false); setError("network"); }
    }
  };

  const handleListen = () => {
    setResult(null);
    setHeard("");
    const wordCount = current.fr.trim().split(/\s+/).length;
    const timeoutMs = Math.max(12000, wordCount * 2000 + 6000);
    startListening((transcript, meta) => {
      // Mic/engine failure or silence is not a wrong answer — don't score it.
      if (meta?.error) return;
      const firstAlt = transcript.split("|")[0];
      setHeard(firstAlt);
      const { matched } = matchSentence(transcript, current.fr);
      const res = matched ? "correct" : "incorrect";
      setResult(res);
      setAttempted(true);
      logDailyAnswer("grammar");
      if (matched) logSentenceAnswer();
      if (matched) {
        setStats(st => ({ correct: st.correct + 1, wrong: st.wrong }));
      } else {
        setStats(st => ({ correct: st.correct, wrong: st.wrong + 1 }));
      }
    }, {
      continuous: true,
      accumulateFinals: true,
      silenceMs: 2000,
      timeoutMs,
    });
  };

  // Called once per scored attempt from the pronunciation coach.
  const handleCoachResult = (summary) => {
    setAttempted(true);
    logDailyAnswer("grammar");
    if (summary.passed) {
      logSentenceAnswer();
      setStats(st => ({ correct: st.correct + 1, wrong: st.wrong }));
    } else {
      setStats(st => ({ correct: st.correct, wrong: st.wrong + 1 }));
    }
  };

  const next = () => {
    hasSpoken.current = false;
    setResult(null);
    setHeard("");
    setAttempted(false);
    if (idx + 1 >= sentences.length) {
      setDone(true);
      return;
    }
    setIdx(i => i + 1);
  };

  const isListening = status === "listening";

  if (showWeak) return (
    <Suspense fallback={null}>
      <WeakSoundsPanel onClose={() => setShowWeak(false)} screen={screen} showWords={showWords} onNav={onNav} />
    </Suspense>
  );

  const nav = showWords ? <BottomNav screen={screen} showWords={showWords} onNav={onNav} /> : null;
  const frame = { title: "Si setningen!", icon: <MicIcon />, onBack, bottomNav: nav };

  if (loading) return (
    <ExerciseFrame {...frame}>
      <div role="status"><EmptyState icon="📝" message="Genererer setninger fra ordbanken din…" /></div>
    </ExerciseFrame>
  );

  if (error) {
    const canRetry = error === "parse" || error === "network" || error === "api";
    return (
      <ExerciseFrame {...frame} primary={canRetry ? { label: BUTTON_TEXT.tryAgain, onClick: retryFetch } : { label: BUTTON_TEXT.back, onClick: onBack }}>
        <EmptyState message={error === "no-words" ? "Ingen ord i ordbanken ennå. Gjør «Dagens fem gloser» for å lære dine første ord."
          : error === "offline" ? "Ingen internettforbindelse — Claude er ikke tilgjengelig."
          : error === "api" ? apiError
          : error === "network" ? "Ingen kontakt. Sjekk nettet og prøv igjen."
          : "Kunne ikke hente setninger. Prøv igjen."} />
      </ExerciseFrame>
    );
  }

  if (done) return (
    <ExerciseFrame {...frame} confirmExit={false}>
      <ResultScreen icon="🗣️"
        stats={[{ label: RESULT_TEXT.correct, value: stats.correct, tone: "success" }, { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" }]}
        primary={{ label: BUTTON_TEXT.finish, onClick: onBack }}
        secondary={{ label: "📊 Se svake lyder", onClick: () => setShowWeak(true) }} />
    </ExerciseFrame>
  );

  const isLast = idx >= sentences.length - 1;
  // The coach brings its own buttons; the fixed row is only for the Web Speech fallback.
  const primary = !coachDown ? undefined
    : result === "correct" ? { label: isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next }
    : {
      label: isListening ? <><PulsingDot /> Hører på deg...</> : result === "incorrect" ? "🎙 Prøv igjen" : "🎙 Si setningen",
      onClick: handleListen,
      disabled: isListening,
    };

  return (
    <ExerciseFrame {...frame} instruction={instruction("saySentence")} primary={primary}
      progress={{ done: idx + (attempted ? 1 : 0), total: sentences.length }} answered={idx + (attempted ? 1 : 0)}>
      <PromptCard>
        <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", lineHeight: "var(--ex-line)" }}>{current?.no}</div>
        <SpeakableWord text={current?.fr} speak={speak} rate={0.8}>
          <span style={{ fontSize: "calc(var(--ex-instruction-size) * 1.4)", lineHeight: 1.4, fontFamily: "var(--font-display)" }}>{current?.fr}</span>
        </SpeakableWord>
        <div style={{ display: "flex", gap: 12, width: "100%", marginTop: 8 }}>
          <GhostButton onClick={() => speak(current.fr, 0.8)} style={{ flex: 1, border: `1.5px solid ${speaking ? "var(--cream)" : "var(--border)"}` }}>🔊 Hør</GhostButton>
          <GhostButton onClick={() => speak(current.fr, 0.4)} style={{ flex: 1 }}>🐢 Sakte</GhostButton>
        </div>
      </PromptCard>

      {!coachDown ? (
        <Suspense fallback={<div style={{ color: "var(--text-subtle)", padding: 20 }}>Laster …</div>}>
          <PronunciationCoach key={idx} referenceText={current.fr} kind="sentence" onUnavailable={setCoachDown}
            onResult={handleCoachResult} onNext={next} nextLabel={isLast ? "Ferdig 🎉" : "Neste setning →"} />
        </Suspense>
      ) : (<>
        <PronunciationFallback reason={coachDown} onRetry={() => setCoachDown(null)} />
        {result === "correct" && (
          <div ref={revealOnMount} style={{ width: "100%" }}>
            <FeedbackBox kind="correct" title="Setningen ble gjenkjent" effectKey={idx}>
              {heard && <div>Hørte: «<SpeakableWord text={heard} speak={speak} />»</div>}
            </FeedbackBox>
          </div>
        )}
        {result === "incorrect" && (
          <div ref={revealOnMount} style={{ width: "100%" }}>
            <FeedbackBox kind="wrong" title="Setningen ble ikke gjenkjent" effectKey={idx}>
              {heard
                ? <div>Hørte: «<SpeakableWord text={heard} speak={speak} />»</div>
                : <div>Ingenting ble fanget opp — si det litt høyere</div>
              }
              <SpeakableWord text={current?.fr} speak={speak} rate={0.6} />
              <div style={{ display: "flex", gap: 8, width: "100%", marginTop: 4 }}>
                <GhostButton onClick={() => speak(current.fr, 0.6)} style={{ flex: 1 }}>🔊 Hør igjen</GhostButton>
                <GhostButton onClick={next} style={{ flex: 1 }}>{isLast ? BUTTON_TEXT.seeResult : "Gå videre →"}</GhostButton>
              </div>
            </FeedbackBox>
          </div>
        )}

        {micError && !isListening && result !== "correct" && (
          <div role="alert" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center" }}>{micErrorText(micError)}</div>
        )}
      </>)}
      <button onClick={() => setShowWeak(true)} className="ex-btn" style={{ background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 48, padding: "0 12px" }}>📊 Svake lyder</button>
    </ExerciseFrame>
  );
}

function PulsingDot() {
  return (
    <span style={{
      display: "inline-block",
      width: 10,
      height: 10,
      borderRadius: "50%",
      background: "currentColor",
      marginRight: 8,
      animation: "pulse 1s ease-in-out infinite",
    }} />
  );
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--cream)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"/>
      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
      <line x1="12" y1="19" x2="12" y2="22"/>
      <line x1="8" y1="22" x2="16" y2="22"/>
    </svg>
  );
}
