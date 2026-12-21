import { proxyFetch, apiErrorText, SERVICE_UNREACHABLE_MSG } from "../api.js";
import { speak as ttsSpeak, stop as ttsStop } from "../tts.js";
import { ListeningSpeedControl } from "../components/AudioControls.jsx";
import { useListeningSpeed } from "../hooks/useListeningSpeed.js";
import { useState, useRef, useCallback, useEffect } from "react";
import { getActiveLang } from "../languages/index.js";
import { loadUserProfile, getActiveGoal, loadGoalOrder, logDailyAnswer, logSentenceAnswer, logGameSession } from "../utils.jsx";
import BottomNav from "../components/BottomNav.jsx";
import { Waveform, AudioButton } from "../components/GameUI.jsx";
import {
  ExerciseFrame, Instruction, ResultScreen, FeedbackIcon, SpeakableWord, useExitConfirm, useFeedbackEffects,
  instruction, BUTTON_TEXT, EXIT_TEXT, GAME_EXIT_TEXT, RESULT_TEXT, FEEDBACK_TEXT,
} from "../components/frame/index.js";
import "../styles/uttale-diktat.css";
import AiFeedback from "../components/AiFeedback.jsx";

function normalize(str) {
  return (str || "")
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]/g, "");
}

async function fetchStory(words, profile, signal) {
  const lang = getActiveLang();
  const goal = getActiveGoal(words, loadGoalOrder());
  const sampleWords = words
    .slice()
    .sort(() => Math.random() - 0.5)
    .slice(0, 12)
    .map(w => w.fr)
    .join(", ");

  const system = `You are a ${lang.promptName} language teacher creating dictation exercises for a Norwegian A1/A2 learner${profile.dysleksi ? " with dyslexia" : ""}.`;
  const prompt = `Write a short ${lang.nameEn} story (4–5 sentences, 50–70 words total) at A1/A2 level. Topic: ${goal.label}. Try to use some of these words where they fit naturally: ${sampleWords}.

Then select 5–7 important words (nouns, verbs, adjectives — not articles or short particles) to blank out.

Return ONLY valid JSON, no markdown:
${lang.promptExamples.dictation}

Rules:
- segments must reconstruct the full story exactly when concatenated
- answers must be in order of appearance
- blanked words must be exactly as they appear in the story`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await proxyFetch({
        max_tokens: 900,
        system,
        messages: [{ role: "user", content: prompt }],
      });
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { userText: apiErrorText(data, res.status) });
    const text = data.content?.find(b => b.type === "text")?.text || "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) continue;
    try {
      const parsed = JSON.parse(match[0]);
      if (parsed.full && Array.isArray(parsed.segments) && Array.isArray(parsed.answers)) {
        return parsed;
      }
    } catch {}
  }
  throw new Error("parse");
}

// Unsent answers are lost on leave, so the dialog says so (the frame's default text says they are saved).
const EXIT_DIALOG = { title: EXIT_TEXT.title, body: GAME_EXIT_TEXT.body };

function DiktatFrame({ onBack, answered = 0, ...props }) {
  const [requestBack, dialog] = useExitConfirm(onBack, answered, true, EXIT_DIALOG);
  return (
    <>
      <ExerciseFrame {...props} onBack={requestBack} confirmExit={false} />
      {dialog}
    </>
  );
}

// Keeps the focused field on screen when the phone keyboard opens.
function keepVisible(el) {
  el?.scrollIntoView?.({ block: "center" });
}

