import { useMemo, useRef, useState } from "react";
import { checkQuizAnswer, logGameSession, normalizeAnswer } from "../utils.jsx";
import { langCode } from "../content.js";
import { getActiveLang } from "../languages/index.js";
import { getCatForWord, listCategories } from "../wordbank/categories.js";
import BottomNav from "../components/BottomNav.jsx";
import { ExerciseFrame, Instruction, AnswerInput, FeedbackBox, ResultScreen, SpeakableWord, GhostButton, NotEnoughWords, instruction, BUTTON_TEXT, EXIT_TEXT, GAME_EXIT_TEXT } from "../components/frame/index.js";

export const MIN_WORDS = 5;
const TITLE = "Tøm hodet";
const ICON = "🧠";
const ARTICLE_RE = getActiveLang().articlePattern;
// Nothing is saved from a round, so leaving says so.
const EXIT = { title: EXIT_TEXT.title, body: GAME_EXIT_TEXT.body };

const foldSharpS = (s) => s.replace(/ß/g, "ss");
const lower = (s) => foldSharpS(s.trim().toLowerCase().normalize("NFC")).replace(/[‘’ʼ]/g, "'").replace(/\s+/g, " ");
const bare = (s) => s.replace(ARTICLE_RE, "").trim();
const variantsOf = (word) => [...word.fr.split("/"), ...(word.frAccepted || [])].map(v => bare(lower(v))).filter(Boolean);

// Same filter as pickGameWords; a word that is in the bank twice counts once.
export function categoryWords(words) {
  const byCat = new Map();
  const seen = new Set();
  for (const w of words || []) {
    if (!w || !w.fr || !w.no) continue;
    const cat = getCatForWord(w);
    const id = `${cat}|${bare(lower(w.fr))}`;
    if (seen.has(id)) continue;
    seen.add(id);
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push(w);
  }
  return byCat;
}

// What a typed answer is: a new hit, an already found word, a small typo
// («close», with the word to ask about) or a miss. Accents may be left out.
export function matchRecall(input, words, found = []) {
  const typed = bare(lower(input));
  if (!typed) return { kind: "empty" };
  const done = new Set(found);
  const open = words.filter(w => !done.has(w));
  const exact = (w) => variantsOf(w).includes(typed);
  const folded = (w) => variantsOf(w).some(v => normalizeAnswer(v) === normalizeAnswer(typed));
  const hit = open.find(exact) || open.find(folded);
  if (hit) return { kind: "hit", word: hit };
  if (found.some(folded)) return { kind: "already" };
  // Very short input is within two letters of almost anything.
  const close = typed.length >= 3 && open.find(w =>
    checkQuizAnswer(typed, { fr: variantsOf(w).filter(v => v.length >= 3).join(" / ") }, true) === "close");
  return close ? { kind: "close", word: close } : { kind: "miss" };
}

