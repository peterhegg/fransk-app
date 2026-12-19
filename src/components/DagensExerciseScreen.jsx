import { useState, useRef, useEffect } from "react";
import BottomNav from "./BottomNav.jsx";
import { checkQuizAnswer, shuffle } from "../utils.jsx";
import { langCode, langNameNo } from "../content.js";
import PointsBadge, { Fireworks, TierPop, ConfettiBurst } from "./PointsBadge.jsx";
import { AutoPlayToggle, SpeakButton } from "./AudioControls.jsx";
import { TutorAnimated } from "./Tutor/Tutor.jsx";
import { tutorVisible } from "../hooks/useTutorPrefs.js";
import { useAutoSpeak } from "../hooks/useAutoSpeak.js";
import { isMemoryAidEnabled } from "../memory-aid/index.js";
import { GenderedWord, MemoryAidPicture, MemoryAidHook } from "../memory-aid/MemoryAid.jsx";
import {
  ExerciseFrame, PromptCard, PromptText, PromptRow, Phonetic, AnswerInput, FeedbackBox, AnswerLine,
  PrimaryButton, GhostButton, ResultScreen, SpeakableWord, useFeedbackEffects,
  instruction, FEEDBACK_TEXT, BUTTON_TEXT,
} from "./frame/index.js";

const langName = langNameNo.charAt(0).toUpperCase() + langNameNo.slice(1);

