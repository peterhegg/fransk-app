import { proxyFetch, apiErrorText } from "../api.js";
import { AutoPlayToggle, SpeakButton } from "./AudioControls.jsx";
import { useRef, useState, useEffect } from "react";
import { GRAMMAR_TOPICS, langCode, langNameNo } from "../content.js";
import { loadUserProfile, checkQuizAnswer } from "../utils.jsx";
import BottomNav from "./BottomNav.jsx";
import PointsBadge, { Fireworks, TierPop, ConfettiBurst } from "./PointsBadge.jsx";
import { TutorAnimated } from "./Tutor/Tutor.jsx";
import { tutorVisible } from "../hooks/useTutorPrefs.js";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import {
  ExerciseFrame, PromptCard, PromptText, PromptRow, Phonetic, EmptyState, ChoiceGrid, AnswerInput,
  FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, useRetryOnce,
  useRoundProgress, MAX_RETURNS, instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, ROUND_TEXT,
} from "./frame/index.js";

const NO_ANSWER_MSG = "Fikk ikke svar. Prøv igjen.";

// Shared screen for Gloseøvelse AND Grammatikkøvelse.
// Grading, points and queue order live in App.jsx (onSubmit / onNext). Retry once
// is on for typed answers; onRetryScore(result), when given, scores the second try.
// requeue tells where App puts a wrong card: "later" (3 places on) or "end" (end of round, once).
export default function QuizExerciseScreen({
  title, icon, emptyMsg,
  queue, card, input, setInput, checked, result, stats, history = [], options, mode,
  onSubmit, onNext, onBack, onRetryScore, requeue = "later", checkOptions,
  speak,
  screen, showWords, onNav,
  pointsInfo, autoPlay, onToggleAutoPlay, isOnline, tutorPrefs,
}) {
  const inputRef = useRef(null);
  const [fireworksDone, setFireworksDone] = useState(false);
  const [tierPopDone, setTierPopDone] = useState(false);
  const [mestretDone, setMestretDone] = useState(false);
  const [aiHint, setAiHint] = useState(null);
  const [aiHintLoading, setAiHintLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [secondInput, setSecondInput] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [wrongCards, setWrongCards] = useState([]); // missed on the first try, listed at the end
  const hintAbortRef = useRef(null);

  const cardKey = card ? `${card.id ?? card.fr}|${card.reverse ? 1 : 0}|${stats.correct + stats.wrong}` : "none";
  const retry = useRetryOnce({ enabled: mode !== "choice", firstResult: checked ? result : null, resetKey: cardKey });

  useEffect(() => {
    hintAbortRef.current?.abort();
    setFireworksDone(false); setTierPopDone(false); setMestretDone(false); setAiHint(null); setAiHintLoading(false); setAiError(""); setSecondInput("");
  }, [cardKey]);

  const requestHint = () => {
    if (!card || !isOnline || aiHintLoading || aiHint) return;
    hintAbortRef.current?.abort();
    const controller = new AbortController();
    hintAbortRef.current = controller;
    setAiHintLoading(true);
    setAiHint(null);
    setAiError("");
    const lvl = (loadUserProfile().level) || "A1/A2";
    const question = card.reverse ? `"${card.no}" (norsk → ${langNameNo})` : `"${card.fr}" (oversett til norsk)`;
    const correct = card.reverse ? card.fr : card.no;
    const context = card.topicId
      ? `grammatikkøvelse (tema: ${card.topicId})`
      : `gloseøvelse (ord: ${card.fr} = ${card.no})`;
    const prompt = `Norsk ${lvl}-elev svarte ${result === "close" ? "nesten riktig" : "galt"} på en ${context}.\nSpørsmål: ${question}\nEleven svarte: "${input}"\nRiktig svar: "${correct}"\n\nForklar på norsk (2 korte setninger) SPESIFIKT hva som er galt — for akkurat disse ordene. Gi én huskeregel knyttet direkte til akkurat dette ordet.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`;
    proxyFetch({ model: "claude-haiku-4-5-20251001", max_tokens: 220, system: "Respond only with a valid JSON object, no markdown.", messages: [{ role: "user", content: prompt }] }, { signal: controller.signal }).then(async r => {
      const data = await r.json().catch(() => ({}));
      if (controller.signal.aborted) return;
      if (r.ok === false) { setAiError(apiErrorText(data, r.status)); return; }
      const text = data.content?.find(b => b.type === "text")?.text || "";
      const match = text.match(/\{[\s\S]*?\}/);
      if (match) setAiHint(JSON.parse(match[0]));
      else setAiError(NO_ANSWER_MSG);
    }).catch(() => { if (!controller.signal.aborted) setAiError(NO_ANSWER_MSG); }).finally(() => setAiHintLoading(false));
  };

  useEffect(() => {
    if (!checked || result !== "wrong" || !card) return;
    setWrongCards(list => list.some(w => w.fr === card.fr) ? list : [...list, card]);
  }, [checked, result, card]);

  useAutoSpeak(speak, card?.fr, autoPlay && !card?.reverse);

  useAutoSpeak(speak, card?.fr, retry.stage === "done" && autoPlay && !!card?.reverse && (retry.result === "correct" || retry.result === "close"), 300);
  const answered = stats.correct + stats.wrong;
  const round = useRoundProgress(queue, checked);
  const isFromBank = !!card?.id;
  const isReverse = !!card?.reverse;
  const grammarTip = card?.topicId ? GRAMMAR_TOPICS.find(t => t.id === card.topicId) : null;
  const showTutor = !!tutorPrefs && tutorVisible(tutorPrefs);
  const comesBack = result === "wrong" && (requeue === "later" || (requeue === "end" && (card?._returns || 0) < MAX_RETURNS));
  const isLastCard = checked && queue.length <= 1 && !comesBack;

  const frameProps = { title, icon, onBack, right: <AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />, bottomNav: <BottomNav screen={screen} showWords={showWords} onNav={onNav} /> };

  if (showResult) return (
    <ExerciseFrame {...frameProps} onBack={onNext} confirmExit={false} progress={{ done: round.total, total: round.total }}>
      <ResultScreen
        stats={[{ label: RESULT_TEXT.correct, value: stats.correct, tone: "success" }, { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" }]}
        primary={{ label: BUTTON_TEXT.finish, onClick: onNext }}>
        {wrongCards.length > 0 && (
          <ul aria-label={RESULT_TEXT.wrongWords} style={{ listStyle: "none", margin: 0, padding: 0, width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
            <li style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{RESULT_TEXT.wrongWords}</li>
            {wrongCards.map(w => (
              <li key={w.fr} style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-inner)", padding: "8px 12px", fontSize: "var(--ex-body-size)", color: "var(--text)", textAlign: "left" }}>
                <SpeakableWord text={w.fr} speak={speak}><span>{w.fr}</span></SpeakableWord>
                <span style={{ color: "var(--text-subtle)" }}> = {w.no}</span>
              </li>
            ))}
          </ul>
        )}
      </ResultScreen>
    </ExerciseFrame>
  );

  if (!card) return (
    <ExerciseFrame {...frameProps}>
      <EmptyState icon={icon} message={emptyMsg} />
    </ExerciseFrame>
  );

  const targetWord = (
    <SpeakableWord text={card.fr} speak={speak}><PromptText>{card.fr}</PromptText></SpeakableWord>
  );
  const speakButtons = (
    <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
      <SpeakButton onClick={() => speak(card.fr)} />
      <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
    </div>
  );
  const correctAnswer = isReverse ? card.fr : card.no;
  const answerLang = isReverse ? langCode : "no";
  const shownInput = retry.usedRetry ? retry.secondInput : input;
  const effectKey = `${cardKey}|${retry.stage}`;

  const submitSecond = () => {
    if (!secondInput.trim()) return;
    const r2 = checkQuizAnswer(secondInput, card, isReverse, checkOptions);
    if (!retry.submitSecond(r2, secondInput)) return;
    onRetryScore?.(r2);
  };
  const next = () => (isLastCard ? setShowResult(true) : onNext());

  const primary = retry.stage === "answer" ? { label: BUTTON_TEXT.check, onClick: onSubmit, disabled: !input.trim() }
    : retry.stage === "retry" ? { label: BUTTON_TEXT.check, onClick: submitSecond, disabled: !secondInput.trim() }
    : { label: isLastCard ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next, enter: true };

  const instructionText = mode === "choice"
    ? instruction("chooseTranslation")
    : instruction(isReverse ? "translateToTarget" : "translateToNorwegian");

  return (
    <>
    <ExerciseFrame {...frameProps} progress={{ done: round.done, total: round.total }} answered={answered} instruction={instructionText} primary={primary}>
      <PromptCard>
        {isReverse ? <PromptText>{card.no}</PromptText> : (
          <>
            {targetWord}
            <PromptRow><Phonetic>{card.phonetic}</Phonetic>{speakButtons}</PromptRow>
          </>
        )}
      </PromptCard>

      {retry.stage === "answer" && (
        mode === "choice" ? (
          <>
            <ChoiceGrid options={options} selected={input} onSelect={setInput} lang={isReverse ? langCode : "no"} />
          </>
        ) : (
          <>
            <AnswerInput inputRef={inputRef} value={input} onChange={setInput} onSubmit={onSubmit}
              placeholder={isReverse ? `Skriv på ${langNameNo}…` : "Skriv på norsk…"} lang={isReverse ? langCode : "no"} />
          </>
        )
      )}

      {retry.stage === "retry" && (
        <>
          <FeedbackBox kind="retry" effectKey={effectKey}>
            <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{input}</AnswerLine>
          </FeedbackBox>
          <AnswerInput value={secondInput} onChange={setSecondInput} onSubmit={submitSecond}
            placeholder={isReverse ? `Skriv på ${langNameNo}…` : "Skriv på norsk…"} lang={isReverse ? langCode : "no"} />
        </>
      )}

      {retry.stage === "done" && (
        <>
          {retry.result !== "wrong" && showTutor && history.length >= 5 && history.slice(-5).every(r => r === "correct") && (
            <div style={{ background: "var(--fb-correct-bg)", border: "1.5px solid var(--fb-correct-border)", borderRadius: "var(--radius-card)", padding: 16, width: "100%", display: "flex", alignItems: "flex-start", gap: 14 }}>
              <div style={{ color: "var(--fb-correct)", flexShrink: 0 }}>
                <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="encouraging" crop="bust" size={76} title={tutorPrefs.tutorName} nodOnMount />
              </div>
              <div style={{ flex: 1, paddingTop: 4 }}>
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--fb-correct)", fontWeight: 700, marginBottom: 4 }}>Fem på rad</div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 17, lineHeight: 1.45, color: "var(--text)" }}>
                  {["Fem på rad — det sitter!", "Du er inne i en god rytme.", "Kjempebra! Fortsett sånn.", "Bra! Disse kan du nå.", "Flott fremgang!"][card.fr.charCodeAt(0) % 5]}
                </div>
              </div>
            </div>
          )}

          {retry.result === "correct" && (
            <FeedbackBox kind="correct" title={retry.usedRetry ? FEEDBACK_TEXT.correctOnRetry : undefined} effectKey={effectKey}>
              {isReverse && (<>{targetWord}<Phonetic>{card.phonetic}</Phonetic>{speakButtons}</>)}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          )}

          {retry.result === "close" && (
            <FeedbackBox kind="close" effectKey={effectKey}>
              <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={answerLang} speak={mode === "choice"}>{shownInput}</AnswerLine>
              <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={isReverse ? langCode : "no"}>{correctAnswer}</AnswerLine>
              <Phonetic>{card.phonetic}</Phonetic>
              {speakButtons}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          )}

          {retry.result === "wrong" && (
            <>
              <FeedbackBox kind="wrong" effectKey={effectKey}>
                <div style={{ display: "flex", gap: 14, alignItems: "flex-start", textAlign: showTutor ? "left" : "center", width: "100%", justifyContent: "center" }}>
                  {showTutor && (
                    <div style={{ color: "var(--fb-wrong)", flexShrink: 0 }}>
                      <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="wrong" crop="bust" size={76} title={tutorPrefs.tutorName} />
                    </div>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: showTutor ? "flex-start" : "center" }}>
                    <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={answerLang} speak={mode === "choice"}>{shownInput}</AnswerLine>
                    <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={isReverse ? langCode : "no"}>{correctAnswer}</AnswerLine>
                    <Phonetic>{card.phonetic}</Phonetic>
                    {speakButtons}
                    <PointsBadge pointsInfo={pointsInfo} />
                  </div>
                </div>
              </FeedbackBox>
              {grammarTip && !aiHint && !aiHintLoading && (
                <div style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-inner)", padding: "12px 16px", width: "100%" }}>
                  <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>Huskeregel — {grammarTip.title}</div>
                  <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: "var(--ex-line)" }}>{grammarTip.description}</div>
                </div>
              )}
            </>
          )}

          {(retry.result === "wrong" || retry.result === "close") && !aiHint && !aiHintLoading && isOnline && (
            <button onClick={requestHint} className="ex-btn" style={{ minHeight: 44, background: "none", border: "1px solid var(--border)", borderRadius: "var(--radius-inner)", padding: "0 14px", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", cursor: "pointer", fontFamily: "var(--font-body)" }}>
              💡 Få tilbakemelding
            </button>
          )}
          {aiError && <div role="alert" style={{ fontSize: "var(--ex-small-size)", lineHeight: "var(--ex-line)", color: "var(--text)", textAlign: "center" }}>{aiError}</div>}
          {(aiHintLoading || aiHint) && (
            <div style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-inner)", padding: "12px 16px", width: "100%" }}>
              {aiHintLoading ? (
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", textAlign: "center" }}>🤔 Analyserer…</div>
              ) : aiHint ? (
                <>
                  {aiHint.forklaring && <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: "var(--ex-line)", marginBottom: aiHint.huskeregel ? 8 : 0 }}>{aiHint.forklaring}</div>}
                  {aiHint.huskeregel && (
                    <>
                      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 4 }}>Huskeregel</div>
                      <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: "var(--ex-line)" }}>{aiHint.huskeregel}</div>
                    </>
                  )}
                </>
              ) : null}
            </div>
          )}
        </>
      )}
      {/* Below the answer so the field stays above the keyboard. */}
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-muted)" }}>
        {round.repeating ? ROUND_TEXT.repeatWrong : isFromBank ? `Repetisjon · nivå ${card.level}` : "Nytt ord"}
      </div>
    </ExerciseFrame>
    {pointsInfo?.justMastered && !fireworksDone && (
      <Fireworks onDone={() => setFireworksDone(true)} />
    )}
    {pointsInfo?.justMastered && showTutor && !mestretDone && (
      <div
        onClick={() => setMestretDone(true)}
        style={{
          position: "fixed", inset: 0, zIndex: 200, background: "var(--bg)",
          display: "flex", flexDirection: "column", alignItems: "center",
          justifyContent: "center", textAlign: "center", padding: "0 24px",
        }}>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 18 }}>Mestret</div>
        <div style={{ color: "var(--color-streak)", position: "relative", marginBottom: 22 }}>
          <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="proud" crop="full" size={130} title={tutorPrefs.tutorName} heroMode />
          <span style={{ position: "absolute", top: 10, left: -18, fontSize: 16, opacity: 0.7 }}>✦</span>
          <span style={{ position: "absolute", top: -8, right: -14, fontSize: 22, opacity: 0.85 }}>✦</span>
          <span style={{ position: "absolute", top: 40, right: -28, fontSize: 12, opacity: 0.6 }}>✦</span>
        </div>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 22, lineHeight: 1.2, marginBottom: 8, color: "var(--text)" }}>
          {/* Tapping the word plays it without closing the layer. */}
          <span onClick={e => e.stopPropagation()}><SpeakableWord text={card?.fr} speak={speak} style={{ color: "var(--cream)" }} /></span> er mestret.
        </div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 28 }}>
          Stille framgang.
        </div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Trykk for å fortsette</div>
      </div>
    )}
    {pointsInfo?.tierAfter > pointsInfo?.tierBefore && !pointsInfo?.justMastered && !tierPopDone && (
      <>
        <ConfettiBurst />
        <TierPop tierAfter={pointsInfo.tierAfter} onDone={() => setTierPopDone(true)} />
      </>
    )}
    </>
  );
}
