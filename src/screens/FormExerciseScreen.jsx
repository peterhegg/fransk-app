import { useState } from "react";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import { touchStreak, shuffle, checkQuizAnswer, updateWordPoints, logWordAnswer, logDailyAnswer, loadAnswerCount, saveWords, loadUserProfile } from "../utils.jsx";
import { langCode, formLabels } from "../content.js";
import { AutoPlayToggle } from "../components/AudioControls.jsx";
import AiFeedback from "../components/AiFeedback.jsx";
import {
  ExerciseFrame, Instruction, PromptCard, PromptText, PromptRow, Phonetic, EmptyState, AnswerInput,
  FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, useRetryOnce,
  instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT,
} from "../components/frame/index.js";
import { useFocusPrimary } from "./useFocusPrimary.js";
import { ARTICLE_SETS, extractArticle, hideArticleSound, hideGenderHint } from "./articleCards.js";
import { personLabel } from "./verbPerson.js";

const FORM_TYPE_LABELS = formLabels || {
  pr: "Présent", pc: "Passé composé", imp: "Imparfait",
  f: "Futur", c: "Conditionnel", impv: "Impératif", pp: "Participe passé",
};

const TOPIC_FORM_TYPE = {
  etre: "pr", avoir: "pr", "er-verbs": "pr", reflexifs: "pr",
  "futur-proche": "pr", "passe-compose": "pc", imperatif: "impv",
  imparfait: "imp", "imparfait-vs-passe": "imp", conditionnel: "c",
  sein: "pr", haben: "pr", praesens: "pr",
};

const TOPIC_VERB_TITLE = {
  etre: "être", avoir: "avoir", "er-verbs": "parler (-er verb)",
  "passe-compose": "passé composé", reflexifs: "se lever (refleksiv)",
  "futur-proche": "futur proche", imperatif: "impératif",
  imparfait: "imparfait", "imparfait-vs-passe": "imparfait / p.c.",
  conditionnel: "conditionnel",
  sein: "sein", haben: "haben", praesens: "machen",
};

// "parler (-er verb)" → "parler", "imparfait / p.c." → "imparfait".
const verbToSpeak = (title) => title.split(" (")[0].split(" / ")[0];

const ARTICLE_TOPIC_IDS = new Set(["articles", "partitifs", "artikel"]);

function buildArticleQueue(words, grammarWords = []) {
  const cards = [];
  for (const w of words) {
    if (!w.forms?.length) continue;
    for (const [form, type] of w.forms) {
      if (type !== "n") continue;
      const parsed = extractArticle(form, langCode);
      if (parsed) cards.push({ word: w, noun: parsed.noun, answer: parsed.article, full: form });
    }
  }
  for (const w of grammarWords) {
    if (!ARTICLE_TOPIC_IDS.has(w.topicId)) continue;
    const parsed = extractArticle(w.fr, langCode);
    if (parsed) cards.push({ word: w, noun: parsed.noun, answer: parsed.article, full: w.fr, fromPhrase: true });
  }
  return shuffle(cards).slice(0, 15);
}

function buildConjugationQueue(words, grammarWords = []) {
  const verbTypes = new Set(["pr", "pc", "imp", "f", "c", "impv"]);
  const cards = [];
  for (const w of words) {
    if (!w.forms?.length) continue;
    for (const [form, type, translation] of w.forms) {
      if (!verbTypes.has(type)) continue;
      cards.push({ word: w, form, formType: type, person: personLabel(type, translation) });
    }
  }
  for (const w of grammarWords) {
    const ft = TOPIC_FORM_TYPE[w.topicId];
    if (!ft) continue;
    cards.push({
      word: { fr: TOPIC_VERB_TITLE[w.topicId] || w.topicId, no: w.no },
      form: w.fr,
      formType: ft,
      isGrammarPair: true,
    });
  }
  return shuffle(cards).slice(0, 15);
}

const resultStats = (total, missed) => [
  { label: RESULT_TEXT.correct, value: total - missed, tone: "success" },
  { label: RESULT_TEXT.wrong, value: missed, tone: "error" },
];