function DagensIntroPhase({ words, speak, onDone, icon, title, onBack, screen, showWords, onNav, exerciseRounds = 5, autoPlay, onToggleAutoPlay, onSkipWord, memoryAid = false, strictParticles = false }) {
  const [, setAidVersion] = useState(0);
  const [allCards, setAllCards] = useState(() =>
    Array.from({ length: exerciseRounds }, () => shuffle([...words])).flat()
  );
  const [idx, setIdx] = useState(0);
  const [noInput, setNoInput] = useState("");
  const [frInput, setFrInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [noResult, setNoResult] = useState("");
  const [frResult, setFrResult] = useState("");

  const card = allCards[idx];
  const isLast = idx === allCards.length - 1;
  const round = Math.floor(idx / words.length) + 1;

  const inputRef = useRef(null);
  const frRef = useRef(null);
  const reset = () => { setNoInput(""); setFrInput(""); setChecked(false); setNoResult(""); setFrResult(""); };
  const next = () => { reset(); if (isLast) onDone(); else setIdx(i => i + 1); };
  // One sound per card, for the weakest of the two answers.
  const overall = !checked ? null : [noResult, frResult].includes("wrong") ? "wrong" : [noResult, frResult].includes("close") ? "close" : "correct";
  useFeedbackEffects(overall, `${idx}`);

  const skip = () => {
    const skipFr = card.fr;
    const replacement = onSkipWord?.(skipFr) ?? null;
    // Remove all future occurrences of the skipped word
    const remaining = allCards.slice(idx + 1).filter(c => c.fr !== skipFr);
    // Insert replacement immediately as next card (index 0 of remaining), not at end
    const next = replacement
      ? [replacement, ...remaining]
      : remaining;
    if (next.length === 0) { onDone(); return; }
    setAllCards(prev => [...prev.slice(0, idx), ...next]);
  };

  useEffect(() => {
    if (autoPlay && card?.fr) {
      const t = setTimeout(() => speak(card.fr), 400);
      return () => clearTimeout(t);
    }
  }, [card?.fr, autoPlay, speak]);

  const submit = () => {
    if (!noInput.trim() || !frInput.trim()) return;
    setNoResult(checkQuizAnswer(noInput, card, false));
    setFrResult(checkQuizAnswer(frInput, card, true, { strictParticles }));
    setChecked(true);
  };

  const answered = idx + (checked ? 1 : 0);

  return (
    <ExerciseFrame title={title} icon={icon} onBack={onBack} right={<AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />}
      progress={{ done: answered, total: allCards.length }} answered={answered} instruction={instruction("copyWord")}
      primary={checked ? { label: isLast ? "Start testing" : BUTTON_TEXT.next, onClick: next } : { label: BUTTON_TEXT.check, onClick: submit, disabled: !noInput.trim() || !frInput.trim() }}
      bottomNav={<BottomNav screen={screen} showWords={showWords} onNav={onNav} />}>
      {/* Word and fields come first so both stay visible above the keyboard;
          the help below them is reachable but never pushes them down. */}
      <PromptCard>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, maxWidth: "100%" }}>
          {memoryAid && <MemoryAidPicture card={card} />}
          <SpeakableWord text={card.fr} speak={speak}><PromptText>{memoryAid ? <GenderedWord card={card} /> : card.fr}</PromptText></SpeakableWord>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "center", columnGap: 10 }}>
          <Phonetic>{card.phonetic}</Phonetic>
          <div lang="no" style={{ fontSize: "var(--ex-instruction-size)", color: "var(--text-subtle)" }}>{card.no}</div>
        </div>
      </PromptCard>

      {checked ? (
        <>
          {[
            { label: "Norsk", result: noResult, input: noInput, correct: card.no, lang: "no" },
            { label: langName, result: frResult, input: frInput, correct: card.fr, lang: langCode },
          ].map(({ label, result, input, correct, lang }) => (
            <FeedbackBox key={label} kind={result} title={`${label}: ${FEEDBACK_TEXT[result]}`} silent>
              {result === "correct" ? <span lang={lang}>{input}</span> : (
                <>
                  <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{input}</AnswerLine>
                  <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={lang}>{correct}</AnswerLine>
                </>
              )}
            </FeedbackBox>
          ))}
        </>
      ) : (
        <>
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "var(--ex-gap-fields)" }}
            // Enter in an empty field also moves to the other one (AnswerInput only submits text).
            onKeyDown={e => { if (e.key === "Enter" && !e.target.value.trim()) (e.target === inputRef.current ? frRef : inputRef).current?.focus(); }}>
            <AnswerInput inputRef={inputRef} value={noInput} onChange={setNoInput} lang="no" placeholder="Skriv på norsk…"
              onSubmit={() => frInput.trim() ? submit() : frRef.current?.focus()} />
            <AnswerInput inputRef={frRef} value={frInput} onChange={setFrInput} lang={langCode} placeholder={`Skriv på ${langNameNo}…`} autoFocus={false}
              onSubmit={() => noInput.trim() ? submit() : inputRef.current?.focus()} />
          </div>
        </>
      )}

      <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
        <SpeakButton onClick={() => speak(card.fr)} />
        <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
      </div>
      {memoryAid && <MemoryAidHook card={card} onAidChange={() => setAidVersion(v => v + 1)} />}
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>
        Ord {idx % words.length + 1} av {words.length}{exerciseRounds > 1 && ` · runde ${round} av ${exerciseRounds}`}
      </div>
      {!checked && <GhostButton onClick={skip}>Hopp over — kan dette allerede</GhostButton>}
    </ExerciseFrame>
  );
}

