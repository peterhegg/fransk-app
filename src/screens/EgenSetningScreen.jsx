// "Min egen setning": the learner writes a sentence with two words from the
// bank and the AI corrects it. No word points and no scheduling: only today's
// activity is logged.
import { useEffect, useRef, useState } from "react";
import { logGameSession, logSentenceAnswer, loadUserProfile } from "../utils.jsx";
import { proxyFetch, apiErrorText, SERVICE_UNREACHABLE_MSG } from "../api.js";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import { SpeakButton } from "../components/AudioControls.jsx";
import {
  ExerciseFrame, PromptCard, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, GhostButton, NotEnoughWords,
  instruction, EMPTY_TEXT, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, GAME_TEXT, OWN_SENTENCE_TEXT, fillLang,
} from "../components/frame/index.js";
import {
  MIN_WORDS, TASKS, MAX_SENTENCE, eligibleWords, pickTasks, seemsUsed, buildRequest, parseReply, judge, checkRewrite,
} from "./ownSentenceLogic.js";

const EMPTY_CARD = { text: "", loading: false, error: "", verdict: null, rewrite: "", tries: 0, problem: "", rewritten: false, skipped: false };
const NOTE = { fontSize: "var(--ex-small-size)", lineHeight: "var(--ex-line)" };

function SentenceField({ value, onChange, onSubmit, readOnly, label }) {
  const ref = useRef(null);
  // The screen keyboard shrinks the view, sometimes long after focus: keep the field in sight.
  useEffect(() => {
    const viewport = window.visualViewport;
    const keep = () => { if (document.activeElement === ref.current) ref.current.scrollIntoView?.({ block: "nearest" }); };
    viewport?.addEventListener("resize", keep);
    return () => viewport?.removeEventListener("resize", keep);
  }, []);
  return (
    <textarea
      ref={ref}
      rows={2}
      value={value}
      readOnly={readOnly}
      maxLength={MAX_SENTENCE}
      onChange={e => onChange(e.target.value)}
      onKeyDown={e => {
        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        onSubmit();
      }}
      onFocus={e => { const field = e.target; setTimeout(() => field.scrollIntoView?.({ behavior: "smooth", block: "nearest" }), 300); }}
      lang={langCode}
      autoCapitalize="off"
      autoCorrect="off"
      autoComplete="off"
      spellCheck={false}
      placeholder={label}
      aria-label={label}
      className="ex-input"
      style={{ lineHeight: "var(--ex-line)", resize: "none", fieldSizing: "content", flexShrink: 0 }}
    />
  );
}