const muted = { fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" };

export function ArticleExerciseScreen({ words, grammarWords = [], onBack, speak, autoPlay, onToggleAutoPlay, screen, showWords, onNav }) {
  const [queue, setQueue] = useState(() => buildArticleQueue(words, grammarWords));
  const [card, setCard] = useState(() => queue[0] || null);
  const [chosen, setChosen] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [total] = useState(() => queue.length);
  const [missed, setMissed] = useState(0);
  const [done, setDone] = useState(false);
  const checked = chosen !== null;
  const result = checked ? (chosen === card.answer ? "correct" : "wrong") : "";

  useAutoSpeak(speak, card?.noun, autoPlay && !checked);
  useFocusPrimary(checked && !done, attempt);

  const submit = (pick) => {
    if (checked || !card) return;
    setChosen(pick);
    if (pick !== card.answer && !card.missed) setMissed(m => m + 1);
    logDailyAnswer("grammar");
    if (autoPlay) speak(card.full);
  };

  const next = () => {
    const remaining = queue.slice(1);
    let upcoming = remaining;
    if (result === "wrong") {
      const at = Math.min(3, remaining.length);
      upcoming = [...remaining.slice(0, at), { ...card, missed: true }, ...remaining.slice(at)];
    }
    if (!upcoming.length) { touchStreak(); setDone(true); return; }
    setQueue(upcoming); setCard(upcoming[0]);
    setChosen(null); setAttempt(a => a + 1);
  };

  const finished = !card || done;
  const answered = total - queue.length + (done || result === "correct" ? 1 : 0);
  const shownPhonetic = !finished && (checked && card.fromPhrase ? card.word.phonetic : hideArticleSound(card.word.phonetic, card));
  const options = (ARTICLE_SETS[langCode] || ARTICLE_SETS.fr).options;

  return (
    <ExerciseFrame
      title="Artikkeltest" icon="⬡" onBack={onBack}
      right={<AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />}
      progress={card ? { done: answered, total } : null}
      answered={answered + missed} confirmExit={!finished}
      instruction={finished ? null : instruction("chooseArticle")}
      primary={finished ? undefined : checked ? { label: queue.length <= 1 && result === "correct" ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next } : null}>
      {done && <ResultScreen stats={resultStats(total, missed)} primary={{ label: BUTTON_TEXT.finish, onClick: onBack }} />}
      {!card && <EmptyState icon="⬡" message="Ingen ord med artikkelformer ennå. Lær substantiver i Dagens øvelse." />}
      {!finished && (
        <>
          <PromptCard>
            <SpeakableWord text={checked ? card.full : card.noun} speak={speak}>
              <PromptText><span style={{ color: "var(--text-subtle)" }}>___ </span>{card.noun}</PromptText>
            </SpeakableWord>
            <Phonetic>{shownPhonetic}</Phonetic>
            <div style={muted}>{checked ? card.word.no : hideGenderHint(card.word.no)}</div>
          </PromptCard>
          {!checked ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%" }}>
              {options.map(opt => (
                <button key={opt} lang={langCode} className="ex-option press" onClick={() => submit(opt)}>{opt}</button>
              ))}
            </div>
          ) : (
            <FeedbackBox kind={result} effectKey={attempt}>
              {result === "wrong" && <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode} speak>{chosen}</AnswerLine>}
              <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>
                <SpeakableWord text={card.full} speak={speak} />
              </AnswerLine>
            </FeedbackBox>
          )}
        </>
      )}
    </ExerciseFrame>
  );
}

