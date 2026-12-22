import { proxyFetch, apiErrorText } from "../api.js";
import { KEY_REQUIRED, KEY_REQUIRED_TEXT, isKeyRequired } from "../device-key/keyRequired.js";
import { SpeakButton } from "../components/AudioControls.jsx";
import { useState, useRef, useEffect } from "react";
import { shuffle, logDailyAnswer, logSentenceAnswer, loadUserProfile } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import BottomNav from "../components/BottomNav.jsx";
import { langCode } from "../content.js";
import {
  ExerciseFrame, PromptCard, EmptyState, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, GhostButton, useRetryOnce,
  instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import { checkAgainstKeys } from "./sentence-check.js";

const NO_HINT_MSG = "Fikk ikke svar. Prøv igjen.";

function levelInstructions(level) {
  const l = level || "A1/A2";
  if (l === "A1") return "Maks 6 ord per setning. Kun presens, enkle pronomen, ingen negasjon.";
  if (l === "A1/A2") return "Maks 8 ord per setning. Presens, enkel negasjon, vanlige pronomen.";
  if (l === "A2") return "Maks 9 ord. Presens og perfektum, negasjon, spørsmål.";
  if (l === "A2/B1") return "10-12 ord. Bruk perfektum, preteritum og enkle konjunksjoner (fordi, men).";
  if (l === "B1") return "10-14 ord. Bruk preteritum, futurum, refleksive verb og objektpronomen.";
  if (l === "B1/B2") return "12-15 ord. Bruk futurum perfektum, kondisjonalis og relativsetninger.";
  if (l === "B2") return "Komplekse setninger. Konjunktiv, kondisjonalis, passiv, indirekte tale.";
  return "14+ ord. Avansert grammatikk: konjunktiv, passiv, inversjon, litterær stil.";
}

function buildSentencePrompt(words, grammarWords) {
  const lang = getActiveLang();
  const allWords = [...words, ...grammarWords];
  if (!allWords.length) return null;
  const sample = shuffle([...allWords]).slice(0, 40);
  const wordList = sample.map(w => `${w.fr} = ${w.no}`).join(", ");
  const count = Math.min(10, Math.max(2, Math.floor(allWords.length / 5)));
  const profile = loadUserProfile();
  const lvl = profile.level || "A1/A2";
  const lvlInstr = levelInstructions(lvl);
  return `Du er en ${lang.nameNo}-tutor som lager oversettelsesoppgaver (målspråk: ${lang.promptName || lang.nameEn}) for en norsk ${lvl}-elev${profile.dysleksi ? " med dysleksi" : ""}.

ORDBANK (bruk KUN disse ${lang.nameNo} ordene + konjugerte former + funksjonsord): ${wordList}

Lag nøyaktig ${count} norske setninger som eleven skal oversette til ${lang.nameNo}.

NIVÅKRAV (${lvl}): ${lvlInstr}
- Naturlige, korrekte norske og ${lang.nameNo} setninger
- Varier setningstyper (påstand, spørsmål, negasjon)

I "alt" legger du opptil 3 andre oversettelser som er like riktige, for eksempel med annen lovlig ordstilling. Ta bare med helt feilfrie setninger med samme betydning. Bruk en tom liste hvis det ikke finnes noen.

Svar KUN med en gyldig JSON-array, ingen markdown:
[{"no":"norsk setning","fr":"korrekt ${lang.nameNo} oversettelse","alt":["annen riktig oversettelse"]}]`;
}

export default function SentenceTranslationScreen({
  words, grammarWords, isOnline, onBack, speak, speaking, screen, showWords, onNav,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sentences, setSentences] = useState([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState("");
  const [correctFr, setCorrectFr] = useState("");
  const [explanation, setExplanation] = useState("");
  const [aiHint, setAiHint] = useState(null);
  const [aiHintLoading, setAiHintLoading] = useState(false);
  const [aiHintError, setAiHintError] = useState("");
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [secondInput, setSecondInput] = useState("");
  const [done, setDone] = useState(false);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const hintAbortRef = useRef(null);
  const lang = getActiveLang();
  const retry = useRetryOnce({ enabled: true, firstResult: checked ? result : null, resetKey: idx });

  useEffect(() => {
    const allWords = [...(words || []), ...(grammarWords || [])];
    if (!allWords.length) { setLoading(false); setError("no-words"); return; }
    if (!isOnline) { setLoading(false); setError("offline"); return; }
    fetchSentences(allWords);
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch one sentence set on mount
  }, []);

  const fetchSentences = async (allWords) => {
    const prompt = buildSentencePrompt(words || [], grammarWords || []);
    if (!prompt) { setLoading(false); setError("no-words"); return; }
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await proxyFetch({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 1500,
          system: `You are a ${lang.promptName || lang.nameEn} sentence generator. Respond only with a valid JSON array, no markdown.`,
          messages: [{ role: "user", content: prompt }],
        }, { signal: controller.signal });
      const data = await res.json();
      if (isKeyRequired(data)) { setLoading(false); setError(KEY_REQUIRED); return; }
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
    } catch {
      // proxyFetch's timeout also rejects with AbortError; only leaving aborts ours.
      if (!controller.signal.aborted) { setLoading(false); setError("network"); }
    }
  };

  const handleFocus = () => {
    setTimeout(() => inputRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 300);
  };

  const current = sentences[idx];

  const fetchAiHint = async (noSentence, frSentence, userInput, wordDiff) => {
    if (!isOnline) return;
    hintAbortRef.current?.abort();
    const controller = new AbortController();
    hintAbortRef.current = controller;
    setAiHintLoading(true);
    setAiHint(null);
    setAiHintError("");
    try {
      const res = await proxyFetch({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 250,
          system: `You are a ${lang.promptName} tutor. Respond only with a valid JSON object, no markdown.`,
          messages: [{ role: "user", content: (() => {
            const profile = loadUserProfile();
            return `Norsk ${profile.level || "A1/A2"}-elev oversatte en setning feil.\nNorsk: "${noSentence}"\nKorrekt ${lang.nameNo}: "${frSentence}"\nEleven svarte: "${userInput}"${wordDiff ? `\nFeil: ${wordDiff}` : ""}\n\nForklar på norsk (2 korte setninger) SPESIFIKT hva som er galt for akkurat disse ordene — ikke generelle regler. Gi én huskeregel knyttet til akkurat disse ordene/strukturen i denne setningen.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`;
          })() }],
        }, { signal: controller.signal });
      const data = await res.json();
      const text = data.content?.find(b => b.type === "text")?.text || "";
      const match = text.match(/\{[\s\S]*?\}/);
      if (res.ok === false) setAiHintError(apiErrorText(data, res.status));
      else if (match) setAiHint(JSON.parse(match[0]));
      else setAiHintError(NO_HINT_MSG);
    } catch {
      if (!controller.signal.aborted) setAiHintError(NO_HINT_MSG);
    }
    setAiHintLoading(false);
  };

  const checkInput = (value) => {
    const alternatives = Array.isArray(current.alt)
      ? current.alt.filter(a => typeof a === "string" && a.trim()).slice(0, 3)
      : [];
    return checkAgainstKeys(value, [current.fr, ...alternatives]);
  };

  // Daily count and sentence count for one graded attempt.
  const scoreAnswer = (res) => {
    logDailyAnswer("grammar");
    if (res !== "wrong") logSentenceAnswer();
  };

  const submit = () => {
    if (!input.trim() || !current) return;
    const { result: res, explanation: exp, key } = checkInput(input);
    const passed = res !== "wrong";
    setChecked(true); setResult(res); setCorrectFr(key); setExplanation(exp);
    setStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    scoreAnswer(res);
  };

  const submitSecond = () => {
    if (!secondInput.trim() || !current) return;
    const { result: res, explanation: exp, key } = checkInput(secondInput);
    if (!retry.submitSecond(res, secondInput)) return;
    setCorrectFr(key); setExplanation(exp);
    scoreAnswer(res);
  };

  const next = () => {
    if (idx + 1 >= sentences.length) { setDone(true); return; }
    setIdx(i => i + 1);
    setInput(""); setSecondInput(""); setChecked(false); setResult(""); setCorrectFr(""); setExplanation(""); setAiHint(null); setAiHintLoading(false); setAiHintError("");
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const frameProps = { title: "Oversett setningen", icon: <SentenceIcon />, onBack, bottomNav: <BottomNav screen={screen} showWords={showWords} onNav={onNav} /> };

  if (loading) return (
    <ExerciseFrame {...frameProps} primary={null}>
      <EmptyState icon={<SentenceIcon size={32} />} message="Genererer setninger fra ordbanken din…" />
    </ExerciseFrame>
  );

  if (error) return (
    <ExerciseFrame {...frameProps}
      primary={["parse", "network", KEY_REQUIRED].includes(error) ? { label: BUTTON_TEXT.tryAgain, onClick: () => { setError(""); setLoading(true); fetchSentences(); } } : null}>
      <EmptyState message={error === "no-words" ? "Ingen ord i ordbanken ennå. Gjør «Dagens fem gloser» for å lære dine første ord."
        : error === "offline" ? "Du er ikke på nett."
        : error === KEY_REQUIRED ? KEY_REQUIRED_TEXT
        : "Kunne ikke hente setninger. Prøv igjen."} />
      <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
    </ExerciseFrame>
  );

  const answered = stats.correct + stats.wrong;

  if (done) return (
    <ExerciseFrame {...frameProps} confirmExit={false} progress={{ done: answered, total: answered }}>
      <ResultScreen icon="📝"
        stats={[{ label: RESULT_TEXT.correct, value: stats.correct, tone: "success" }, { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" }]}
        primary={{ label: BUTTON_TEXT.finish, onClick: onBack }} />
    </ExerciseFrame>
  );

  const shownInput = retry.usedRetry ? retry.secondInput : input;
  const effectKey = `${idx}|${retry.stage}`;
  const primary = retry.stage === "answer" ? { label: BUTTON_TEXT.check, onClick: submit, disabled: !input.trim() }
    : retry.stage === "retry" ? { label: BUTTON_TEXT.check, onClick: submitSecond, disabled: !secondInput.trim() }
    : { label: idx >= sentences.length - 1 ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next };

  const answerField = (value, onChange, onSubmit, second) => (
    <textarea
      key={second ? "second" : "first"}
      ref={inputRef}
      rows={2}
      value={value}
      onChange={e => onChange(e.target.value)}
      onKeyDown={e => {
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        onSubmit();
      }}
      onFocus={handleFocus}
      autoFocus={second}
      lang={langCode}
      autoCapitalize="off"
      autoCorrect="off"
      autoComplete="off"
      spellCheck={false}
      placeholder={`Skriv setningen på ${lang.label.toLowerCase()}...`}
      aria-label={`Skriv setningen på ${lang.label.toLowerCase()}`}
      className="ex-input"
      style={{ lineHeight: "var(--ex-line)", resize: "none", fieldSizing: "content", flexShrink: 0 }}
    />
  );

  return (
    <ExerciseFrame {...frameProps} progress={{ done: answered, total: sentences.length }} answered={answered} primary={primary}
      instruction={instruction("translateToTarget")}>
      <PromptCard>
        <div style={{ fontSize: "var(--font-size-2xl)", color: "var(--text)", fontFamily: "var(--font-display)", lineHeight: 1.4 }}>{current?.no}</div>
      </PromptCard>

      {retry.stage === "answer" && answerField(input, setInput, submit, false)}

      {retry.stage === "retry" && (
        <>
          <FeedbackBox kind="retry" effectKey={effectKey}>
            <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{input}</AnswerLine>
          </FeedbackBox>
          {answerField(secondInput, setSecondInput, submitSecond, true)}
        </>
      )}

      {retry.stage === "done" && retry.result === "correct" && (
        <FeedbackBox kind="correct" title={retry.usedRetry ? FEEDBACK_TEXT.correctOnRetry : undefined} effectKey={effectKey} />
      )}

      {retry.stage === "done" && (retry.result === "close" || retry.result === "wrong") && (
        <FeedbackBox kind={retry.result} effectKey={effectKey}>
          {explanation && explanation.split(" · ").map((line, i) => <div key={i} style={{ fontSize: "var(--ex-small-size)", fontWeight: 500 }}>{line}</div>)}
          <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{shownInput}</AnswerLine>
          <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>
            <SpeakableWord text={correctFr} speak={speak}>{correctFr}</SpeakableWord>
          </AnswerLine>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <SpeakButton onClick={() => speak(correctFr)} />
            <SpeakButton onClick={() => speak(correctFr, 0.4)} slow />
          </div>
          {!aiHint && !aiHintLoading && <button onClick={() => fetchAiHint(current?.no, correctFr, shownInput, explanation)} className="ex-btn press" style={{ background: "none", border: "1px solid var(--border)", borderRadius: "var(--radius-control)", padding: "7px 14px", minHeight: 44, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", cursor: "pointer", fontFamily: "var(--font-body)" }}>💡 Få tilbakemelding</button>}
          {aiHintError && !aiHintLoading && <div role="alert" style={{ fontSize: "var(--ex-small-size)" }}>{aiHintError}</div>}
          <AiHintBlock loading={aiHintLoading} hint={aiHint} />
        </FeedbackBox>
      )}
    </ExerciseFrame>
  );
}

function AiHintBlock({ loading, hint }) {
  if (!loading && !hint) return null;
  const text = { fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: "var(--ex-line)" };
  return (
    <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border)", textAlign: "left" }}>
      {loading ? (
        <div style={{ ...text, color: "var(--text-subtle)", textAlign: "center" }}>🤔 Analyserer feilen…</div>
      ) : hint ? (
        <>
          {hint.forklaring && (
            <div style={{ ...text, marginBottom: 8 }}>{hint.forklaring}</div>
          )}
          {hint.huskeregel && (
            <>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 4 }}>Huskeregel</div>
              <div style={text}>{hint.huskeregel}</div>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

function SentenceIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--cream)" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="16" y2="12"/><line x1="3" y1="18" x2="19" y2="18"/>
    </svg>
  );
}