export default function HistoriediktatScreen({ words, onBack, speak, isOnline, screen, showWords, onNav, onGameComplete }) {
  const [mode, setMode]   = useState(null);
  const [phase, setPhase] = useState("mode");
  const [story, setStory] = useState(null);
  const [error, setError] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [inputs, setInputs]   = useState([]);
  const [results, setResults] = useState([]);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed, rate] = useListeningSpeed();
  const inputRefs = useRef([]);
  const [checkCount, setCheckCount] = useState(0);
  const abortRef = useRef(null);
  const creditedRef = useRef({ story: null, gaps: new Set() });
  const profile = loadUserProfile();
  const lang = getActiveLang();

  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const onResize = () => {
      if (document.activeElement?.tagName === "INPUT") keepVisible(document.activeElement);
    };
    viewport.addEventListener("resize", onResize);
    return () => viewport.removeEventListener("resize", onResize);
  }, []);

  const load = useCallback(async () => {
    setPhase("loading");
    setError(false);
    setErrorMsg("");
    setStory(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const s = await fetchStory(words, profile, controller.signal);
      setStory(s);
      setInputs(s.answers.map(() => ""));
      setResults([]);
      setPhase("listen");
    } catch (e) {
      // proxyFetch's timeout also rejects with AbortError; only leaving aborts ours.
      if (controller.signal.aborted) return;
      setErrorMsg(e.userText || SERVICE_UNREACHABLE_MSG);
      setError(true);
      setPhase("loading");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words]);

  const startMode = (m) => {
    setMode(m);
    setPhase("loading");
    load();
  };

  const playStory = () => {
    if (!story) return;
    setPlaying(true);
    ttsSpeak(story.full, { rate, onEnd: () => setPlaying(false) });
  };

  const stopPlay = () => { ttsStop(); setPlaying(false); };

  const handleInputChange = (idx, val) => {
    const next = [...inputs];
    next[idx] = val.toLowerCase();
    setInputs(next);
    const answer = story.answers[idx] || "";
    if (next[idx].length >= answer.length) {
      setTimeout(() => inputRefs.current[idx + 1]?.focus(), 80);
    }
  };

  const checkAnswers = () => {
    if (!story) return;
    const res = story.answers.map((ans, i) =>
      normalize(inputs[i]) === normalize(ans) ? "correct" : "wrong"
    );
    setResults(res);
    setCheckCount(n => n + 1);
    setPhase("result");
    stopPlay();
    // Each story counts once as a game and each gap once as an answer:
    // «Prøv igjen» must not count the same words again.
    if (creditedRef.current.story !== story) {
      creditedRef.current = { story, gaps: new Set() };
      logGameSession(story.answers.length);
    }
    res.forEach((r, i) => {
      if (r !== "correct" || creditedRef.current.gaps.has(i)) return;
      creditedRef.current.gaps.add(i);
      logDailyAnswer("vocab");
      logSentenceAnswer();
    });
    if (onGameComplete) onGameComplete();
  };

  const score = results.filter(r => r === "correct").length;
  const answerKind = phase !== "result" ? null : score === results.length ? "correct" : "wrong";
  useFeedbackEffects(answerKind, checkCount);

  const filled = inputs.filter(v => v.trim()).length;
  const frame = { icon: "📖", bottomNav: nav };
  // preventDefault on mouse down keeps the keyboard open while replaying.
  const replayButton = (
    <button onClick={playing ? stopPlay : playStory} onMouseDown={e => e.preventDefault()}
      aria-label={playing ? "Stopp avspilling" : "Hør historien"} className="press diktat-replay">
      {playing ? "⏹" : "▶"}
    </button>
  );
  const fieldProps = idx => ({
    ref: el => { inputRefs.current[idx] = el; },
    value: inputs[idx] || "",
    onChange: e => handleInputChange(idx, e.target.value),
    onKeyDown: e => { if (e.key === "Enter") { e.preventDefault(); inputRefs.current[idx + 1]?.focus() || checkAnswers(); } },
    onFocus: e => { const el = e.target; setTimeout(() => keepVisible(el), 250); },
    autoComplete: "off", autoCorrect: "off", autoCapitalize: "none", spellCheck: false,
  });

  // ── Mode selector ─────────────────────────────────────────────────────────
  if (phase === "mode") return (
    <DiktatFrame key={phase} {...frame} title="Historiediktat" onBack={onBack} instruction="Velg vanskelighetsgrad.">
      <button onClick={() => startMode("easy")} className="press diktat-mode">
        <span className="diktat-mode-title">📝 Enkel</span>
        <span className="diktat-mode-sub">Historien er synlig med tomme felt. Fyll inn ordene som mangler.</span>
      </button>
      <button onClick={() => startMode("hard")} className="press diktat-mode diktat-mode-hard">
        <span className="diktat-mode-title">🎧 Avansert — ekte diktat</span>
        <span className="diktat-mode-sub">Hør historien. Skriv ordene du husker.</span>
      </button>
    </DiktatFrame>
  );

  // ── Loading ───────────────────────────────────────────────────────────────
  if (phase === "loading") {
    if (error) return (
      <DiktatFrame key={phase} {...frame} title="Historiediktat" onBack={onBack} primary={{ label: BUTTON_TEXT.tryAgain, onClick: load }}>
        <div aria-hidden="true" style={{ fontSize: 40 }}>⚠️</div>
        <div className="diktat-muted">Kunne ikke laste historien</div>
        {errorMsg && <div className="diktat-muted">{errorMsg}</div>}
      </DiktatFrame>
    );
    return (
      <DiktatFrame key={phase} {...frame} title="Historiediktat" onBack={onBack} primary={null}>
        <div className="diktat-spinner" />
        <div role="status" className="diktat-muted">Lager historien…</div>
      </DiktatFrame>
    );
  }

  // ── Listen ────────────────────────────────────────────────────────────────
  if (phase === "listen") return (
    <DiktatFrame key={phase} {...frame}
      title={mode === "hard" ? "Ekte diktat" : "Enkel"}
      icon={mode === "hard" ? "🎧" : "📝"}
      onBack={() => { stopPlay(); setPhase("mode"); setMode(null); }}
      answered={filled}
      primary={{ label: "Klar til å fylle inn →", onClick: () => { stopPlay(); setPhase("fill"); } }}>
      <Instruction>Hør historien.</Instruction>

      <Waveform active={playing} />
      <AudioButton playing={playing} onClick={playing ? stopPlay : playStory} />
      <ListeningSpeedControl speed={speed} onChange={setSpeed} large />

      {playing && <div className="diktat-muted">Spiller…</div>}

      {mode === "easy" && story && (
        <div lang={lang.locale} className="diktat-card diktat-preview">
          {story.segments.map((seg, i) => (
            seg.blank
              ? <span key={i} style={{ color: "var(--cream)", fontWeight: 700 }}>____</span>
              : <span key={i}>{seg.text}</span>
          ))}
        </div>
      )}

      {mode === "hard" && (
        <div className="diktat-muted">Du skal skrive {story?.answers.length} ord fra historien.</div>
      )}
    </DiktatFrame>
  );

  // ── Fill ──────────────────────────────────────────────────────────────────
  if (phase === "fill") {
    let blankIdx = 0;
    return (
      <DiktatFrame key={phase} {...frame}
        title={mode === "hard" ? "Diktat" : "Fyll inn"}
        icon={mode === "hard" ? "🎧" : "📝"}
        onBack={() => { stopPlay(); setPhase("listen"); }}
        right={replayButton}
        progress={{ done: filled, total: story.answers.length }}
        primary={{ label: BUTTON_TEXT.check, onClick: checkAnswers }}>
        {mode === "easy" ? (
          <>
            <Instruction>{instruction("listenWrite")}</Instruction>
            <div className="diktat-card diktat-gaps">
              {story.segments.map((seg, si) => {
                if (!seg.blank) return <span key={si} lang={lang.locale}>{seg.text}</span>;
                const idx = blankIdx++;
                const answer = story.answers[idx] || "";
                const chars = Math.max(4, answer.length + 1);
                return (
                  <span key={si} className="diktat-gap">
                    <span className="diktat-number">{idx + 1}.</span>
                    <input {...fieldProps(idx)} aria-label={`Ord ${idx + 1}`} className="diktat-gap-input"
                      style={{ width: `calc(${chars}ch + 20px)` }} />
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <Instruction>Skriv de {story.answers.length} ordene du hørte, i riktig rekkefølge.</Instruction>
            {story.answers.map((_, idx) => (
              <div key={idx} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
                <span className="diktat-number">{idx + 1}.</span>
                <input {...fieldProps(idx)} placeholder={`ord ${idx + 1}`} className="ex-input" style={{ flex: 1, minWidth: 0 }} />
              </div>
            ))}
          </>
        )}
      </DiktatFrame>
    );
  }

  // ── Result ────────────────────────────────────────────────────────────────
  // A speaker after each sentence; both splits cut at the same punctuation.
  const sentences = story.full.match(/[^.!?…]*[.!?…]+|[^.!?…]+$/g) || [];
  let sentenceIdx = 0;
  const storyText = (text) => (text?.match(/[^.!?…]*[.!?…]+|[^.!?…]+/g) || []).map((part, i) => {
    const sentence = /[.!?…]$/.test(part) ? sentences[sentenceIdx++]?.trim() : null;
    return (
      <span key={i}>
        <span lang={lang.locale}>{part}</span>
        {sentence && <SpeakableWord text={sentence} speak={speak} rate={rate}>{""}</SpeakableWord>}
      </span>
    );
  });

  const total = results.length;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  let blankIdx2 = 0;
  return (
    <DiktatFrame key={phase} {...frame} title="Resultat" onBack={() => { stopPlay(); onBack(); }} primary={{ label: "Ny historie", onClick: () => { stopPlay(); load(); } }}>
      <ResultScreen
        icon={pct === 100 ? "🎉" : "📖"}
        subtitle={pct === 100 ? "Perfekt!" : pct >= 60 ? "Bra jobbet!" : "Øv mer og prøv igjen"}
        stats={[
          { label: RESULT_TEXT.correct, value: `${score}/${total}`, tone: "success" },
          { label: RESULT_TEXT.wrong, value: total - score, tone: "error" },
        ]}
        secondary={{ label: BUTTON_TEXT.tryAgain, onClick: () => { stopPlay(); setPhase("fill"); setInputs(story.answers.map(() => "")); setResults([]); } }}>
        <button type="button" onClick={playing ? stopPlay : playStory} className="ex-btn press diktat-story-play">
          {playing ? "⏹ Stopp" : "▶ Hør historien"}
        </button>

        <div className="diktat-card diktat-answers">
          {story.segments.map((seg, si) => {
            if (!seg.blank) return <span key={si}>{storyText(seg.text)}</span>;
            const idx = blankIdx2++;
            const correct = results[idx] === "correct";
            const kind = correct ? "correct" : "wrong";
            const typed = inputs[idx] || "—";
            const answer = story.answers[idx] || "";
            return (
              <span key={si} className={`diktat-answer diktat-answer-${kind}`} data-result={kind}>
                <span className="diktat-answer-word">
                  <span role="img" aria-label={correct ? FEEDBACK_TEXT.correct : FEEDBACK_TEXT.wrong} style={{ display: "flex" }}>
                    <FeedbackIcon kind={kind} size={18} />
                  </span>
                  <SpeakableWord text={answer} speak={speak} rate={rate}>{correct ? typed : answer}</SpeakableWord>
                </span>
                {!correct && <span className="diktat-typed">{FEEDBACK_TEXT.yourAnswer} {typed}</span>}
              </span>
            );
          })}
        </div>

        {score < total && (
          <AiFeedback
            isOnline={isOnline}
            resetKey={`diktat-${story.full}`}
            style={{ maxWidth: "100%", minHeight: 44, textAlign: "left" }}
            buildPrompt={() => {
              const wrongList = story.answers
                .map((ans, i) => ({ ans, typed: inputs[i] || "—", ok: results[i] === "correct" }))
                .filter(x => !x.ok)
                .map(x => `riktig "${x.ans}" — eleven skrev "${x.typed}"`)
                .join("; ");
              const lvl = profile.level || "A1/A2";
              return `Norsk ${lvl}-elev gjorde en ${lang.nameNo} diktatøvelse og fylte inn noen ord feil.\nHistorie: "${story.full}"\nFeil: ${wrongList}\n\nForklar på norsk (2-3 korte setninger) SPESIFIKT hva som er galt med stavingen eller bøyingen for akkurat disse ordene. Gi én huskeregel.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`;
            }}
          />
        )}
      </ResultScreen>
    </DiktatFrame>
  );
}