export function ConjugationExerciseScreen({ words, grammarWords = [], setWords, onBack, speak, autoPlay, onToggleAutoPlay, isOnline, screen, showWords, onNav }) {
  const [queue, setQueue] = useState(() => buildConjugationQueue(words, grammarWords));
  const [card, setCard] = useState(() => queue[0] || null);
  const [input, setInput] = useState("");
  const [secondInput, setSecondInput] = useState("");
  const [result, setResult] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [total] = useState(() => queue.length);
  const [missed, setMissed] = useState(0);
  const [done, setDone] = useState(false);
  const retry = useRetryOnce({ enabled: true, firstResult: result || null, resetKey: attempt });
  const answering = retry.stage === "answer";

  useAutoSpeak(speak, card?.word?.fr, autoPlay && answering);
  useFocusPrimary(retry.stage === "done" && !done, attempt);

  const check = (value) => checkQuizAnswer(value, { fr: card.form, no: card.form }, true, { strictParticles: true });

  const scoreAnswer = (res) => {
    logDailyAnswer("grammar");
    if (res === "close" || !setWords) return;
    const gc = loadAnswerCount();
    setWords(prev => {
      const updated = prev.map(w => {
        if (w.fr !== card.word.fr) return w;
        // The review hint for a lost mastery is internal: it must not be saved with the word,
        // where the next exercise would read it as its own. This test leaves repetition alone.
        const { _srOverride: _, ...u } = updateWordPoints(w, res, gc);
        logWordAnswer(w.fr, w.no, w.phonetic || "", w.points || 0, u.points || 0, res);
        return u;
      });
      saveWords(updated);
      return updated;
    });
  };

  const submit = () => {
    if (!input.trim() || !card || !answering) return;
    const res = check(input);
    setResult(res);
    if (res === "wrong") { if (!card.missed) setMissed(m => m + 1); }
    else if (autoPlay) speak(card.form);
    scoreAnswer(res);
  };

  const submitSecond = () => {
    if (!secondInput.trim() || retry.stage !== "retry") return;
    const res = check(secondInput);
    retry.submitSecond(res, secondInput);
    if (autoPlay) speak(card.form);
    scoreAnswer(res);
  };

  const next = () => {
    const remaining = queue.slice(1);
    let upcoming = remaining;
    if (result === "wrong") {
      const at = Math.min(3, remaining.length);
      upcoming = [...remaining.slice(0, at), { ...card, missed: true }, ...remaining.slice(at)];
    }
    if (!upcoming.length) { touchStreak(); setDone(true); return; }
    setQueue(upcoming); setCard(upcoming[0]);
    setInput(""); setSecondInput(""); setResult(""); setAttempt(a => a + 1);
  };

  const finished = !card || done;
  const answered = total - queue.length + (done || (result && result !== "wrong") ? 1 : 0);
  const tense = card ? FORM_TYPE_LABELS[card.formType] || card.formType : "";
  const shownInput = retry.usedRetry ? retry.secondInput : input;
  const effectKey = `${attempt}|${retry.stage}`;
  const placeholder = `Skriv ${tense.toLowerCase() || "bøyingsform"}…`;

  const primary = retry.stage === "answer" ? { label: BUTTON_TEXT.check, onClick: submit, disabled: !input.trim() }
    : retry.stage === "retry" ? { label: BUTTON_TEXT.check, onClick: submitSecond, disabled: !secondInput.trim() }
    : { label: queue.length <= 1 && result !== "wrong" ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next };

  return (
    <ExerciseFrame
      primary={finished ? undefined : primary}
      title="Bøyingstest" icon="⬡" onBack={onBack}
      right={<AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />}
      progress={card ? { done: answered, total } : null}
      answered={answered + missed} confirmExit={!finished}>
      {done && <ResultScreen stats={resultStats(total, missed)} primary={{ label: BUTTON_TEXT.finish, onClick: onBack }} />}
      {!card && <EmptyState icon="⬡" message="Ingen verb med bøyingsformer ennå. Lær verb i Dagens øvelse." />}
      {!finished && (
        <>
          <Instruction>{instruction(card.isGrammarPair ? "translateToTarget" : "conjugate")}</Instruction>
          <PromptCard>
            <div style={muted}>
              {tense}
              {card.isGrammarPair && <> · <SpeakableWord text={verbToSpeak(card.word.fr)} speak={speak}>{card.word.fr}</SpeakableWord></>}
            </div>
            <PromptRow>
              {card.person && <PromptText>{card.person} ___</PromptText>}
              {card.isGrammarPair ? <PromptText>{card.word.no}</PromptText>
                : <SpeakableWord text={card.word.fr} speak={speak}><PromptText>{card.word.fr}</PromptText></SpeakableWord>}
            </PromptRow>
            {!card.isGrammarPair && <PromptRow><Phonetic>{card.word.phonetic}</Phonetic><div style={muted}>{card.word.no}</div></PromptRow>}
          </PromptCard>

          {answering && (
            <>
              <AnswerInput key={attempt} value={input} onChange={setInput} onSubmit={submit} placeholder={placeholder} lang={langCode} />
            </>
          )}
          {retry.stage === "retry" && (
            <>
              <FeedbackBox kind="retry" effectKey={effectKey}>
                <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{input}</AnswerLine>
              </FeedbackBox>
              <AnswerInput value={secondInput} onChange={setSecondInput} onSubmit={submitSecond} placeholder={placeholder} lang={langCode} />
            </>
          )}
          {retry.stage === "done" && (
            <>
              <FeedbackBox kind={retry.result} effectKey={effectKey}
                title={retry.usedRetry && retry.result === "correct" ? FEEDBACK_TEXT.correctOnRetry : undefined}>
                {retry.result !== "correct" && (
                  <>
                    <AnswerLine label={FEEDBACK_TEXT.yourAnswer} lang={langCode}>{shownInput}</AnswerLine>
                    <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>
                      <SpeakableWord text={card.form} speak={speak} />
                    </AnswerLine>
                  </>
                )}
              </FeedbackBox>
              {retry.result !== "correct" && (
                <AiFeedback
                  isOnline={isOnline}
                  resetKey={`${card.word.fr}-${card.form}`}
                  buildPrompt={() => {
                    const lvl = loadUserProfile().level || "A1/A2";
                    return `Norsk ${lvl}-elev svarte galt på en bøyingstest (${tense}).\nVerb: ${card.word.fr} (${card.word.no})\nRiktig bøyingsform: "${card.form}"\nEleven svarte: "${shownInput}"\n\nForklar på norsk (2 korte setninger) SPESIFIKT hva som er galt med bøyingen — for akkurat dette verbet og denne tiden. Gi én huskeregel knyttet direkte til denne formen.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`;
                  }}
                />
              )}
            </>
          )}
        </>
      )}
    </ExerciseFrame>
  );
}
