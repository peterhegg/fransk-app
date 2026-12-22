import { proxyFetch } from "../api.js";
import { isKeyRequired, keyRequiredError } from "../device-key/keyRequired.js";
import { useState, useRef, useEffect } from "react";
import { shuffle, logGameSession, logSentenceAnswer, loadUserProfile } from "../utils.jsx";
import { getActiveLang } from "../languages/index.js";
import BottomNav from "../components/BottomNav.jsx";
import { Chip } from "../components/GameUI.jsx";
import { langCode } from "../content.js";
import {
  ExerciseFrame, Instruction, PromptCard, EmptyState, FeedbackBox, AnswerLine, ResultScreen, SpeakableWord, GhostButton,
  instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT, GAME_TEXT,
} from "../components/frame/index.js";
import "../styles/skrive.css";
import AiFeedback from "../components/AiFeedback.jsx";
import { germanNouns, germanTileWord } from "./german-nouns.js";

const TILE_SIZE = { minWidth: 44, minHeight: 44, fontSize: "var(--ex-body-size)" };

function levelInstructions(level) {
  const l = level || "A1/A2";
  if (l === "A1") return "Maks 5 ord per setning. Kun presens, enkle pronomen.";
  if (l === "A1/A2") return "Maks 7 ord per setning. Presens, enkel negasjon.";
  if (l === "A2") return "Maks 8 ord. Presens og perfektum.";
  return "7-10 ord. Perfektum og enkle konjunksjoner.";
}

async function fetchBuildSentences(words, grammarWords, direction = "no-fr", signal) {
  const lang = getActiveLang();
  const allWords = [...words, ...grammarWords];
  if (!allWords.length) return null;
  const sample = shuffle([...allWords]).slice(0, 30);
  const wordList = sample.map(w => `${w.fr}=${w.no}`).join(", ");
  const profile = loadUserProfile();
  const lvl = profile.level || "A1/A2";
  const count = 7;
  const buildFrench = direction === "no-fr";

  const prompt = `${lang.promptName || lang.nameEn} sentence-building exercise for Norwegian ${lvl} learner${profile.dysleksi ? " (dyslexia)" : ""}.
WORDS: ${wordList}
Make ${count} sentences (${levelInstructions(lvl)}).
${buildFrench
  ? `The learner is shown the Norwegian sentence and builds the ${lang.nameEn.toUpperCase()} translation. For each sentence add 2-3 ${lang.nameEn.toUpperCase()} distractor words: wrong conjugations, wrong gender forms, or near-synonyms that don't fit.`
  : `The learner is shown the ${lang.nameEn} sentence and builds the NORWEGIAN translation. For each sentence add 2-3 NORWEGIAN distractor words: wrong inflections or near-synonyms that don't fit the sentence. Example: if sentence uses "spiser", add "spiste" or "drikker".`}
JSON only, no markdown:
[{"no":"Norwegian sentence","fr":"${lang.nameEn} sentence","distractors":["wrong1","wrong2","wrong3"]}]`;

  const attempt = async () => {
    const res = await proxyFetch({
        max_tokens: 1000,
        system: "Respond only with a valid JSON array. No markdown, no explanation.",
        messages: [{ role: "user", content: prompt }],
      });
    const data = await res.json();
    if (isKeyRequired(data)) throw keyRequiredError();
    const text = data.content?.find(b => b.type === "text")?.text || "";
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed) ? parsed.filter(s => s.no && s.fr) : null;
  };

  try { return await attempt(); } catch (err) { if (err.name === "AbortError" || err.userText) throw err; }
  try { return await attempt(); } catch (err) { if (err.name === "AbortError" || err.userText) throw err; return null; }
}

function tokenize(fr) {
  return (fr.match(/[^\s]+/g) || []).map(w => w.replace(/^[«""''`]+|[.!?,;:»""''`]+$/g, "")).filter(Boolean);
}

function normalize(s) {
  return s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.,!?;:«»"""''`]/g, "").replace(/\s+/g, " ").trim();
}