// Shared screen for Dagens øvelse – glose AND Daglig grammatikk
export default function DagensExerciseScreen({
  title, icon,
  phase,
  topic,
  dailyWords,
  queue,
  card,
  input, setInput,
  checked, result, stats, history = [],
  onStartExercise,
  onSubmit, onNext,
  onBack,
  speak,
  screen, showWords, onNav,
  exerciseRounds = 5,
  pointsInfo,
  autoPlay,
  onToggleAutoPlay,
  onSkipWord,
  tutorPrefs,
}) {
  const [fireworksDone, setFireworksDone] = useState(false);
  // Read once per mount: the profile toggle is changed outside this screen.
  const [memoryAidOn] = useState(isMemoryAidEnabled);
  const [tierPopDone, setTierPopDone] = useState(false);
  const [mestretDone, setMestretDone] = useState(false);
  useEffect(() => { setFireworksDone(false); setTierPopDone(false); setMestretDone(false); }, [card?.fr, card?.reverse]);

  // Grammar topics step through the theory card first, then the same learn-by-typing
  // walkthrough the glose flow uses, so the pairs are taught before they are tested.
  const [topicIntroDone, setTopicIntroDone] = useState(false);
  useEffect(() => { setTopicIntroDone(false); }, [topic?.id, phase]);

  useAutoSpeak(speak, card?.fr, autoPlay && !card?.reverse);

  useAutoSpeak(speak, card?.fr, checked && autoPlay && !!card?.reverse && (result === "correct" || result === "close"), 300);

  const isReverse = card?.reverse;
  const done = stats.correct + stats.wrong;

  const autoPlayToggle = <AutoPlayToggle autoPlay={autoPlay} onToggle={onToggleAutoPlay} />;
  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const showTutor = !!tutorPrefs && tutorVisible(tutorPrefs);
  const cardKey = `${card?.fr}|${card?.reverse ? 1 : 0}|${done}`;

  if (phase === 0 && !topic) return (
    <DagensIntroPhase words={dailyWords} speak={speak} onDone={onStartExercise} icon={icon} title={title} onBack={onBack} screen={screen} showWords={showWords} onNav={onNav} exerciseRounds={exerciseRounds} autoPlay={autoPlay} onToggleAutoPlay={onToggleAutoPlay} onSkipWord={onSkipWord} memoryAid={memoryAidOn} />
  );

  if (phase === 0 && topic && topicIntroDone) return (
    <DagensIntroPhase words={topic.pairs} speak={speak} onDone={onStartExercise} icon={icon} title={title} onBack={onBack} screen={screen} showWords={showWords} onNav={onNav} exerciseRounds={1} autoPlay={autoPlay} onToggleAutoPlay={onToggleAutoPlay} strictParticles />
  );

  // Verb topics are titled "<verb> — å <Norwegian>"; only the verb is spoken.
  const topicVerb = topic?.title.match(/^(.+?) — å /)?.[1];

  if (phase === 0 && topic) return (
    <ExerciseFrame title={title} icon={icon} onBack={onBack} right={autoPlayToggle} bottomNav={bottomNav}
      primary={{ label: "Lær ordene", onClick: () => setTopicIntroDone(true) }}>
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Dagens tema</div>
      <PromptCard>
        <PromptText>
          {topicVerb ? <><SpeakableWord text={topicVerb} speak={speak} />{topic.title.slice(topicVerb.length)}</> : topic.title}
        </PromptText>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{topic.subtitle}</div>
        <div style={{ fontSize: "var(--ex-body-size)", lineHeight: "var(--ex-line)", color: "var(--text)" }}>{topic.description}</div>
      </PromptCard>
      <PromptCard>
        {topic.pairs.slice(0, 3).map((p, i) => (
          <div key={i} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: "var(--ex-body-size)" }}>
            <SpeakableWord text={p.fr} speak={speak} />
            <span style={{ color: "var(--text-subtle)" }}>{p.no}</span>
          </div>
        ))}
        {topic.pairs.length > 3 && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>+ {topic.pairs.length - 3} til</div>}
      </PromptCard>
    </ExerciseFrame>
  );

  if (phase === 3) {
    const learned = topic ? topic.pairs : dailyWords;
    return (
      <ExerciseFrame title={title} icon={icon} onBack={onBack} confirmExit={false} bottomNav={bottomNav}>
        <ResultScreen icon="✦" title={topic ? `${topic.title} — ferdig!` : "Dagens øvelse fullført!"}
          subtitle={topic ? "Alle par er lagt til i grammatikkøvelsen din." : "5 nye ord kommer i morgen."}>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
            {learned.map((w, i) => (
              <li key={i} style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-inner)", padding: "8px 12px", fontSize: "var(--ex-body-size)", color: "var(--text)", textAlign: "left" }}>
                <span style={{ color: "var(--fb-correct)" }}>✓ </span>
                <SpeakableWord text={w.fr} speak={speak} />
                <span> = {w.no}</span>
                {w.phonetic && <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}> ({w.phonetic})</span>}
              </li>
            ))}
          </ul>
          <PrimaryButton onClick={onBack}>Tilbake til hjem</PrimaryButton>
        </ResultScreen>
      </ExerciseFrame>
    );
  }

  const phaseLabel = `Del ${phase === 1 ? 1 : 2} av 2`;
  const correctAnswer = isReverse ? card?.fr : card?.no;
  const answerLang = isReverse ? langCode : "no";
  const speakButtons = (
    <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
      <SpeakButton onClick={() => speak(card.fr)} />
      <SpeakButton onClick={() => speak(card.fr, 0.4)} slow />
    </div>
  );
  const targetWord = <SpeakableWord text={card?.fr} speak={speak}><PromptText>{card?.fr}</PromptText></SpeakableWord>;

  return (
    <>
    <ExerciseFrame title={title} icon={icon} onBack={onBack} right={autoPlayToggle} bottomNav={bottomNav}
      progress={{ done, total: done + queue.length - (checked ? 1 : 0) }} answered={done || 1}
      instruction={instruction(isReverse ? "translateToTarget" : "translateToNorwegian")}
      primary={!checked ? { label: BUTTON_TEXT.check, onClick: onSubmit, disabled: !input.trim() }
        : { label: queue.length <= 1 && phase === 2 ? "Se resultat" : queue.length <= 1 ? "Del 2" : result === "wrong" ? BUTTON_TEXT.tryAgain : BUTTON_TEXT.next, onClick: onNext }}>
      <PromptCard>
        {isReverse ? <PromptText>{card.no}</PromptText> : (
          <>
            {targetWord}
            <PromptRow><Phonetic>{card?.phonetic}</Phonetic>{speakButtons}</PromptRow>
          </>
        )}
      </PromptCard>

      {!checked ? (
        <>
          <AnswerInput value={input} onChange={setInput} onSubmit={onSubmit} lang={answerLang}
            placeholder={isReverse ? `Skriv på ${langNameNo}…` : "Skriv på norsk…"} />
        </>
      ) : (
        <>
          {result !== "wrong" && showTutor && history.length >= 5 && history.slice(-5).every(r => r === "correct") && (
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

          {result === "correct" && (
            <FeedbackBox kind="correct" effectKey={cardKey}>
              {isReverse && (<>{targetWord}<Phonetic>{card.phonetic}</Phonetic>{speakButtons}</>)}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          )}
          {result === "close" && (
            <FeedbackBox kind="close" effectKey={cardKey}>
              <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{input}</AnswerLine>
              <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={answerLang}>{correctAnswer}</AnswerLine>
              <Phonetic>{card.phonetic}</Phonetic>
              {isReverse && speakButtons}
              <PointsBadge pointsInfo={pointsInfo} />
            </FeedbackBox>
          )}
          {result === "wrong" && (
            <>
              <FeedbackBox kind="wrong" effectKey={cardKey}>
                <div style={{ display: "flex", gap: 14, alignItems: "flex-start", justifyContent: "center", width: "100%" }}>
                  {showTutor && (
                    <div style={{ color: "var(--fb-wrong)", flexShrink: 0 }}>
                      <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="wrong" crop="bust" size={76} title={tutorPrefs.tutorName} />
                    </div>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: showTutor ? "flex-start" : "center", textAlign: showTutor ? "left" : "center" }}>
                    <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{input}</AnswerLine>
                    <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={answerLang}>{correctAnswer}</AnswerLine>
                    <Phonetic>{card.phonetic}</Phonetic>
                    {speakButtons}
                    <PointsBadge pointsInfo={pointsInfo} />
                  </div>
                </div>
              </FeedbackBox>
              {topic && (
                <div style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-inner)", padding: "12px 16px", width: "100%" }}>
                  <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>Huskeregel</div>
                  <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: "var(--ex-line)" }}>{topic.description}</div>
                </div>
              )}
            </>
          )}
        </>
      )}
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{phaseLabel}</div>
    </ExerciseFrame>
    {pointsInfo?.justMastered && !fireworksDone && (
      <Fireworks onDone={() => setFireworksDone(true)} />
    )}
    {pointsInfo?.justMastered && showTutor && !mestretDone && (
      <div onClick={() => setMestretDone(true)}
        style={{ position: "fixed", inset: 0, zIndex: 200, background: "var(--bg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "0 24px" }}>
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
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 28 }}>Stille framgang.</div>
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