export default function EgenSetningScreen({ words, grammarWords, isOnline, onBack, speak, screen, showWords, onNav }) {
  const lang = getActiveLang();
  const [eligible] = useState(() => eligibleWords([...(words || []), ...(grammarWords || [])], lang));
  const [tasks, setTasks] = useState(() => (eligible.length >= MIN_WORDS ? pickTasks(eligible) : null));
  const [idx, setIdx] = useState(0);
  const [card, setCard] = useState(EMPTY_CARD);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const requestRef = useRef(null);
  const rewriteRef = useRef(null);

  useEffect(() => () => {
    requestRef.current?.abort();
    requestRef.current = null;
  }, []);

  const patch = (changes) => setCard(c => ({ ...c, ...changes }));

  // The new field appears under a tall correction: scroll it up above the button row.
  const needsRewrite = !!card.verdict && !card.verdict.correct && !card.verdict.unchanged && !card.rewritten && !card.skipped;
  useEffect(() => {
    if (needsRewrite) rewriteRef.current?.scrollIntoView?.({ block: "end" });
  }, [needsRewrite, card.tries]);

  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  // No header icon: the title must fit next to «Tilbake» on a narrow phone.
  const frameProps = { title: "Min egen setning", onBack, bottomNav: nav };

  if (!tasks) return (
    <ExerciseFrame {...frameProps} confirmExit={false}>
      <NotEnoughWords icon="✍️" onBack={onBack} have={eligible.length} need={MIN_WORDS}
        message={eligible.length ? EMPTY_TEXT.needSingleWords.replace("{need}", MIN_WORDS).replace("{have}", eligible.length) : undefined} />
    </ExerciseFrame>
  );

  if (done) {
    const restart = () => {
      setTasks(pickTasks(eligible));
      setIdx(0);
      setCard(EMPTY_CARD);
      setCorrect(0);
      setDone(false);
    };
    return (
      <ExerciseFrame {...frameProps} confirmExit={false} progress={{ done: TASKS, total: TASKS }}>
        <ResultScreen
          icon="✍️"
          stats={[
            { label: RESULT_TEXT.correct, value: correct, tone: "success" },
            { label: RESULT_TEXT.wrong, value: TASKS - correct, tone: "error" },
            { label: GAME_TEXT.percent, value: `${Math.round((correct / TASKS) * 100)}%`, tone: "neutral" },
          ]}
          primary={{ label: BUTTON_TEXT.playAgain, onClick: restart }}
        />
        <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
      </ExerciseFrame>
    );
  }

  const pair = tasks[idx];
  const { verdict } = card;
  const sentence = card.text.trim();
  const rewriting = needsRewrite;
  const answered = idx + (verdict ? 1 : 0);

  const submit = async () => {
    if (!sentence || verdict || requestRef.current) return;
    if (!isOnline) { patch({ error: OWN_SENTENCE_TEXT.offline }); return; }
    const controller = new AbortController();
    requestRef.current = controller;
    patch({ loading: true, error: "" });
    let error = SERVICE_UNREACHABLE_MSG;
    let reply = null;
    try {
      const res = await proxyFetch(buildRequest(sentence, pair, lang, loadUserProfile()), { signal: controller.signal });
      const data = await res.json().catch(() => null);
      if (!res.ok) error = apiErrorText(data, res.status);
      else {
        reply = parseReply(data);
        error = OWN_SENTENCE_TEXT.badReply;
      }
    } catch {
      // Network error or timeout: the default message stands.
    }
    // Unmounted while waiting.
    if (requestRef.current !== controller) return;
    requestRef.current = null;
    if (!reply) { patch({ loading: false, error }); return; }
    const next = judge(reply, sentence, lang);
    if (next.correct) {
      setCorrect(n => n + 1);
      logSentenceAnswer();
    }
    patch({ loading: false, verdict: next });
  };

  const submitRewrite = () => {
    if (!rewriting || !card.rewrite.trim()) return;
    const { passed, explanation } = checkRewrite(card.rewrite, verdict.fixed, lang);
    patch({ rewritten: passed, problem: explanation, tries: card.tries + 1 });
  };

  const next = () => {
    if (idx + 1 >= TASKS) {
      logGameSession(TASKS);
      setDone(true);
      return;
    }
    setIdx(idx + 1);
    setCard(EMPTY_CARD);
  };

  const primary = !verdict
    ? card.loading ? { label: OWN_SENTENCE_TEXT.checking, disabled: true }
      : { label: card.error ? BUTTON_TEXT.tryAgain : BUTTON_TEXT.check, onClick: submit, disabled: !sentence }
    : rewriting ? { label: BUTTON_TEXT.check, onClick: submitRewrite, disabled: !card.rewrite.trim() }
      : { label: idx + 1 >= TASKS ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next, enter: true };

  const missing = verdict ? pair.filter(w => !seemsUsed(sentence, w)) : [];
  const writeLabel = fillLang(OWN_SENTENCE_TEXT.placeholder);

  return (
    <ExerciseFrame {...frameProps} progress={{ done: answered, total: TASKS }} answered={answered} primary={primary}
      instruction={instruction("ownSentence")}>
      {/* The two words side by side, so the sentence field stays above the keyboard. */}
      <PromptCard style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-around" }}>
        {pair.map(word => (
          <div key={word.base} data-word style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <SpeakableWord text={word.full} speak={speak} style={{ fontFamily: "var(--font-display)", fontSize: "var(--ex-prompt-size)", overflowWrap: "anywhere" }}>
              {word.full}
            </SpeakableWord>
            <div style={{ ...NOTE, color: "var(--text-subtle)" }}>{word.meaning}</div>
          </div>
        ))}
      </PromptCard>

      {!verdict && (
        <>
          <SentenceField value={card.text} label={writeLabel} readOnly={card.loading} onSubmit={submit}
            onChange={text => patch({ text, error: "" })} />
          {(card.error || !isOnline) && (
            <div role="alert" style={{ ...NOTE, textAlign: "center", color: "var(--fb-wrong)" }}>
              {card.error || OWN_SENTENCE_TEXT.offline}
            </div>
          )}
        </>
      )}

      {verdict && (
        <FeedbackBox kind={verdict.correct ? "correct" : "wrong"} effectKey={`${idx}`}>
          <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{sentence}</AnswerLine>
          <AnswerLine label={verdict.correct ? OWN_SENTENCE_TEXT.approved : OWN_SENTENCE_TEXT.fixed} strong>
            <SpeakableWord text={verdict.fixed} speak={speak}>{verdict.fixed}</SpeakableWord>
          </AnswerLine>
          <SpeakButton onClick={() => speak(verdict.fixed, 0.4)} slow />
          <div data-why style={NOTE}>{verdict.why}</div>
          {verdict.overruled && <div style={NOTE}>{OWN_SENTENCE_TEXT.overruled}</div>}
          {missing.map(word => (
            <div key={word.base} style={NOTE}>{OWN_SENTENCE_TEXT.wordNotSeen.replace("{word}", word.base)}</div>
          ))}
        </FeedbackBox>
      )}

      {rewriting && (
        <div ref={rewriteRef} data-rewrite style={{ width: "100%", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--ex-gap)" }}>
          <div style={{ ...NOTE, textAlign: "center", fontWeight: 600 }}>{OWN_SENTENCE_TEXT.rewrite}</div>
          {card.problem && (
            <FeedbackBox kind="retry" effectKey={`${idx}|${card.tries}`}>
              <div style={NOTE}>{card.problem}</div>
            </FeedbackBox>
          )}
          <SentenceField value={card.rewrite} label={OWN_SENTENCE_TEXT.rewrite} onSubmit={submitRewrite}
            onChange={rewrite => patch({ rewrite })} />
          <GhostButton onClick={() => patch({ skipped: true })}>{OWN_SENTENCE_TEXT.skip}</GhostButton>
        </div>
      )}

      {card.rewritten && <FeedbackBox kind="correct" title={OWN_SENTENCE_TEXT.rewritten} effectKey={`${idx}|rewritten`} />}
    </ExerciseFrame>
  );
}
