import { proxyFetch } from "../api.js";
import { SpeakButton } from "../components/AudioControls.jsx";
import { useState, useRef, useEffect } from "react";
import { shuffle, logDailyAnswer, loadUserProfile } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import { langCode } from "../content.js";
import BottomNav from "../components/BottomNav.jsx";
import {
  ExerciseFrame, PromptCard, PromptText, EmptyState, ChoiceGrid, FeedbackBox, FeedbackIcon, AnswerLine, ResultScreen,
  SpeakableWord, GhostButton, instruction, BUTTON_TEXT, RESULT_TEXT, ROUND_TEXT, FEEDBACK_TEXT,
} from "../components/frame/index.js";
import { useFocusPrimary } from "./useFocusPrimary.js";
import { useRoundProgress, requeueAtEnd, requeuesWrong, MAX_RETURNS } from "../components/frame/roundQueue.js";

function levelInstructions(level) {
  const l = level || "A1/A2";
  if (l === "A1") return "Maks 5 ord. Kun presens, enkle pronomen. Alternativene: bytt kun pronomen eller artikkel.";
  if (l === "A1/A2") return "Maks 7 ord. Presens, negasjon. Alternativene: bytt pronomen, verbform eller artikkel.";
  if (l === "A2") return "8-9 ord. Presens og passé composé. Alternativene: bytt aux (avoir/être), verbform, artikkel.";
  if (l === "A2/B1") return "9-11 ord. Passé composé, imparfait. Alternativene: bytt tidsform, preposisjon, pronomen.";
  if (l === "B1") return "10-13 ord. Imparfait/futur/objektpronomen. Alternativene: bytt tidsform, pronomen (le/lui/y/en).";
  if (l === "B1/B2") return "12-15 ord. Futur antérieur, kondisjonalis, relativsetninger. Alternativene er nesten identiske men med ulik modus/tidsform.";
  if (l === "B2") return "Komplekse setninger med subjonctif, kondisjonalis, passiv. Alternativene er subtile.";
  return "Avansert grammatikk. Alternativene er svært like — kun stil og register skiller dem.";
}

function buildPrompt(words, grammarWords) {
  const lang = getActiveLang();
  const allWords = [...words, ...grammarWords];
  if (!allWords.length) return null;
  const sample = shuffle([...allWords]).slice(0, 40);
  const wordList = sample.map(w => `${w.fr} = ${w.no}`).join(", ");
  const count = Math.min(10, Math.max(4, Math.floor(allWords.length / 5)));
  const profile = loadUserProfile();
  const lvl = profile.level || "A1/A2";
  const lvlInstr = levelInstructions(lvl);
  const n = Math.min(6, count);
  const funcWords = lang.id === "de-CH"
    ? "ich/du/er/sie/es/wir/ihr/sie/der/die/das/ein/eine/und/in/ist/sind/bin/hat/haben/nicht/kein"
    : "je/tu/il/elle/nous/vous/ils/elles/le/la/les/l'/un/une/des/du/de/et/à/en/dans/est/sont/suis/a/ont/ne/pas";
  return `Lag ${n} ${lang.label.toLowerCase()} flervalgsoppgaver for norsk ${lvl}-elev${profile.dysleksi ? " med dysleksi" : ""}.

ORD (bruk KUN disse + funksjonsord: ${funcWords}):
${wordList}

Nivå (${lvl}): ${lvlInstr}

Ca. halvparten type A (norsk→${lang.label.toLowerCase()}) og halvparten type B (${lang.label.toLowerCase()}→norsk).
Alternativene MÅ være nesten identiske — kun ett ord forskjell (pronomen, artikkel, verbform eller preposisjon).

Svar KUN som JSON-array:
[{"prompt":"setningen","correct":"riktig svar","distractors":["nesten-riktig1","nesten-riktig2","nesten-riktig3"],"direction":"no-fr","tip":"spesifikk forklaring"}]

direction er "no-fr" eller "fr-no". tip forklarer akkurat denne forskjellen, ikke generelle regler.`;
}