export default function ByggSetningenScreen({ words, grammarWords, onBack, speak, speaking, isOnline, screen, showWords, onNav }) {
  const [phase, setPhase] = useState("mode");
  const [errorText, setErrorText] = useState("");
  const [direction, setDirection] = useState("no-fr");
  const [sentences, setSentences] = useState([]);
  const [idx, setIdx] = useState(0);
  const [tiles, setTiles] = useState([]);
  const [placed, setPlaced] = useState([]);
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const dragRef = useRef(null);
  const abortRef = useRef(null);

  const lang = getActiveLang();
  const buildFrench = direction === "no-fr";
  // The frame hides the menu while its button row shows and keeps room otherwise.
  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;

  useEffect(() => () => abortRef.current?.abort(), []);

  async function load(dir) {
    setPhase("loading");
    setErrorText("");
    setSentences([]);
    setIdx(0);
    setScore(0);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await fetchBuildSentences(words, grammarWords || [], dir, controller.signal);
      if (!result || result.length < 2) { setPhase("error"); return; }
      setSentences(result);
      initRound(result, 0, dir);
      setPhase("play");
    } catch (err) {
      // proxyFetch's timeout also rejects with AbortError; only leaving aborts ours.
      if (!controller.signal.aborted) { setErrorText(err.userText || ""); setPhase("error"); }
    }
  }

  const chooseDirection = (dir) => {
    setDirection(dir);
    load(dir);
  };

  function initRound(sents, i, dir = direction) {
    const s = sents[i];
    if (!s) return;
    const target = dir === "no-fr" ? s.fr : s.no;
    const correctWords = tokenize(target);
    const distractors = (s.distractors || [])
      .map(d => d.replace(/^[«""''`]+|[.!?,;:»""''`]+$/g, "").trim())
      .filter(Boolean)
      .slice(0, 3);
    const capitalTarget = lang.capitalizeNouns && dir === "no-fr";
    const nouns = capitalTarget
      ? germanNouns([...words, ...(grammarWords || []), ...Object.values(lang.staticVocab).filter(Array.isArray).flat()])
      : null;
    const allTiles = [
      ...correctWords.map((w, j) => ({ id: `${i}-c${j}`, word: capitalTarget ? germanTileWord(w, j, nouns) : w.toLowerCase(), distractor: false })),
      ...distractors.map((w, j) => ({ id: `${i}-d${j}`, word: capitalTarget ? w : w.toLowerCase(), distractor: true })),
    ];
    setTiles(shuffle(allTiles));
    setPlaced([]);
    setChecked(false);
    setIsCorrect(false);
  }

  const current = sentences[idx] || null;
  const sourceText = current ? (buildFrench ? current.no : current.fr) : "";
  const targetText = current ? (buildFrench ? current.fr : current.no) : "";
  const placedTiles = placed.map(id => tiles.find(t => t.id === id)).filter(Boolean);
  const builtSentence = placedTiles.map(t => t.word).join(" ");

  const handlePlace = (tile) => {
    if (checked) return;
    setPlaced(p => [...p, tile.id]);
  };

  const handleRemoveByIndex = (placedIdx) => {
    if (checked) return;
    setPlaced(p => p.filter((_, i) => i !== placedIdx));
  };

  // Drag-to-reorder placed tiles (pointer-based, works on touch).
  const handleTilePointerDown = (e, placedIdx) => {
    if (checked) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    dragRef.current = { fromIdx: placedIdx, startX: e.clientX, startY: e.clientY, moved: false };
  };

  const handleTilePointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.startX) < 8 && Math.abs(e.clientY - d.startY) < 8) return;
    d.moved = true;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const tileEl = el?.closest?.("[data-placed-idx]");
    if (!tileEl) return;
    const overIdx = parseInt(tileEl.dataset.placedIdx, 10);
    if (isNaN(overIdx) || overIdx === d.fromIdx) return;
    // Read the old index now: React may run the updater after d has changed.
    const fromIdx = d.fromIdx;
    setPlaced(p => {
      const next = [...p];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(overIdx, 0, moved);
      return next;
    });
    d.fromIdx = overIdx;
  };

  const handleTilePointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (d && !d.moved) handleRemoveByIndex(d.fromIdx);
  };

  const handleCheck = () => {
    if (!placed.length) return;
    const correct = normalize(builtSentence) === normalize(targetText);
    setIsCorrect(correct);
    setChecked(true);
    if (correct) { setScore(s => s + 1); logSentenceAnswer(); }
    speak(current.fr, 0.8);
  };

  const handleNext = () => {
    const nextIdx = idx + 1;
    if (nextIdx >= sentences.length) {
      logGameSession(sentences.length);
      setPhase("done");
    } else {
      setIdx(nextIdx);
      initRound(sentences, nextIdx);
    }
  };

  const handleSkip = () => {
    setChecked(true);
    setIsCorrect(false);
    speak(current.fr, 0.8);
  };

  const restart = async () => { await load(direction); };

  const frameProps = { title: "Bygg setningen", icon: "🏗️", onBack, bottomNav: nav };

  // ── Mode selector ─────────────────────────────────────────────────────────
  if (phase === "mode") return (
    <ExerciseFrame {...frameProps} primary={null}>
      <Instruction>Hva vil du oversette fra?</Instruction>

        <button onClick={() => chooseDirection("no-fr")} className="press" style={{
          width: "100%", maxWidth: 340,
          background: "var(--surface)", border: "1px solid var(--cream)", borderRadius: 18,
          padding: "20px 22px", textAlign: "left", cursor: "pointer",
        }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--font-size-lg)", fontWeight: 500, color: "var(--cream)", marginBottom: 4 }}>🇳🇴 → {lang.flag} Fra norsk</div>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontFamily: "var(--font-body)", lineHeight: 1.6 }}>Se setningen på norsk, bygg den på {lang.label.toLowerCase()}.</div>
        </button>

        <button onClick={() => chooseDirection("fr-no")} className="press" style={{
          width: "100%", maxWidth: 340,
          background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18,
          padding: "20px 22px", textAlign: "left", cursor: "pointer",
        }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--font-size-lg)", fontWeight: 500, color: "var(--text)", marginBottom: 4 }}>{lang.flag} → 🇳🇴 Fra {lang.label.toLowerCase()}</div>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontFamily: "var(--font-body)", lineHeight: 1.6 }}>Se setningen på {lang.label.toLowerCase()}, bygg den på norsk.</div>
        </button>
    </ExerciseFrame>
  );

  // ── Loading ───────────────────────────────────────────────────────────────
  if (phase === "loading") return (
    <ExerciseFrame {...frameProps} primary={null}>
      <EmptyState icon={<Spinner />} message="Lager setninger…" />
    </ExerciseFrame>
  );

  // ── Error ─────────────────────────────────────────────────────────────────
  if (phase === "error") return (
    <ExerciseFrame {...frameProps} primary={{ label: BUTTON_TEXT.tryAgain, onClick: restart }}>
      <EmptyState icon="📡" message={errorText || "Fikk ikke laget setninger. Sjekk nettet."} />
      <GhostButton onClick={onBack}>{BUTTON_TEXT.back}</GhostButton>
    </ExerciseFrame>
  );

  // ── Done ──────────────────────────────────────────────────────────────────
  if (phase === "done") {
    const pct = Math.round((score / sentences.length) * 100);
    return (
      <ExerciseFrame {...frameProps} confirmExit={false} progress={{ done: sentences.length, total: sentences.length }}>
        <ResultScreen
          icon={pct >= 80 ? "🏗️" : pct >= 50 ? "🧩" : "🔧"}
          title={pct >= 80 ? "Mester-bygger!" : pct >= 50 ? "Bra bygget!" : "Fortsett å øv!"}
          stats={[
            { label: RESULT_TEXT.correct, value: score,             tone: "success" },
            { label: "Totalt",            value: sentences.length,  tone: "accent"  },
            { label: GAME_TEXT.percent,   value: `${pct}%`,         tone: "neutral" },
          ]}
          primary={{ label: BUTTON_TEXT.playAgain, onClick: restart }}
          secondary={{ label: "Bytt språk", onClick: () => setPhase("mode") }}
        />
        <GhostButton onClick={onBack} style={{ marginTop: "calc(10px - var(--ex-gap))" }}>{GAME_TEXT.home}</GhostButton>
      </ExerciseFrame>
    );
  }

  // ── Play ──────────────────────────────────────────────────────────────────
  const answered = idx + (checked ? 1 : 0);
  const primary = checked
    ? { label: idx + 1 >= sentences.length ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: handleNext }
    : { label: BUTTON_TEXT.check, onClick: handleCheck, disabled: placed.length === 0 };

  return (
    <ExerciseFrame {...frameProps} progress={{ done: answered, total: sentences.length }} answered={answered} primary={primary}
      right={<span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-muted)", fontWeight: 600 }}>{score}/{sentences.length}</span>}
      instruction={instruction("buildSentenceIn", buildFrench ? lang.label.toLowerCase() : "norsk")}>
      <div className="skrive-fill">
        <PromptCard>
          <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--font-size-2xl)", fontWeight: 500, color: "var(--text)", lineHeight: 1.4 }}>
            {buildFrench ? sourceText : <SpeakableWord text={sourceText} speak={speak} rate={0.8} />}
          </div>
        </PromptCard>

        {/* Build zone, anchored low together with the word tiles for thumb reach */}
        <div className="skrive-low">
          <div lang={buildFrench ? langCode : "no"} style={{
            width: "100%",
            minHeight: 56,
            background: checked
              ? isCorrect ? "var(--fb-correct-bg)" : "var(--fb-wrong-bg)"
              : "var(--surface)",
            border: `2px solid ${checked ? (isCorrect ? "var(--fb-correct-border)" : "var(--fb-wrong-border)") : "var(--border)"}`,
            borderRadius: "var(--radius-card)",
            padding: "10px 12px",
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
            transition: "border-color 0.2s, background 0.2s",
          }}>
            {placedTiles.length === 0 && !checked && (
              <span lang="no" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Trykk på ordene.</span>
            )}
            {placedTiles.map((tile, i) => (
              <span
                key={tile.id}
                data-placed-idx={i}
                onPointerDown={checked ? undefined : e => handleTilePointerDown(e, i)}
                onPointerMove={checked ? undefined : handleTilePointerMove}
                onPointerUp={checked ? undefined : handleTilePointerUp}
                style={{ display: "inline-flex", touchAction: "none" }}
              >
                <Chip
                  tone={checked ? (isCorrect ? "correct" : "wrong") : "active"}
                  style={{ ...TILE_SIZE, cursor: checked ? "default" : "grab" }}
                >
                  {tile.word}
                </Chip>
              </span>
            ))}
          </div>
          {!checked && placedTiles.length > 1 && (
            <div style={{ fontSize: "var(--ex-small-size)", lineHeight: 1.4, color: "var(--text-subtle)" }}>
              Dra for å flytte. Trykk for å fjerne.
            </div>
          )}

          {checked && (
            <FeedbackBox kind={isCorrect ? "correct" : "wrong"} effectKey={idx}>
              {!isCorrect ? (
                <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong>
                  {buildFrench ? <SpeakableWord text={targetText} speak={speak} rate={0.8} /> : <span lang="no">{targetText}</span>}
                </AnswerLine>
              ) : buildFrench ? <SpeakableWord text={targetText} speak={speak} rate={0.8} /> : null}
            </FeedbackBox>
          )}

          {checked && !isCorrect && (
            <AiFeedback
              isOnline={isOnline}
              resetKey={`bygg-${idx}`}
              style={{ minHeight: 44, fontSize: "var(--ex-small-size)" }}
              buildPrompt={() => buildFrench
                ? `Norsk elev bygde en ${lang.nameNo} setning feil.\nNorsk: "${current?.no}"\nKorrekt ${lang.nameNo}: "${current?.fr}"\nEleven bygde: "${builtSentence}"\n\nForklar på norsk (2 korte setninger) SPESIFIKT hva som er galt — feil ordstilling, bøying eller ordvalg for akkurat denne setningen. Gi én huskeregel knyttet til strukturen her.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`
                : `Norsk elev oversatte en ${lang.nameNo} setning til norsk feil.\n${lang.nameNo[0].toUpperCase() + lang.nameNo.slice(1)}: "${current?.fr}"\nKorrekt norsk: "${current?.no}"\nEleven bygde: "${builtSentence}"\n\nForklar på norsk (2 korte setninger) SPESIFIKT hva som er galt med oversettelsen — feil ordstilling, bøying eller ordvalg. Gi én huskeregel knyttet til denne setningen.\nSvar KUN som JSON: {"forklaring":"...","huskeregel":"..."}`}
            />
          )}

          {/* Word tiles */}
          <div data-tile-bank lang={buildFrench ? langCode : "no"} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, width: "100%" }}>
            {tiles.map(tile => (
              // Used words keep their slot so the others do not move.
              <Chip key={tile.id} tone="idle" onClick={() => handlePlace(tile)} style={{ ...TILE_SIZE, visibility: placed.includes(tile.id) ? "hidden" : "visible" }}>
                {tile.word}
              </Chip>
            ))}
          </div>

          {!checked && (
            <div style={{ display: "flex", gap: 10, width: "100%" }}>
              <GhostButton onClick={() => setPlaced([])}>Tøm</GhostButton>
              <GhostButton onClick={handleSkip}>Gi opp</GhostButton>
            </div>
          )}
        </div>
      </div>
    </ExerciseFrame>
  );
}

function Spinner() {
  return <div style={{ width: 34, height: 34, margin: "0 auto", border: "3px solid var(--border)", borderTopColor: "var(--cream)", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />;
}
