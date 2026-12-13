import { proxyFetch, apiErrorText } from "../api.js";
import { useState, useRef, useEffect } from "react";
import {
  checkQuizAnswer, applyAnswerToWord, incrementAnswerCount, clearWordError,
  logDailyAnswer, logWordAnswer, touchStreak,
  shuffle} from "../utils.jsx";
import { PROXY_URL } from "../constants.js";
import { langCode, langNameNo } from "../content.js";
import { AutoPlayToggle, SpeakButton } from "../components/AudioControls.jsx";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import {
  ExerciseFrame, Instruction, PromptCard, PromptText, Phonetic, EmptyState, AnswerInput, FeedbackBox, AnswerLine,
  ResultScreen, SpeakableWord, GhostButton, useRetryOnce, instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import { useFocusPrimary } from "./useFocusPrimary.js";

const ICON = "✦";
const NO_ANSWER_MSG = "Fikk ikke svar. Prøv igjen.";

// Each error word becomes two cards: fr→no and no→fr
function buildQueue(worstWords) {
  const cards = worstWords.flatMap(w => [
    { ...w, reverse: false },
    { ...w, reverse: true },
  ]);
  return shuffle(cards);
}

export default function DagensRettelseScreen({
  words, setWords, worstWords,
  onBack, speak, speaking,
  screen, showWords, onNav,
  autoPlay, onToggleAutoPlay,
}) {
  const [queue, setQueue] = useState(() => buildQueue(worstWords));
  const [card, setCard] = useState(() => queue[0] || null);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState("");
  const [secondInput, setSecondInput] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [done, setDone] = useState(false);
  const [aiHint, setAiHint] = useState(null);
  const [aiHintLoading, setAiHintLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const hintAbortRef = useRef(null);

  const isReverse = !!card?.reverse;
  const [total] = useState(() => queue.length);
  const retry = useRetryOnce({ enabled: true, firstResult: checked ? result : null, resetKey: attempt });
  const finalInput = retry.usedRetry ? retry.secondInput : input;

  useEffect(() => {
    hintAbortRef.current?.abort();
    setAiHint(null); setAiHintLoading(false); setAiError("");
  }, [card?.fr, card?.reverse]);

  useAutoSpeak(speak, card?.fr, autoPlay && !card?.reverse);

  useAutoSpeak(speak, card?.fr, retry.stage === "done" && autoPlay && !!card?.reverse && retry.result !== "wrong", 300);

  useFocusPrimary(retry.stage === "done" && !done, attempt);

  const requestHint = () => {
    if (!card || !PROXY_URL || aiHintLoading || aiHint) return;
    hintAbortRef.current?.abort();
    const controller = new AbortController();
    hintAbortRef.current = controller;
    setAiHintLoading(true);
    setAiError("");
    const question = isReverse ? `"${card.no}" (norsk → ${langNameNo})` : `"${card.fr}" (${langNameNo} → norsk)`;
    const correct = isReverse ? card.fr : card.no;
    const wasWrong = retry.result === "wrong";
    const prompt = wasWrong
      ? `Norsk A1/A2-elev svarte galt på et ${langNameNo}kort.\nSpørsmål: ${question}\nEleven svarte: "${finalInput}"\nRiktig svar: "${correct}"\n\nForklar på norsk (1-2 korte setninger) SPESIFIKT hva som er galt. Gi én huskeregel knyttet direkte til akkurat dette ordet.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`
      : `Norsk A1/A2-elev lærte seg et ord på ${langNameNo} riktig: ${card.fr} = ${card.no}.\n\nGi én kort huskeregel på norsk som hjelper eleven å huske akkurat dette ordet. Ingen forklaring, bare huskeregelen.\nSvar KUN som JSON: {"forklaring":"","huskeregel":"..."}`;
    proxyFetch({ model: "claude-haiku-4-5-20251001", max_tokens: 180, system: "Respond only with a valid JSON object, no markdown.", messages: [{ role: "user", content: prompt }] }, { signal: controller.signal }).then(async r => {
      const data = await r.json().catch(() => ({}));
      if (controller.signal.aborted) return;
      if (r.ok === false) { setAiError(apiErrorText(data, r.status)); return; }
      const text = data.content?.find(b => b.type === "text")?.text || "";
      const match = text.match(/\{[\s\S]*?\}/);
      if (match) setAiHint(JSON.parse(match[0]));
      else setAiError(NO_ANSWER_MSG);
    }).catch(() => { if (!controller.signal.aborted) setAiError(NO_ANSWER_MSG); }).finally(() => setAiHintLoading(false));
  };

  // Daily goal, points and repetition. Both tries count; progress and queue follow the first.
  const scoreAnswer = (res) => {
    logDailyAnswer("rettelse");
    // Credit the correction to the word bank so fixing a word actually counts.
    const gc = incrementAnswerCount();
    const word = words.find(w => w.fr === card.fr);
    if (word) {
      const updated = applyAnswerToWord(word, res, gc);
      logWordAnswer(word.fr, word.no, word.phonetic, word.points || 0, updated.points || 0, res);
      setWords(prev => prev.map(w => (w.fr === card.fr ? updated : w)));
    }
    if (res === "correct") clearWordError(card.fr);
  };

  const submit = () => {
    if (!input.trim() || !card || checked) return;
    const res = checkQuizAnswer(input, card, isReverse);
    const passed = res !== "wrong";
    setChecked(true); setResult(res);
    setStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    scoreAnswer(res);
  };

  const submitSecond = () => {
    if (!secondInput.trim() || retry.stage !== "retry") return;
    const res = checkQuizAnswer(secondInput, card, isReverse);
    retry.submitSecond(res, secondInput);
    scoreAnswer(res);
  };

  const next = () => {
    const remaining = queue.slice(1);
    let upcoming = remaining;
    if (result === "wrong") {
      const at = Math.min(3, remaining.length);
      upcoming = [...remaining.slice(0, at), { ...card }, ...remaining.slice(at)];
    }
    if (!upcoming.length) { touchStreak(); setDone(true); return; }
    setQueue(upcoming); setCard(upcoming[0]);
    setInput(""); setSecondInput(""); setChecked(false); setResult(""); setAiError(""); setAttempt(a => a + 1);
  };

  const finished = !card || done;
  const answered = total - queue.length + (done || (result && result !== "wrong") ? 1 : 0);
  const effectKey = `${attempt}|${retry.stage}`;
  const answerLang = isReverse ? langCode : "no";
  const placeholder = isReverse ? `Skriv på ${langNameNo}…` : "Skriv på norsk…";

  const primary = retry.stage === "answer" ? { label: BUTTON_TEXT.check, onClick: submit, disabled: !input.trim() }
    : retry.stage === "retry" ? { label: BUTTON_TEXT.check, onClick: submitSecond, disabled: !secondInput.trim() }
    : { label: queue.length <= 1 && result !== "wrong" ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next };

  return (
    <ExerciseFrame
      primary={finished ? undefined : primary}
      title="Dagens rettelse" icon={ICON} onBack={onBack}
      right={<AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />}
      progress={card ? { done: answered, total } : null}
      answered={stats.correct + stats.wrong} confirmExit={!finished}
      instruction={finished ? null : instruction(isReverse ? "translateToTarget" : "translateToNorwegian")}>
      {done && (
        <ResultScreen
          stats={[
            { label: RESULT_TEXT.correct, value: stats.correct, tone: "success" },
            { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" },
          ]}
          primary={{ label: BUTTON_TEXT.finish, onClick: onBack }} />
      )}
      {!card && !done && (
        <EmptyState icon={ICON} message={"Ingen feil ennå. Gjør en øvelse først."} />
      )}
      {!finished && (
        <>
          <PromptCard>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--fb-wrong)" }}>
              {card.errorCount > 1 ? `${card.errorCount} feil siste 10 dager` : "Feil registrert"}
            </div>
            {isReverse ? <PromptText>{card.no}</PromptText> : (
              <>
                <SpeakableWord text={card.fr} speak={speak}><PromptText>{card.fr}</PromptText></SpeakableWord>
                <Phonetic>{card.phonetic}</Phonetic>
              </>
            )}
          </PromptCard>

          {retry.stage === "answer" && (
            <>
              <AnswerInput key={attempt} value={input} onChange={setInput} onSubmit={submit} placeholder={placeholder} lang={answerLang} />
            </>
          )}
          {retry.stage === "retry" && (
            <>
              <FeedbackBox kind="retry" effectKey={effectKey}>
                <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={answerLang}>{input}</AnswerLine>
              </FeedbackBox>
              <AnswerInput value={secondInput} onChange={setSecondInput} onSubmit={submitSecond} placeholder={placeholder} lang={answerLang} />
            </>
          )}
          {retry.stage === "done" && (
            <>
              <FeedbackBox kind={retry.result} effectKey={effectKey}
                title={retry.usedRetry && retry.result === "correct" ? FEEDBACK_TEXT.correctOnRetry : undefined}>
                {retry.result !== "correct" && (
                  <>
                    <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={answerLang}>{finalInput}</AnswerLine>
                    <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={answerLang}>{isReverse ? card.fr : card.no}</AnswerLine>
                  </>
                )}
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <SpeakableWord text={card.fr} speak={speak} />
                  <SpeakButton onClick={() => speak(card.fr, 0.5)} slow />
                </div>
              </FeedbackBox>
              {aiError && <div role="alert" style={{ fontSize: "var(--ex-small-size)", lineHeight: "var(--ex-line)", color: "var(--text)", textAlign: "center" }}>{aiError}</div>}
              {!aiHint && !aiHintLoading && <GhostButton onClick={requestHint}>💡 Få tilbakemelding</GhostButton>}
              {(aiHintLoading || aiHint) && (
                <div style={{ width: "100%", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: "12px 16px", fontSize: "var(--ex-body-size)", lineHeight: "var(--ex-line)", color: "var(--text)" }}>
                  {aiHintLoading ? "🤔 Analyserer…" : (
                    <>
                      {aiHint.forklaring && <div>{aiHint.forklaring}</div>}
                      {aiHint.huskeregel && <div style={{ marginTop: 8 }}><strong>Huskeregel:</strong> {aiHint.huskeregel}</div>}
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </ExerciseFrame>
  );
}