function FlervalgIcon({ size = 18, opacity = 1 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--cream)" strokeWidth="2.2" strokeLinecap="round" style={{ opacity }}>
      <rect x="3" y="4" width="4" height="4" rx="1" /><line x1="10" y1="6" x2="21" y2="6" />
      <rect x="3" y="10" width="4" height="4" rx="1" /><line x1="10" y1="12" x2="21" y2="12" />
      <rect x="3" y="16" width="4" height="4" rx="1" /><line x1="10" y1="18" x2="21" y2="18" />
    </svg>
  );
}

const REQUEUE = requeuesWrong("generert-flervalg");
const questionKey = (q) => `${q.direction}|${q.prompt}`;

export default function GenerertFlervalgScreen({
  words, grammarWords, isOnline, onBack, speak, speaking, screen, showWords, onNav,
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState("");
  const [checked, setChecked] = useState(false);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [done, setDone] = useState(false);
  const abortRef = useRef(null);

  const MIN_WORDS = 6;

  useEffect(() => {
    const allWords = [...(words || []), ...(grammarWords || [])];
    if (!allWords.length) { setLoading(false); setError("no-words"); return; }
    if (allWords.length < MIN_WORDS) { setLoading(false); setError("too-few"); return; }
    if (!isOnline) { setLoading(false); setError("offline"); return; }
    fetchQuestions();
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch one question set on mount; retries go through the button
  }, []);

  const fetchQuestions = async () => {
    const prompt = buildPrompt(words || [], grammarWords || []);
    if (!prompt) { setLoading(false); setError("no-words"); return; }
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await proxyFetch({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 2500,
          system: `You are a ${getActiveLang().nameEn} exercise generator. Respond only with a valid JSON array, no markdown.`,
          messages: [{ role: "user", content: prompt }],
        }, { signal: controller.signal });
      const data = await res.json();
      const text = data.content?.find(b => b.type === "text")?.text || "";
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        let parsed;
        try { parsed = JSON.parse(match[0]); } catch { setLoading(false); setError("parse"); return; }
        if (Array.isArray(parsed) && parsed.length) {
          const prepared = parsed
            .filter(q => {
              const p = q.prompt || q.no;
              const c = q.correct || q.fr;
              const d = Array.isArray(q.distractors) ? q.distractors : [];
              return p && c && d.length >= 2;
            })
            .map(q => {
              const p = q.prompt || q.no;
              const c = q.correct || q.fr;
              const d = q.distractors || [];
              const dir = q.direction || "no-fr";
              const opts = shuffle([c, ...d.slice(0, 3)]);
              return { prompt: p, correct: c, distractors: d, direction: dir, tip: q.tip || "", options: opts };
            });
          if (prepared.length) { setQuestions(prepared); setLoading(false); return; }
        }
      }
      setLoading(false); setError("parse");
    } catch (err) {
      if (err.name !== "AbortError") { setLoading(false); setError("network"); }
    }
  };

  const current = questions[idx];
  const round = useRoundProgress(questions.slice(idx), checked, questionKey);
  const total = round.total;
  const wrongNow = checked && !!current && selected !== current.correct;
  const comesBack = REQUEUE && wrongNow && (current._returns || 0) < MAX_RETURNS;
  const isLast = idx >= questions.length - 1 && !comesBack;

  useFocusPrimary(checked && !done, idx);

  const submit = () => {
    if (!selected || !current || checked) return;
    const passed = selected === current.correct;
    setChecked(true);
    setStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    logDailyAnswer("grammar");
  };

  const next = () => {
    if (comesBack) {
      const back = requeueAtEnd([], current)[0];
      setQuestions(qs => [...qs, { ...back, options: shuffle(back.options) }]);
    } else if (idx + 1 >= questions.length) { setDone(true); return; }
    setIdx(i => i + 1);
    setSelected(""); setChecked(false);
  };

  const frameProps = {
    title: "Generert flervalg",
    icon: <FlervalgIcon />,
    onBack,
    bottomNav: <BottomNav screen={screen} showWords={showWords} onNav={onNav} />,
  };

  if (loading) return (
    <ExerciseFrame {...frameProps} primary={null}>
      <EmptyState icon={<FlervalgIcon size={32} opacity={0.35} />} message="Genererer flervalgsoppgaver…" />
    </ExerciseFrame>
  );

  if (error) return (
    <ExerciseFrame {...frameProps}
      primary={error === "parse" || error === "network" ? { label: BUTTON_TEXT.tryAgain, onClick: () => { setError(""); setLoading(true); fetchQuestions(); } } : undefined}>
      <EmptyState message={error === "no-words" ? "Ingen ord i ordbanken ennå. Gjør Dagens øvelse – glose for å lære dine første ord."
        : error === "too-few" ? `Du trenger minst ${MIN_WORDS} ord i ordbanken for denne øvelsen. Gjør noen Dagens øvelser først.`
        : error === "offline" ? "Ingen internettforbindelse — Claude er ikke tilgjengelig."
        : error === "parse" ? "Claude klarte ikke å generere oppgaver denne gangen. Prøv igjen — det hjelper av og til å prøve på nytt."
        : "Nettverksfeil. Sjekk forbindelsen og prøv igjen."} />
      <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
    </ExerciseFrame>
  );

  if (done) return (
    <ExerciseFrame {...frameProps} confirmExit={false} progress={{ done: total, total }}>
      <ResultScreen
        stats={[{ label: RESULT_TEXT.correct, value: stats.correct, tone: "success" }, { label: RESULT_TEXT.wrong, value: stats.wrong, tone: "error" }]}
        primary={{ label: BUTTON_TEXT.finish, onClick: onBack }} />
    </ExerciseFrame>
  );

  const passed = checked && selected === current.correct;
  const toNorwegian = current.direction === "fr-no";
  const targetText = toNorwegian ? current.prompt : current.correct;
  const answerLang = toNorwegian ? "no" : langCode;
  const sound = (
    <div style={{ display: "flex", gap: 12, justifyContent: "center", alignItems: "center" }}>
      <SpeakButton onClick={() => speak(targetText)} />
      <SpeakButton onClick={() => speak(targetText, 0.4)} slow />
    </div>
  );

  return (
    <ExerciseFrame {...frameProps} progress={{ done: round.done, total }} answered={stats.correct + stats.wrong}
      instruction={instruction(toNorwegian ? "translateToNorwegian" : "translateToTarget")}
      primary={checked ? { label: isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next } : { label: BUTTON_TEXT.check, onClick: submit, disabled: !selected }}>
      {round.repeating && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-muted)" }}>{ROUND_TEXT.repeatWrong}</div>}
      <PromptCard>
        {toNorwegian ? (
          <>
            <SpeakableWord text={current.prompt} speak={speak}><PromptText>{current.prompt}</PromptText></SpeakableWord>
            {sound}
          </>
        ) : <PromptText>{current.prompt}</PromptText>}
      </PromptCard>

      {!checked ? (
        <ChoiceGrid options={current.options} selected={selected} onSelect={setSelected} lang={answerLang} />
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%" }}>
            {current.options.map((opt, i) => {
              const mark = opt === current.correct ? "correct" : opt === selected ? "wrong" : null;
              return (
                <button key={i} lang={answerLang} className="ex-option" data-mark={mark || undefined} disabled
                  style={{ cursor: "default", color: "var(--text)", ...(mark && { background: `var(--fb-${mark}-bg)`, borderColor: `var(--fb-${mark}-border)`, fontWeight: 600 }) }}>
                  {mark && <span style={{ color: `var(--fb-${mark})`, marginRight: 6, display: "inline-flex", verticalAlign: "middle" }}><FeedbackIcon kind={mark} /></span>}
                  {opt}
                </button>
              );
            })}
          </div>
          <FeedbackBox kind={passed ? "correct" : "wrong"} effectKey={idx}>
            {!passed && <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={answerLang}>{current.correct}</AnswerLine>}
            {!toNorwegian && sound}
            {current.tip && <div style={{ fontSize: "var(--ex-small-size)" }}><strong>Huskeregel:</strong> {current.tip}</div>}
          </FeedbackBox>
        </>
      )}
    </ExerciseFrame>
  );
}