const listStyle = { listStyle: "none", margin: 0, padding: 0, width: "100%", display: "flex", flexDirection: "column", gap: 6 };
const itemStyle = { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: 10, padding: "2px 12px", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", background: "var(--surface-solid)", color: "var(--text)", fontSize: "var(--ex-body-size)" };

export default function TomHodetScreen({ words, onBack, speak, screen, showWords, onNav }) {
  const byCat = useMemo(() => categoryWords(words), [words]);
  const categories = useMemo(
    () => listCategories(words || [], []).filter(c => (byCat.get(c)?.length || 0) >= MIN_WORDS),
    [words, byCat]);
  const [round, setRound] = useState(null); // { cat, words }
  const [found, setFound] = useState([]);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState(null); // { kind, word?, n }
  const [done, setDone] = useState(false);
  const inputRef = useRef(null);
  const attempts = useRef(0);
  const logged = useRef(false);

  const bottomNav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const frame = { title: TITLE, icon: ICON, onBack, bottomNav };

  const finish = (hits) => {
    if (logged.current) return;
    logged.current = true;
    // Today's activity, as the games count it. No word points, no repetition.
    if (hits.length) logGameSession(hits.length);
    setDone(true);
  };

  const start = (cat) => {
    logged.current = false;
    setRound({ cat, words: byCat.get(cat) });
    setFound([]);
    setInput("");
    setFeedback(null);
    setDone(false);
  };

  const submit = () => {
    const res = matchRecall(input, round.words, found);
    if (res.kind === "empty") return;
    attempts.current += 1;
    setFeedback({ ...res, n: attempts.current });
    if (res.kind !== "close") setInput("");
    inputRef.current?.focus();
    if (res.kind === "hit") add(res.word);
  };

  const accept = (word) => {
    attempts.current += 1;
    setFeedback({ kind: "hit", n: attempts.current });
    setInput("");
    inputRef.current?.focus();
    add(word);
  };

  const add = (word) => {
    const next = [word, ...found];
    setFound(next);
    if (next.length === round.words.length) finish(next);
  };

  if (!categories.length) {
    const most = Math.max(0, ...[...byCat.values()].map(ws => ws.length));
    return (
      <ExerciseFrame {...frame} confirmExit={false}>
        <NotEnoughWords have={most} need={MIN_WORDS} onBack={onBack}
          message={`Du trenger minst ${MIN_WORDS} ord i samme kategori.`} />
      </ExerciseFrame>
    );
  }

  if (!round) {
    return (
      <ExerciseFrame {...frame} confirmExit={false} instruction={instruction("pickCategory")}>
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
          {categories.map(cat => (
            <button key={cat} data-category={cat} className="ex-option press" onClick={() => start(cat)}>
              {cat} ({byCat.get(cat).length} ord)
            </button>
          ))}
        </div>
      </ExerciseFrame>
    );
  }

  const total = round.words.length;

  if (done) {
    const forgotten = round.words.filter(w => !found.includes(w));
    return (
      <ExerciseFrame {...frame} confirmExit={false}>
        <ResultScreen icon={ICON} subtitle={round.cat}
          stats={[{ label: "Husket", value: `${found.length}/${total}`, tone: "success" }]}
          primary={{ label: BUTTON_TEXT.finish, onClick: onBack }}
          secondary={{ label: "Ny kategori", onClick: () => setRound(null) }}>
          {forgotten.length > 0 && (
            <>
              <div style={{ fontSize: "var(--ex-body-size)", fontWeight: 600, color: "var(--text)" }}>Disse glemte du:</div>
              <ul data-forgotten style={listStyle}>
                {forgotten.map(w => (
                  <li key={w.id ?? w.fr} style={itemStyle}>
                    <SpeakableWord text={w.fr} speak={speak} />
                    <span style={{ color: "var(--text-subtle)" }}>{w.no}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </ResultScreen>
      </ExerciseFrame>
    );
  }

  return (
    <ExerciseFrame {...frame} answered={found.length} exitText={EXIT}
      progress={{ done: found.length, total }}
      instruction={instruction("recallWords")}
      primary={{ label: BUTTON_TEXT.finish, onClick: () => finish(found) }}>
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{round.cat}: {found.length} av {total}</div>
      <AnswerInput inputRef={inputRef} value={input} onChange={setInput} onSubmit={submit} placeholder="Skriv et ord…" lang={langCode} />
      <GhostButton onClick={submit}>Legg til</GhostButton>
      {feedback?.kind === "hit" && <FeedbackBox kind="correct" effectKey={feedback.n} />}
      {feedback?.kind === "already" && <FeedbackBox kind="close" effectKey={feedback.n} title="Den har du allerede." />}
      {feedback?.kind === "close" && !found.includes(feedback.word) && (
        <FeedbackBox kind="close" effectKey={feedback.n}
          title={<>Mente du «<SpeakableWord text={feedback.word.fr} speak={speak} />»?</>}>
          <GhostButton onClick={() => accept(feedback.word)}>Ja, legg til</GhostButton>
        </FeedbackBox>
      )}
      {feedback?.kind === "miss" && <FeedbackBox kind="wrong" effectKey={feedback.n} title="Ikke i denne kategorien." />}
      {found.length > 0 && (
        <ul data-found style={listStyle}>
          {found.map(w => (
            <li key={w.id ?? w.fr} style={itemStyle}>
              <SpeakableWord text={w.fr} speak={speak} />
            </li>
          ))}
        </ul>
      )}
    </ExerciseFrame>
  );
}
