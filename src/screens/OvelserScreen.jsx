import BottomNav from "../components/BottomNav.jsx";
import GroupButton from "../components/GroupPicker.jsx";
import { SKILL_ROWS, exerciseImage } from "../exercises.jsx";
import { VOCAB_GOALS, GRAMMAR_TOPICS, brand, langCode } from "../content.js";
import { getDue } from "../utils.jsx";
import { recommend } from "../habit/recommend.js";
import { isFinished } from "../habit/dagensOkt.js";
import { loadLog, weakSounds } from "../pronunciation/log.js";
import { SOUNDS } from "../pronunciation/sounds.js";
import { loadPracticeProgress, practiceStats } from "../interview/progress.js";
import { QUESTIONS } from "../interview/questions.js";

const NEW_WORD_POINTS = 5; // below this a word is "ikke lært" (tier 0)

// Data-driven "Anbefalt for deg nå" input; reads existing stores only.
function recommendationInput({ okt, words, grammarWords, isFrench }) {
  const sounds = isFrench ? weakSounds(loadLog(), 2).map(s => ({ id: s.id, label: SOUNDS[s.id]?.label })) : [];
  const q = isFrench ? practiceStats(QUESTIONS, loadPracticeProgress()) : { total: 0, ready: 0 };
  return {
    oktAvailable: !!okt,
    oktFinished: isFinished(okt?.session),
    oktRunning: !!okt?.session && !isFinished(okt.session),
    dueCount: getDue(words).length,
    weakSounds: sounds,
    questionsNotReady: q.total - q.ready,
    newWordCount: words.filter(w => (w.points || 0) < NEW_WORD_POINTS).length,
    hasWords: words.length > 0,
    hasGrammar: grammarWords.length > 0,
  };
}

function ExerciseCard({ id, label, sub, big, onClick }) {
  const img = exerciseImage(id);
  return (
    <li className={big ? "ex-item ex-item--big" : "ex-item"}>
      <button className="ex-card press" onClick={onClick}>
        {img && <img src={img} alt="" loading="lazy" decoding="async" width={700} height={440} />}
        <span className="ex-card-text">
          <span className="ex-card-title">{label}</span>
          {sub && <span className="ex-card-sub">{sub}</span>}
        </span>
      </button>
    </li>
  );
}

function Row({ id, title, action, children }) {
  return (
    <section className="ex-section" aria-labelledby={`row-${id}`}>
      <div className="ex-row-head">
        <h2 id={`row-${id}`} className="home-section-title">{title}</h2>
        {action}
      </div>
      <ul className="ex-row" aria-label={title}>{children}</ul>
    </section>
  );
}

// Øv tab: horizontally scrollable rows of picture cards, grouped by skill,
// with a data-driven "Anbefalt for deg nå" row on top. One tap starts an exercise.
export default function OvelserScreen({ onStart, okt = null, words = [], grammarWords = [], gloseGroup, onGloseGroupChange, gramGroup, onGramGroupChange, ...navProps }) {
  const isFrench = langCode === "fr";
  const gloseGroups = VOCAB_GOALS.filter(g => words.some(w => (w.goal || "core") === g.id));
  const gloseCounts = { total: words.length, ...Object.fromEntries(gloseGroups.map(g => [g.id, words.filter(w => (w.goal || "core") === g.id).length])) };

  const gramGroups = GRAMMAR_TOPICS.filter(t => grammarWords.some(w => w.topicId === t.id));
  const gramCounts = { total: grammarWords.length, ...Object.fromEntries(gramGroups.map(t => [t.id, grammarWords.filter(w => w.topicId === t.id).length])) };

  const selectorFor = groupKey => {
    if (groupKey === "vocab" && gloseGroups.length) return <GroupButton groups={gloseGroups} selected={gloseGroup} onChange={onGloseGroupChange} wordCounts={gloseCounts} />;
    if (groupKey === "grammar" && gramGroups.length) return <GroupButton groups={gramGroups} selected={gramGroup} onChange={onGramGroupChange} wordCounts={gramCounts} />;
    return null;
  };

  const recs = recommend(recommendationInput({ okt, words, grammarWords, isFrench }))
    .filter(r => isFrench || r.id !== "intervju");
  const startRec = (id) => {
    if (id !== "okt") return onStart(id);
    if (okt.session && !isFinished(okt.session)) okt.resume(); else okt.start();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)" }}>
      <div style={{ padding: "calc(env(safe-area-inset-top, 0px) + 24px) var(--space-5) var(--space-2)", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--font-size-sm)", letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--text-subtle)", marginBottom: 4, fontWeight: 500 }}>{brand}</div>
        <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 500, fontSize: "var(--font-size-3xl)", letterSpacing: "-0.5px", color: "var(--text)" }}>Øv</h1>
      </div>

      <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", scrollbarWidth: "none", paddingBottom: "calc(96px + env(safe-area-inset-bottom, 0px))" }}>
        <Row id="anbefalt" title="Anbefalt for deg nå">
          {recs.map(r => <ExerciseCard key={r.id} id={r.id} label={r.label} sub={r.reason} big onClick={() => startRec(r.id)} />)}
        </Row>
        {SKILL_ROWS.map(row => {
          const items = row.items.filter(i => !i.langs || i.langs.includes(langCode));
          if (!items.length) return null;
          return (
            <Row key={row.id} id={row.id} title={row.title} action={selectorFor(row.groupKey)}>
              {items.map(i => <ExerciseCard key={i.id} id={i.id} label={i.label} sub={i.sub} onClick={() => onStart(i.id)} />)}
            </Row>
          );
        })}
      </div>

      <BottomNav {...navProps} />
    </div>
  );
}
