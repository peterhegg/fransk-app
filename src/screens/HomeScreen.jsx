import { speak as ttsSpeak } from "../tts.js";
import { BUILD_LABEL } from "../build-info.js";
import { useState, useRef, useEffect } from "react";
import { TutorAnimated } from "../components/Tutor/Tutor.jsx";
import { tutorVisible } from "../hooks/useTutorPrefs.js";
import { usePushSubscription, syncPushSubscription, sendTestPush } from "../hooks/usePushSubscription.js";
import OnboardingScreen from "./OnboardingScreen.jsx";
import { DAGENS_GLOSE_KEY, DEFAULT_DAILY_GOAL, MASTERY_LABELS, MASTERY_COLORS, MASTERY_POINTS } from "../constants.js";
import { GRAMMAR_TOPICS, VOCAB_GOALS, ORDMESTER_GOALS, dateLocale, greeting, brand, modeImages as MODE_IMAGES, goalImages, ACCENTS_OPTIONAL } from "../content.js";
import { canVibrate } from "../components/frame/effects.js";
import SortableList from "../components/SortableList.jsx";
import ExitConfirm from "../components/frame/ExitConfirm.jsx";
import { useBackHandler } from "../components/frame/backGuard.js";
import { getOrCreateWidgetUUID, renewWidgetUUID, todayStr, dateStr, getDue, loadGrammarProgress, getMasteredCount, loadAnswerCount, getWordTier, loadOrdmesterGoals, saveOrdmesterGoals, resetOrdmesterGoals, loadGoalOrder, saveGoalOrder, resetGoalOrder, loadActivityLog, activityAmount, loadTodaysWordAnswers, loadUserProfile, saveUserProfile, getWordCountByGoal, loadBestStreak, loadStreak, loadWorstWords, applyReadingMode } from "../utils.jsx";
import { motionAllowed, applyEffectsMode } from "../components/frame/effects.js";
import BottomNav from "../components/BottomNav.jsx";
import { IcoArrow, IcoUser, IcoSearch } from "../components/Icons.jsx";
import OrdmesterTeller from "../components/OrdmesterTeller.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import LanguagePicker from "../components/LanguagePicker.jsx";
import WordDetailModal from "../components/WordDetailModal.jsx";
import { exportBackup, parseBackup, restoreBackup, MAX_BACKUP_BYTES } from "../backup.js";
import DeviceKeySettings from "../device-key/DeviceKeySettings.jsx";
import { KEY_REQUIRED_TEXT, isKeyRequired } from "../device-key/keyRequired.js";
import { openWidgetPairing, checkWidgetPairing, disconnectWidgets } from "../widget-link.js";
import { saveResume, loadResume } from "../session-resume.js";
import { pageLangId } from "../storage-namespace.js";
import { photo } from "../photos.js";
import { formatAidStats } from "../memory-aid/index.js";
import DagensOktCard from "../components/habit/DagensOktCard.jsx";
import TourCountdown from "../components/habit/TourCountdown.jsx";
import SpeakableWord from "../components/frame/SpeakableWord.jsx";
import "../styles/hjem.css";
import NoticeBar from "../components/NoticeBar.jsx";

// MODE_IMAGES now comes from the active language (imported above).
// Goals without an entry (or whose image fails to load) fall back to a CSS gradient.
// geo/history/politics reuse the geo2/history2/politics2 photos: the originals are gone upstream.
const PHOTO_FALLBACK = "linear-gradient(135deg, var(--accent-light), var(--accent))";

const GOAL_IMAGES = {
  "core":        photo("1502602898657-3e91760cbb34"),
  "everyday":    photo("1414235077428-338989a2e8c0"),
  "tdf":         photo("1571068316344-75bc76f77890"),
  "senses":      photo("1541101767792-f9b2b1c4f127"),
  "food":        photo("1504674900247-0877df9cc836"),
  "body":        photo("1506126613408-eca07ce68773"),
  // "family": original photo removed upstream (404) - gradient fallback
  "travel":      photo("1488646953014-85cb44e25828"),
  "core2":       photo("1481627834876-b7833e8f5570"),
  "geo":         photo("1549144511-f099e773c147"),
  "everyday2":   photo("1488459716781-31db52582fe9"),
  // "identity": original photo removed upstream (404) - gradient fallback
  "popculture":  photo("1540039155733-5bb30b53aa14"),
  "history":     photo("1461360370896-922624d12aa1"),
  "arts":        photo("1499856871958-5b9627545d1a"),
  "politics":    photo("1504711434969-e33886168f5c"),
  "tdf2":        photo("1517649763962-0c623066013b"),
  "gastro":      photo("1510812431401-41d2bd2722f3"),
  "prose1":      photo("1455390582262-044cdead277a"),
  "work":        photo("1497366216548-37526070297c"),
  "abstract":    photo("1507842217343-583bb7270b66"),
  "geo2":        photo("1549144511-f099e773c147"),
  "body2":       photo("1559757148-5c350d0d3c56"),
  "popculture2": photo("1478720568477-152d9b164e26"),
  "everyday3":   photo("1450101499163-c8848c66ca85"),
  "prose2":      photo("1512149177596-f817c7ef5d4c"),
  "history2":    photo("1461360370896-922624d12aa1"),
  "politics2":   photo("1504711434969-e33886168f5c"),
  "aesthetics":  photo("1487958449943-2429e8be8625"),
  "paris1920":   photo("1520520731457-9283dd14aa66"),
  "nature":      photo("1441974231531-c6227db76b6e"),
  "core3":       photo("1481627834876-b7833e8f5570"),
  "medicine":    photo("1576091160550-2173dba999ef"),
  "philosophy":  photo("1544717305-2782549b5136"),
  "gastro2":     photo("1510812431401-41d2bd2722f3"),
  "prose3":      photo("1455390582262-044cdead277a"),
  "tdf3":        photo("1534787238916-9ba6764efd4f"),
  "houellebecq": photo("1543508282-6319a3e2621f"),
  "paris_adv":   photo("1503917988258-f87a78e3c995"),
  "free":        photo("1504711434969-e33886168f5c"),
};

function frenchGreeting() {
  return greeting(new Date().getHours());
}

function speakFr(text) {
  ttsSpeak(text, { rate: 0.9 });
}



function getOrderedGoals(customOrder) {
  if (!customOrder) return VOCAB_GOALS;
  const ordered = customOrder.map(id => VOCAB_GOALS.find(g => g.id === id)).filter(Boolean);
  const missing = VOCAB_GOALS.filter(g => !customOrder.includes(g.id));
  return [...ordered, ...missing];
}

function Switch({ on, style, ...props }) {
  return (
    <button type="button" className="switch-hit" role="switch" aria-checked={on} {...props}
      style={{ width: 44, height: 26, borderRadius: 13, background: on ? "var(--cream)" : "transparent", boxShadow: on ? "none" : "inset 0 0 0 2px var(--text-muted)", border: "none", padding: 0, cursor: "pointer", position: "relative", flexShrink: 0, ...style }}>
      <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: "50%", background: on ? "var(--on-accent)" : "var(--text-muted)", transition: "left 0.2s" }} />
    </button>
  );
}

// Selected state is shown by border, weight and a check mark (hjem.css), not by colour alone.
function Choice({ on, style, ...props }) {
  return (
    <button type="button" className="home-choice" aria-pressed={on} {...props}
      style={{ background: on ? "var(--accent-bg)" : "var(--bg)", border: `2px solid ${on ? "var(--cream)" : "var(--border)"}`, borderRadius: 12, padding: "10px 8px", minHeight: 44, minWidth: 44, cursor: "pointer", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", fontWeight: on ? 700 : 500, color: "var(--text)", ...style }} />
  );
}

// The tier colour sits in a dot; the text itself stays readable in light and dark.
function TierDot({ tier }) {
  return <span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: MASTERY_COLORS[tier] || "var(--text-subtle)", marginRight: 5 }} />;
}

function SheetModal({ onClose, children, style = {}, dirty = false }) {
  const [confirming, setConfirming] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [animated, setAnimated] = useState(false);
  const dragStartY = useRef(null);
  const sheetRef = useRef(null);
  const insideScrolled = useRef(false);

  useEffect(() => {
    document.body.style.overscrollBehavior = "none";
    const timer = setTimeout(() => setAnimated(true), 260);
    return () => {
      document.body.style.overscrollBehavior = "";
      clearTimeout(timer);
    };
  }, []);

  const requestClose = () => { if (dirty) setConfirming(true); else onClose(); };
  useBackHandler(() => { if (confirming) setConfirming(false); else requestClose(); return true; });

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || confirming) return;
      if (dirty) setConfirming(true); else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, dirty, confirming]);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const onMove = (e) => {
      if (dragStartY.current === null) return;
      const dy = e.touches[0].clientY - dragStartY.current;
      if (dy > 0 && !insideScrolled.current) { setDragY(dy); e.preventDefault(); }
    };
    el.addEventListener("touchmove", onMove, { passive: false });
    return () => el.removeEventListener("touchmove", onMove);
  }, []);

  const handleTouchStart = (e) => {
    dragStartY.current = e.touches[0].clientY;
    setDragY(0);
    let node = e.target;
    insideScrolled.current = false;
    while (node && node !== sheetRef.current) {
      if (node.scrollTop > 0) { insideScrolled.current = true; break; }
      node = node.parentElement;
    }
  };

  const handleTouchEnd = () => {
    if (dragY > 80) requestClose();
    if (dragY <= 80 || dirty) setDragY(0);
    dragStartY.current = null;
  };

  return (
    <div className="home-sheet" style={{ position: "fixed", inset: 0, zIndex: 500, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(26,26,46,0.4)", backdropFilter: "blur(4px)" }} onClick={requestClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{
          position: "relative",
          background: "var(--surface-solid)",
          borderRadius: "24px 24px 0 0",
          boxShadow: "0 -4px 32px rgba(0,0,0,0.4)",
          animation: animated ? "none" : "slideUp 0.25s ease both",
          transform: animated ? `translateY(${dragY}px)` : undefined,
          transition: animated && dragY === 0 ? "transform 0.3s ease" : "none",
          touchAction: "pan-y",
          display: "flex",
          flexDirection: "column",
          maxHeight: "85dvh",
          ...style,
        }}>
        <div style={{ width: 36, height: 4, background: "var(--border)", borderRadius: 99, margin: "16px auto 0", flexShrink: 0 }} />
        {children}
      </div>
      {confirming && (
        <ExitConfirm title="Forkaste endringer?" body="Endringene er ikke lagret." stayLabel="Behold" leaveLabel="Forkast"
          onStay={() => setConfirming(false)} onLeave={onClose} />
      )}
    </div>
  );
}

function VocabGoalOrderModal({ onClose, onSave, words }) {
  const initialOrder = getOrderedGoals(loadGoalOrder()).map(g => g.id);
  const [order, setOrder] = useState(initialOrder);
  const wordCountByGoal = getWordCountByGoal(words);

  const goalsMap = Object.fromEntries(VOCAB_GOALS.map(g => [g.id, g]));

  return (
    <SheetModal onClose={onClose} dirty={order.join() !== initialOrder.join()}>
      <div style={{ padding: "16px 24px 8px", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, color: "var(--text)" }}>Rekkefølge på læringsmål</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 4 }}>Dra i ≡ for å flytte en bolk dit du vil.</div>
      </div>
      <SortableList
        items={order}
        onReorder={setOrder}
        getLabel={id => goalsMap[id].label}
        style={{ flex: 1, padding: "8px 16px", scrollbarWidth: "none" }}
        renderItem={(id, i) => {
          const g = goalsMap[id];
          const learned = wordCountByGoal[id] || 0;
          const done = learned >= g.target;
          return (
            <>
              <div style={{ width: 28, textAlign: "center", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0, lineHeight: 1.4, overflowWrap: "anywhere" }}>
                <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)" }}>{g.label}</div>
                <div style={{ fontSize: "var(--ex-small-size)", color: done ? "var(--color-success)" : "var(--text-subtle)", marginTop: 1 }}>
                  {learned > 0 ? `${learned} / ${g.target} ord` : `${g.target} ord`}
                  {done ? " ✓" : ""}
                </div>
              </div>
            </>
          );
        }}
      />
      <div style={{ padding: "12px 16px 40px", display: "flex", gap: 10, flexShrink: 0, borderTop: "1px solid var(--border)" }}>
        <button onClick={() => { resetGoalOrder(); onSave(null); }}
          style={{ flex: 1, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", padding: "12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>
          Tilbakestill
        </button>
        <button onClick={() => { saveGoalOrder(order); onSave(order); }}
          style={{ flex: 2, background: "var(--cream)", border: "none", borderRadius: 12, color: "var(--bg)", fontSize: "var(--ex-body-size)", fontWeight: 600, padding: "12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>
          Lagre rekkefølge
        </button>
      </div>
    </SheetModal>
  );
}

export function OrdmesterEditModal({ onClose, onSave }) {
  const defaultGoals = loadOrdmesterGoals() || ORDMESTER_GOALS;
  const [goals, setGoals] = useState(defaultGoals.map(g => ({ ...g })));
  const [removed, setRemoved] = useState([]);
  const snapshot = (list) => JSON.stringify(list.map(g => [String(g.target), g.reward]));
  const [initialSnapshot] = useState(() => snapshot(goals));

  const update = (i, field, val) => {
    setGoals(prev => prev.map((g, idx) => idx === i ? { ...g, [field]: field === "target" ? val : val } : g));
  };

  const addGoal = () => {
    const maxTarget = goals.reduce((m, g) => Math.max(m, g.target), 0);
    setGoals(prev => [...prev, { target: maxTarget + 50, reward: "" }]);
  };

  const removeGoal = (i) => {
    setRemoved(prev => [...prev, { goal: goals[i], index: i }]);
    setGoals(prev => prev.filter((_, idx) => idx !== i));
  };

  const undoRemove = () => {
    const last = removed[removed.length - 1];
    if (!last) return;
    setRemoved(prev => prev.slice(0, -1));
    setGoals(prev => [...prev.slice(0, last.index), last.goal, ...prev.slice(last.index)]);
  };

  const handleSave = () => {
    const cleaned = goals
      .map(g => ({ target: parseInt(g.target, 10) || 0, reward: String(g.reward).trim() }))
      .filter(g => g.target > 0)
      .sort((a, b) => a.target - b.target);
    if (cleaned.length === 0) return;
    saveOrdmesterGoals(cleaned);
    onSave();
  };

  return (
    <SheetModal onClose={onClose} dirty={snapshot(goals) !== initialSnapshot}>
      <div style={{ padding: "16px 24px 8px", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, color: "var(--text)" }}>Tilpass Ordmestertelleren</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 4 }}>Sett dine egne mål og belønninger.</div>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "8px 16px", scrollbarWidth: "none" }}>
        {goals.map((g, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
            <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 4 }}>
              <input
                type="number" min="1" inputMode="numeric" value={g.target}
                onFocus={e => e.target.select()}
                onChange={e => update(i, "target", e.target.value)}
                style={{ width: 76, minHeight: 44, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10, padding: "7px 8px", fontSize: "var(--ex-body-size)", color: "var(--text)", fontFamily: "var(--font-body)", textAlign: "center", outline: "none" }}
              />
              <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", whiteSpace: "nowrap" }}>ord</span>
            </div>
            <input
              type="text" placeholder="Belønning…" value={g.reward}
              onChange={e => update(i, "reward", e.target.value)}
              style={{ flex: 1, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10, padding: "7px 10px", fontSize: "var(--ex-body-size)", color: "var(--text)", fontFamily: "var(--font-body)", outline: "none", minWidth: 0, minHeight: 44 }}
            />
            {goals.length > 1 && (
              <button onClick={() => removeGoal(i)} aria-label={`Slett målet ${g.target} ord`}
                style={{ background: "var(--fb-wrong-bg)", border: "none", borderRadius: 8, width: 44, height: 44, cursor: "pointer", fontSize: "var(--ex-body-size)", color: "var(--fb-wrong)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>×</button>
            )}
          </div>
        ))}
        <button onClick={addGoal}
          style={{ width: "100%", background: "none", border: "1px dashed var(--text-muted)", borderRadius: 12, color: "var(--cream-deep)", fontSize: "var(--ex-body-size)", minHeight: 44, padding: "10px", cursor: "pointer", fontFamily: "var(--font-body)", marginTop: 8 }}>
          + Legg til mål
        </button>
      </div>
      {removed.length > 0 && (
        <div role="status" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 16px 0", flexShrink: 0, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>
          Mål slettet
          <button onClick={undoRemove}
            style={{ minHeight: 44, padding: "0 20px", background: "var(--track)", border: "none", borderRadius: 10, color: "var(--cream)", fontSize: "var(--ex-body-size)", fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)" }}>
            Angre
          </button>
        </div>
      )}
      <div style={{ padding: "12px 16px 40px", display: "flex", gap: 10, flexShrink: 0, borderTop: "1px solid var(--border)" }}>
        <button onClick={() => { resetOrdmesterGoals(); onSave(); }}
          style={{ flex: 1, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", padding: "12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>
          Tilbakestill
        </button>
        <button onClick={handleSave}
          style={{ flex: 2, background: "var(--cream)", border: "none", borderRadius: 12, color: "var(--bg)", fontSize: "var(--ex-body-size)", fontWeight: 600, padding: "12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>
          Lagre mål
        </button>
      </div>
    </SheetModal>
  );
}

function ActivityModal({ streak, onClose }) {
  const log = loadActivityLog();
  const today = todayStr();
  const chartRef = useRef(null);
  useEffect(() => {
    if (chartRef.current) chartRef.current.scrollLeft = chartRef.current.scrollWidth;
  }, []);
  const days = Array.from({ length: 20 }, (_, i) => {
    const date = dateStr(-(19 - i));
    return log.find(e => e.date === date) || { date, answers: 0, vocab: 0, grammar: 0, voice: 0 };
  });
  const maxAnswers = Math.max(...days.map(activityAmount), 1);
  const last7 = days.slice(-7);
  const weekAnswers = last7.reduce((s, d) => s + d.answers, 0);
  const weekVocab = last7.reduce((s, d) => s + d.vocab, 0);
  const weekGrammar = last7.reduce((s, d) => s + d.grammar, 0);
  const weekVoice = last7.reduce((s, d) => s + d.voice, 0);
  const weekRettelse = last7.reduce((s, d) => s + (d.rettelse || 0), 0);
  const weekGames = last7.reduce((s, d) => s + (d.games || 0), 0);

  return (
    <SheetModal onClose={onClose}>
      <div style={{ padding: "16px 24px 8px", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, color: "var(--text)" }}>Aktivitetshistorikk</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>Tall: siste 7 dager. Graf: siste 20 dager.</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, padding: "0 16px 16px", flexShrink: 0 }}>
        {[
          { label: "Svar", val: weekAnswers, color: "var(--cream)" },
          { label: "Glose", val: weekVocab, color: "var(--cat-1)" },
          { label: "Gram.", val: weekGrammar, color: "var(--cat-2)" },
          { label: "Snakk", val: weekVoice, color: "var(--cat-4)" },
          { label: "Rettelse", val: weekRettelse, color: "var(--fb-wrong)" },
          { label: "Spill", val: weekGames, color: "var(--cat-3)" },
        ].map(s => (
          <div key={s.label} style={{ background: "var(--bg)", borderRadius: 12, padding: "10px 8px", textAlign: "center", borderBottom: `4px solid ${s.color}` }}>
            <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, color: "var(--text)" }}>{s.val}</div>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "0 16px 8px", scrollbarWidth: "none" }}>
        <div ref={chartRef} style={{ display: "flex", gap: 3, overflowX: "auto", scrollbarWidth: "none", padding: "0 6px 4px", alignItems: "flex-end" }}>
          {days.map(day => {
            const isToday = day.date === today;
            const amount = activityAmount(day);
            const barH = amount === 0 ? 4 : Math.max(8, (amount / maxAnswers) * 100);
            const d = new Date(day.date + "T12:00:00");
            const dayN = d.getDate();
            const monthAbbr = d.toLocaleDateString("nb", { month: "short" });
            const total = day.vocab + day.grammar + day.voice + (day.rettelse || 0) + (day.games || 0);
            const vH = total > 0 && amount > 0 ? Math.round((day.vocab / total) * barH) : 0;
            const gH = total > 0 && amount > 0 ? Math.round((day.grammar / total) * barH) : 0;
            const sH = total > 0 && amount > 0 ? Math.round((day.voice / total) * barH) : 0;
            const rH = total > 0 && amount > 0 ? Math.round(((day.rettelse || 0) / total) * barH) : 0;
            const gmH = total > 0 && amount > 0 ? Math.round(((day.games || 0) / total) * barH) : 0;
            const restH = barH - vH - gH - sH - rH - gmH;
            return (
              <div key={day.date} style={{ flexShrink: 0, width: 48, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                <div style={{ fontSize: "var(--ex-small-size)", color: isToday ? "var(--cream)" : "var(--text-subtle)", fontWeight: isToday ? 700 : 400 }}>
                  {amount > 0 ? amount : ""}
                </div>
                <div style={{ width: 18, height: barH, borderRadius: "4px 4px 0 0", overflow: "hidden", display: "flex", flexDirection: "column-reverse" }}>
                  {vH > 0 && <div style={{ width: "100%", height: vH, background: "var(--cat-1)", flexShrink: 0 }} />}
                  {gH > 0 && <div style={{ width: "100%", height: gH, background: "var(--cat-2)", flexShrink: 0 }} />}
                  {sH > 0 && <div style={{ width: "100%", height: sH, background: "var(--cat-4)", flexShrink: 0 }} />}
                  {rH > 0 && <div style={{ width: "100%", height: rH, background: "var(--fb-wrong)", flexShrink: 0 }} />}
                  {gmH > 0 && <div style={{ width: "100%", height: gmH, background: "var(--cat-3)", flexShrink: 0 }} />}
                  {restH > 0 && <div style={{ width: "100%", height: restH, background: isToday ? "var(--cream)" : amount > 0 ? "var(--cream-deep)" : "var(--track)", flexShrink: 0 }} />}
                  {amount === 0 && <div style={{ width: "100%", height: 4, background: "var(--track)", flexShrink: 0 }} />}
                </div>
                {isToday ? (
                  <div style={{ fontSize: "var(--ex-small-size)", color: "var(--cream)", fontWeight: 700, textAlign: "center", lineHeight: 1.4, whiteSpace: "nowrap" }}>i dag</div>
                ) : (
                  <div style={{ textAlign: "center", lineHeight: 1.4, whiteSpace: "nowrap" }}>
                    <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{dayN}.</div>
                    <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>{monthAbbr}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12, fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", justifyContent: "center" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--cat-1)", display: "inline-block" }} />Gloser</span>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--cat-2)", display: "inline-block" }} />Grammatikk</span>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--cat-4)", display: "inline-block" }} />Snakk</span>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--fb-wrong)", display: "inline-block" }} />Rettelse</span>
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--cat-3)", display: "inline-block" }} />Spill</span>
        </div>

        <div style={{ marginTop: 16, background: "var(--bg)", borderRadius: 14, padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)" }}>🔥 Streak</div>
          <div style={{ fontSize: 18, fontWeight: 600, color: "var(--cream)" }}>{streak} {streak === 1 ? "dag" : "dager"}</div>
        </div>

        <BackupSection />
      </div>

      <div style={{ padding: "12px 16px 24px", flexShrink: 0, borderTop: "1px solid var(--border)" }}>
        <button onClick={onClose} style={{ width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", padding: "12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>Lukk</button>
      </div>
    </SheetModal>
  );
}

function TodaysAnswersModal({ onClose, todayAnswers, dailyGoal, todaySentences, sentenceGoal }) {
  const entries = loadTodaysWordAnswers();

  const wordMap = {};
  entries.forEach(e => {
    if (!wordMap[e.fr]) wordMap[e.fr] = { fr: e.fr, no: e.no, phonetic: e.phonetic, firstPts: e.pointsBefore, lastPts: e.pointsAfter, count: 0 };
    wordMap[e.fr].lastPts = e.pointsAfter;
    wordMap[e.fr].count++;
  });
  const words = Object.values(wordMap).sort((a, b) => (b.lastPts - b.firstPts) - (a.lastPts - a.firstPts));

  const totalPos = words.filter(w => w.lastPts > w.firstPts).length;
  const totalNeg = words.filter(w => w.lastPts < w.firstPts).length;

  return (
    <SheetModal onClose={onClose}>
      <div style={{ padding: "16px 24px 8px", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, color: "var(--text)" }}>Svar i dag</div>
        {words.length > 0 ? (
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>
            {words.length} ord testet — <span style={{ color: "var(--fb-correct)" }}>↑ {totalPos}</span> · <span style={{ color: "var(--fb-wrong)" }}>↓ {totalNeg}</span>
          </div>
        ) : (
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>Ingen svar registrert ennå i dag</div>
        )}
      </div>

      <div style={{ padding: "0 24px 12px", flexShrink: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 4 }}>
            <span>Ord svart</span>
            <span style={{ color: todayAnswers >= dailyGoal ? "var(--cream)" : "var(--text)" }}>{todayAnswers}/{dailyGoal}{todayAnswers >= dailyGoal ? " ✓" : ""}</span>
          </div>
          <div style={{ height: 4, background: "var(--border)", borderRadius: 2, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${Math.min(100, (todayAnswers / dailyGoal) * 100)}%`, background: todayAnswers >= dailyGoal ? "var(--cream)" : "var(--sage)", borderRadius: 2 }} />
          </div>
        </div>
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 4 }}>
            <span>✍️ Setninger</span>
            <span style={{ color: todaySentences >= sentenceGoal ? "var(--cat-1)" : "var(--text)" }}>{todaySentences}/{sentenceGoal}{todaySentences >= sentenceGoal ? " ✓" : ""}</span>
          </div>
          <div style={{ height: 4, background: "var(--border)", borderRadius: 2, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${Math.min(100, (todaySentences / sentenceGoal) * 100)}%`, background: "var(--cat-1)", opacity: todaySentences >= sentenceGoal ? 1 : 0.7, borderRadius: 2 }} />
          </div>
        </div>
        {todayAnswers < dailyGoal && (() => {
          const now = new Date();
          const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
          const ms = midnight - now;
          const h = Math.floor(ms / 3600000);
          const m = Math.floor((ms % 3600000) / 60000);
          const urgent = h < 2;
          const warn = h < 6;
          const color = urgent ? "var(--fb-wrong)" : warn ? "var(--cat-1)" : "var(--text-subtle)";
          const label = h > 0 ? `${h}t ${m}m igjen` : `${m}m igjen`;
          return <div style={{ fontSize: "var(--ex-small-size)", color, fontWeight: urgent ? 700 : 400 }}>⏱ {label} av dagen</div>;
        })()}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "4px 16px 8px", scrollbarWidth: "none" }}>
        {words.map((w, i) => {
          const net = w.lastPts - w.firstPts;
          const netColor = net > 0 ? "var(--fb-correct)" : net < 0 ? "var(--fb-wrong)" : "var(--text-subtle)";
          const tier = getWordTier(w.lastPts);
          return (
            <div key={w.fr} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: i < words.length - 1 ? "1px solid var(--border)" : "none" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <SpeakableWord text={w.fr} style={{ maxWidth: "100%", padding: 0, textAlign: "left", overflowWrap: "anywhere", fontSize: "var(--font-size-lg)", fontStyle: "italic", fontFamily: "var(--font-display)", color: "var(--text)", lineHeight: 1.4 }} />
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", overflowWrap: "anywhere" }}>{w.no}</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: "var(--ex-body-size)", fontWeight: 600, color: netColor }}>
                  {net > 0 ? `+${net}` : net < 0 ? `${net}` : "="}
                </div>
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 500 }}>
                  <TierDot tier={tier} />{w.lastPts} pts · {w.count} svar
                </div>
              </div>
            </div>
          );
        })}
        {words.length === 0 && (
          <div style={{ padding: "40px 0", textAlign: "center", color: "var(--text-subtle)", fontSize: "var(--ex-body-size)" }}>
            Start en øvelse for å se dagens fremgang her.
          </div>
        )}
      </div>

      <div style={{ padding: "12px 16px 40px", flexShrink: 0, borderTop: words.length > 0 ? "1px solid var(--border)" : "none" }}>
        <button onClick={onClose} style={{ width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text-subtle)", fontSize: "var(--ex-body-size)", padding: "12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>Lukk</button>
      </div>
    </SheetModal>
  );
}

const LEVELS = ["A1", "A1/A2", "A2", "A2/B1", "B1", "B1/B2", "B2", "C1", "C2"];

function BackupSection() {
  const [msg, setMsg] = useState("");
  const fileRef = useRef(null);
  const btnStyle = { flex: 1, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px", minHeight: 44, color: "var(--text)", fontSize: "var(--ex-body-size)", cursor: "pointer", fontFamily: "var(--font-body)" };

  const handleExport = () => {
    try { exportBackup(); setMsg("✓ Sikkerhetskopi lagret i nedlastinger"); }
    catch { setMsg("Kunne ikke lage sikkerhetskopi"); }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) { setMsg("Filen er for stor til å være en sikkerhetskopi"); return; }
    try {
      const data = parseBackup(await file.text());
      if (!window.confirm(`Gjenopprette ${Object.keys(data).length} lagrede verdier? Dette overskriver nåværende ord og fremgang.`)) return;
      restoreBackup(data);
      window.location.reload();
    } catch (err) {
      const code = err?.message;
      setMsg(code === "restore-failed" ? "Kunne ikke gjenopprette (lagringen er full?). Ingenting er endret."
        : code === "restore-partial" ? "Gjenopprettingen feilet midtveis og kunne ikke rulles helt tilbake. Noe kan være endret. Lagre en kopi nå, og last siden på nytt."
        : code === "too-large" ? "Filen er for stor til å være en sikkerhetskopi"
        : code === "unsupported-version" ? "Sikkerhetskopien er fra en nyere versjon av appen"
        : "Filen er ikke en gyldig sikkerhetskopi");
    }
  };

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>Sikkerhetskopi</div>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={handleExport} style={btnStyle}>⬇ Lagre kopi</button>
        <button onClick={() => fileRef.current?.click()} style={btnStyle}>⬆ Gjenopprett</button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleFile} style={{ display: "none" }} />
      {msg && <div role="status" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 6 }}>{msg}</div>}
    </div>
  );
}

// Links the Android home screen widget to this app: the app opens a pairing window on
// the Worker, and the next widget that asks for data (its ↻) becomes this app's widget.
// The widget has no link of its own to the app: a link from the home screen opens a
// private browser tab, which cannot reach this app. This is the one way to link it.
const PAIR_TEXT = {
  starting: "Et øyeblikk …",
  waiting: "Gå til hjemskjermen og trykk på pilen ↻ på widgeten. Kom så tilbake hit.",
  paired: "✓ Widgeten er koblet til appen",
  late: "Ikke koblet ennå. Trykk «Koble widget» og prøv igjen.",
  error: "Fikk ikke kontakt. Prøv igjen.",
  noKey: KEY_REQUIRED_TEXT,
  forgetting: "Et øyeblikk …",
  forgotten: "✓ Alle widgeter er koblet fra. Trykk «Koble widget» for å koble til din egen igjen.",
};
const FORGET_CONFIRM = "Koble fra alle widgeter?\n\nWidgeten på hjemskjermen slutter å vise tallene dine. Du kan koble den til igjen etterpå.";
const PAIR_CHECK_MS = 4000;
const PAIR_MAX_CHECKS = 90;

export function WidgetPairSection() {
  const [state, setState] = useState("idle");
  const checks = useRef(0);

  useEffect(() => {
    if (state !== "waiting") return undefined;
    let live = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await checkWidgetPairing(getOrCreateWidgetUUID());
        if (!live) return;
        if (res.paired) setState("paired");
        else if (++checks.current >= PAIR_MAX_CHECKS) setState("late");
      } catch (err) {
        // Offline for a moment: the next round asks again. Without a good key it never helps.
        if (live && isKeyRequired(err)) setState("noKey");
      }
    };
    const timer = setInterval(check, PAIR_CHECK_MS);
    // Back from the home screen: ask at once.
    document.addEventListener("visibilitychange", check);
    return () => { live = false; clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [state]);

  const start = async () => {
    setState("starting");
    try {
      await openWidgetPairing(getOrCreateWidgetUUID());
      checks.current = 0;
      setState("waiting");
    } catch (err) { setState(isKeyRequired(err) ? "noKey" : "error"); }
  };
  // Lets every widget go: the app takes a new secret id, so a widget that someone else
  // has linked to this app reads nothing again. Reminders follow the new id.
  const forget = async () => {
    if (!window.confirm(FORGET_CONFIRM)) return;
    setState("forgetting");
    try {
      await disconnectWidgets(getOrCreateWidgetUUID(), renewWidgetUUID);
      syncPushSubscription();
      setState("forgotten");
    } catch (err) { setState(isKeyRequired(err) ? "noKey" : "error"); }
  };
  const busy = state === "starting" || state === "waiting" || state === "forgetting";
  const forgetBusy = state === "starting" || state === "forgetting";

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>Hjemskjerm-widget</div>
      <button onClick={start} disabled={busy} style={{ width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px", minHeight: 44, color: "var(--text)", fontSize: "var(--ex-body-size)", cursor: busy ? "default" : "pointer", fontFamily: "var(--font-body)", opacity: busy ? 0.6 : 1 }}>
        Koble widget
      </button>
      <div role="status" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 6, lineHeight: 1.5 }}>
        {PAIR_TEXT[state] || "Trykk her. Trykk så på pilen ↻ på widgeten."}
      </div>
      <button onClick={forget} disabled={forgetBusy} style={{ width: "100%", background: "none", border: "none", padding: "8px 12px", marginTop: 4, minHeight: 44, color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", textDecoration: "underline", cursor: forgetBusy ? "default" : "pointer", fontFamily: "var(--font-body)", opacity: forgetBusy ? 0.6 : 1 }}>
        Koble fra alle widgeter
      </button>
    </div>
  );
}

export function UserProfileModal({ onClose, onSave, tutorPrefs, onChangeTutor, onToggleTutorVisibility }) {
  const [profile, setProfile] = useState(() => loadUserProfile());
  const [saved] = useState(profile);
  const set = (k, v) => setProfile(p => ({ ...p, [k]: v }));
  // A switch turned on and off again may add a key that was missing: missing equals false.
  const dirty = Object.keys(profile).some(k => (profile[k] ?? false) !== (saved[k] ?? false));
  const [pushTest, setPushTest] = useState("");
  const [askTutor, setAskTutor] = useState(false);
  useBackHandler(() => { setAskTutor(false); return true; }, askTutor);
  const { enabled: pushEnabled, loading: pushLoading, supported: pushSupported, error: pushError, toggle: togglePush } = usePushSubscription();

  return (
    <>
    <SheetModal onClose={onClose} dirty={dirty}>
      <div style={{ padding: "16px 24px 8px", flexShrink: 0 }}>
        <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 600, color: "var(--text)" }}>Brukerprofil</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>Tilpass appen til deg</div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "8px 16px", scrollbarWidth: "none" }}>
        {/* Lærer-seksjon */}
        {tutorPrefs && (
          <div style={{ marginBottom: 18, background: "var(--bg)", borderRadius: 14, padding: 14, display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ color: "var(--accent, #5a9af0)", flexShrink: 0 }}>
              <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="dignified" accessory={tutorPrefs.tutorPersona === "henri" ? "pipe" : "book"} crop="bust" size={72} title={tutorPrefs.tutorName} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600 }}>Læreren din</div>
              <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 18, margin: "2px 0" }}>{tutorPrefs.tutorName}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                <button onClick={() => (dirty ? setAskTutor(true) : onChangeTutor())} style={{ background: "none", border: "none", color: "var(--text)", textDecoration: "underline", fontSize: "var(--ex-body-size)", cursor: "pointer", padding: "0 8px 0 0", minHeight: 44 }}>Endre →</button>
                <Switch on={tutorPrefs.tutorVisibility !== "hidden"} aria-label="Vis læreren" onClick={onToggleTutorVisibility} />
              </div>
            </div>
          </div>
        )}
        {pushSupported && (
          <div style={{ marginBottom: 18, background: "var(--bg)", borderRadius: 14, padding: "12px 14px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div>
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600 }}>Påminnelser</div>
                <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", marginTop: 2 }}>Daglig øvelsespåminnelse</div>
              </div>
              <Switch on={!!pushEnabled} aria-label="Daglig øvelsespåminnelse" onClick={togglePush} disabled={pushLoading} style={{ cursor: pushLoading ? "default" : "pointer", opacity: pushLoading ? 0.6 : 1 }} />
            </div>
            {pushError && <div role="alert" style={{ fontSize: "var(--ex-small-size)", color: "var(--fb-wrong)", marginTop: 8 }}>{pushError}</div>}
            {pushEnabled && (
              <div style={{ marginTop: 10 }}>
                <button onClick={async () => { setPushTest("Sender …"); setPushTest(await sendTestPush()); }}
                  style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", cursor: "pointer" }}>Send testvarsel nå</button>
                {pushTest && <div role="status" style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 6, lineHeight: 1.4 }}>{pushTest}</div>}
              </div>
            )}
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 6 }}>Tidspunkt</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {["07:00","08:00","12:00","17:00","18:00","19:00","20:00","21:00","22:00"].map(t => (
                  <Choice key={t} on={(profile.pushTime || "20:00") === t} onClick={() => set("pushTime", t)}>
                    {t}
                  </Choice>
                ))}
              </div>
            </div>
          </div>
        )}

        <div style={{ marginBottom: 18, background: "var(--bg)", borderRadius: 14, padding: "12px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600 }}>Lesevisning</div>
            <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", marginTop: 2 }}>Lesevennlig tekst (Lexend, mer luft)</div>
          </div>
          <Switch on={!!profile.readingMode} aria-label="Lesevennlig tekst" onClick={() => set("readingMode", !profile.readingMode)} />
        </div>

        <div style={{ marginBottom: 18, background: "var(--bg)", borderRadius: 14, padding: "12px 14px" }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600 }}>Tilbakemelding ved svar</div>
          {[
            { key: "fxAnimation", label: "Animasjon", sub: "Glimt, risting, konfetti og puls" },
            { key: "fxSound", label: "Lyd", sub: "Kort lyd. Stille mens ord leses opp" },
            { key: "fxVibration", label: "Vibrasjon", sub: canVibrate() ? "Kort vibrasjon" : "Støttes ikke på denne enheten" },
          ].map(f => (
            <div key={f.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 10 }}>
              <div>
                <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)" }}>{f.label}</div>
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>{f.sub}</div>
              </div>
              <Switch on={profile[f.key] !== false} aria-label={f.label} onClick={() => set(f.key, profile[f.key] === false)} />
            </div>
          ))}
        </div>

        {ACCENTS_OPTIONAL && (
        <div style={{ marginBottom: 18, background: "var(--bg)", borderRadius: 14, padding: "12px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600 }}>Staving</div>
            <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", marginTop: 2 }}>Aksenter må stemme (é ≠ e)</div>
          </div>
          <Switch on={!!profile.strictAccents} aria-label="Aksenter må stemme" onClick={() => set("strictAccents", !profile.strictAccents)} />
        </div>
        )}

        <div style={{ marginBottom: 18, background: "var(--bg)", borderRadius: 14, padding: "12px 14px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", fontWeight: 500 }}>Huskehjelp (prøve)</div>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>Bilde, lydlik huskeregel og kjønnsfarge på nye ord</div>
            </div>
            <Switch on={!!profile.memoryAid} aria-label="Huskehjelp (prøve)" onClick={() => set("memoryAid", !profile.memoryAid)} />
          </div>
          {profile.memoryAid && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 8 }}>{formatAidStats()}</div>}
        </div>

        {[
          { label: "Navn", key: "name", type: "text", placeholder: "Ditt fornavn" },
        ].map(f => (
          <div key={f.key} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>{f.label}</div>
            <input value={profile[f.key]} onChange={e => set(f.key, e.target.value)} placeholder={f.placeholder}
              style={{ width: "100%", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 14px", minHeight: 44, fontSize: "var(--ex-body-size)", color: "var(--text)", fontFamily: "var(--font-body)", outline: "none", boxSizing: "border-box" }} />
          </div>
        ))}

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>Nivå</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {LEVELS.map(l => (
              <Choice key={l} on={profile.level === l} onClick={() => set("level", l)} style={{ borderRadius: 20 }}>
                {l}
              </Choice>
            ))}
          </div>
        </div>

        {[
          { label: "Ditt kjønn", key: "gender" },
          { label: "Lærerens kjønn", key: "teacherGender" },
        ].map(f => (
          <div key={f.key} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>{f.label}</div>
            <div style={{ display: "flex", gap: 8 }}>
              {["han", "hun"].map(g => (
                <Choice key={g} on={profile[f.key] === g} onClick={() => set(f.key, g)} style={{ flex: 1 }}>
                  {g === "han" ? "Han/gutt" : "Hun/jente"}
                </Choice>
              ))}
            </div>
          </div>
        ))}

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>Runder i glose-øvelsen</div>
          <div style={{ display: "flex", gap: 8 }}>
            {[1, 2, 3, 4, 5].map(n => (
              <Choice key={n} on={(profile.exerciseRounds || 5) === n} onClick={() => set("exerciseRounds", n)} style={{ flex: 1, padding: "10px 4px" }}>
                {n}
              </Choice>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 6 }}>Daglig mål (svar per dag)</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[20, 40, 60, 100, 150].map(n => (
              <Choice key={n} on={(profile.dailyGoal || DEFAULT_DAILY_GOAL) === n} onClick={() => set("dailyGoal", n)} style={{ flex: "1 1 auto" }}>
                {n}
              </Choice>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 4 }}>Setningstrening</div>
          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginBottom: 6, lineHeight: 1.4 }}>Bygg setningen · Ordstokken · Oversett setningen · Si setningen · Historiediktat</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[5, 10, 15, 20, 25].map(n => (
              <Choice key={n} on={(profile.sentenceGoal || 5) === n} onClick={() => set("sentenceGoal", n)} style={{ flex: "1 1 auto" }}>
                {n}
              </Choice>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg)", borderRadius: 12, padding: "12px 14px" }}>
          <div>
            <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", fontWeight: 500 }}>Automatisk uttale</div>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>Spiller av ord automatisk i øvelser</div>
          </div>
          <Switch on={!!profile.autoPlay} aria-label="Automatisk uttale" onClick={() => set("autoPlay", !profile.autoPlay)} />
        </div>

        <div style={{ marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg)", borderRadius: 12, padding: "12px 14px" }}>
          <div>
            <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", fontWeight: 500 }}>Dysleksi-tilpasning</div>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2 }}>Kortere tekster, alltid fonetikk</div>
          </div>
          <Switch on={!!profile.dysleksi} aria-label="Dysleksi-tilpasning" onClick={() => set("dysleksi", !profile.dysleksi)} />
        </div>

        <DeviceKeySettings />
        <WidgetPairSection />
        <BackupSection />
      </div>

      <div style={{ padding: "12px 16px 24px", flexShrink: 0, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 8 }}>
        <button onClick={() => { saveUserProfile(profile); applyReadingMode(profile.readingMode); applyEffectsMode(profile); syncPushSubscription(); onSave(profile); }}
          style={{ width: "100%", background: "var(--cream)", border: "none", borderRadius: 12, color: "var(--bg)", fontSize: "var(--ex-body-size)", fontWeight: 600, padding: "12px", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>
          Lagre profil
        </button>
      </div>
    </SheetModal>
    {askTutor && (
      <ExitConfirm title="Forkaste endringer?" body="Endringene er ikke lagret." stayLabel="Behold" leaveLabel="Forkast"
        onStay={() => setAskTutor(false)} onLeave={onChangeTutor} />
    )}
    </>
  );
}

function ConfettiBlast({ streak, onDone }) {
  const [alive, setAlive] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setAlive(false), 4400);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!alive) { const t = setTimeout(onDone, 600); return () => clearTimeout(t); }
  }, [alive, onDone]);

  const COLORS = ["#FFD700","#FF6B6B","#4ECDC4","#45B7D1","#96CEB4","#FFEAA7","#DDA0DD","#FF8C42","#6C5CE7","#00B894","#FD79A8","#FDCB6E"];
  const EMOJIS = ["⭐","🌟","✨","💫","🎊","🎉","🏅","🎯","🌸","💥"];

  const [pieces] = useState(() => !motionAllowed() ? [] : [
    ...Array.from({ length: 44 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 44 + (Math.random() - 0.5) * 0.4;
      const speed = 90 + Math.random() * 200;
      return { id: `a${i}`, isEmoji: Math.random() > 0.72, emoji: EMOJIS[i % EMOJIS.length],
        tx: Math.cos(angle) * speed, ty: Math.sin(angle) * speed + 70 + Math.random() * 60,
        rot: (Math.random() - 0.5) * 800, color: COLORS[i % COLORS.length],
        size: 6 + Math.random() * 9, delay: Math.random() * 180, dur: 1300 + Math.random() * 700 };
    }),
    ...Array.from({ length: 44 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 44 + (Math.random() - 0.5) * 0.4;
      const speed = 120 + Math.random() * 230;
      return { id: `b${i}`, isEmoji: Math.random() > 0.65, emoji: EMOJIS[(i + 4) % EMOJIS.length],
        tx: Math.cos(angle) * speed, ty: Math.sin(angle) * speed + 90 + Math.random() * 70,
        rot: (Math.random() - 0.5) * 600, color: COLORS[(i + 4) % COLORS.length],
        size: 5 + Math.random() * 10, delay: 320 + Math.random() * 220, dur: 1500 + Math.random() * 600 };
    }),
    ...Array.from({ length: 24 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.6;
      const speed = 70 + Math.random() * 160;
      return { id: `c${i}`, isEmoji: true, emoji: EMOJIS[i % EMOJIS.length],
        tx: Math.cos(angle) * speed, ty: Math.sin(angle) * speed + 50 + Math.random() * 50,
        rot: (Math.random() - 0.5) * 400, color: COLORS[i % COLORS.length],
        size: 18 + Math.random() * 8, delay: 620 + Math.random() * 280, dur: 1800 + Math.random() * 500 };
    }),
  ]);

  return (
    <div
      onClick={() => setAlive(false)}
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: alive ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0)",
        transition: "background 0.6s, opacity 0.6s",
        opacity: alive ? 1 : 0,
      }}
    >
      <style>{`
        @keyframes burst-fly {
          0%   { transform: translate(-50%,-50%) translate(0px,0px) rotate(0deg) scale(1); opacity:1; }
          70%  { opacity: 0.9; }
          100% { transform: translate(-50%,-50%) translate(var(--tx),var(--ty)) rotate(var(--rot)) scale(0.3); opacity:0; }
        }
        @keyframes card-pop {
          0%  { transform: scale(0.1) rotate(-8deg); opacity: 0; }
          55% { transform: scale(1.12) rotate(2deg); opacity: 1; }
          75% { transform: scale(0.96) rotate(-1deg); }
          100%{ transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes trophy-sway {
          0%,100%{ transform: translateY(0) rotate(-4deg) scale(1); }
          50%    { transform: translateY(-12px) rotate(4deg) scale(1.08); }
        }
        @keyframes streak-glow {
          0%,100%{ box-shadow: 0 0 12px rgba(255,140,66,0.3); }
          50%    { box-shadow: 0 0 28px rgba(255,140,66,0.7); }
        }
        @keyframes stars-pulse {
          0%,100%{ opacity: 0.6; transform: scale(1); }
          50%    { opacity: 1; transform: scale(1.15); }
        }
      `}</style>

      {pieces.map(p => (
        p.isEmoji
          ? <div key={p.id} style={{ position: "absolute", left: "50%", top: "45%",
              fontSize: p.size, lineHeight: 1, userSelect: "none", pointerEvents: "none",
              "--tx": p.tx + "px", "--ty": p.ty + "px", "--rot": p.rot + "deg",
              animation: `burst-fly ${p.dur}ms ${p.delay}ms cubic-bezier(0.2,0.8,0.4,1) forwards` }}>{p.emoji}</div>
          : <div key={p.id} style={{ position: "absolute", left: "50%", top: "45%",
              width: p.size * 1.5, height: p.size * 0.55, background: p.color, borderRadius: 3,
              pointerEvents: "none",
              "--tx": p.tx + "px", "--ty": p.ty + "px", "--rot": p.rot + "deg",
              boxShadow: `0 0 ${p.size * 2}px ${p.color}99`,
              animation: `burst-fly ${p.dur}ms ${p.delay}ms cubic-bezier(0.2,0.8,0.4,1) forwards` }} />
      ))}

      <div style={{
        position: "relative", zIndex: 2,
        background: "rgba(16,10,4,0.95)", border: "2px solid #E6D3A8",
        borderRadius: 32, padding: "32px 40px",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 14,
        backdropFilter: "blur(20px)",
        boxShadow: "0 0 100px rgba(230,211,168,0.2), 0 0 40px rgba(230,211,168,0.1), 0 32px 80px rgba(0,0,0,0.7)",
        animation: "card-pop 0.7s cubic-bezier(0.34,1.56,0.64,1) forwards",
        maxWidth: 300, width: "80vw",
      }}>
        <div style={{ fontSize: 68, lineHeight: 1, animation: "trophy-sway 2.2s ease-in-out infinite" }}>🏆</div>

        <div style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 600, color: "#E6D3A8", textAlign: "center", lineHeight: 1.4 }}>
          Daglig mål nådd!
        </div>

        <div style={{ display: "flex", gap: 6, animation: "stars-pulse 1.8s ease-in-out infinite" }}>
          {"⭐⭐⭐".split("").map((s, i) => <span key={i} style={{ fontSize: 22 }}>{s}</span>)}
        </div>

        {streak > 0 && (
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            background: "rgba(255,140,66,0.12)", borderRadius: 24,
            padding: "9px 20px", border: "1px solid rgba(255,140,66,0.4)",
            animation: "streak-glow 2s ease-in-out infinite",
          }}>
            <span style={{ fontSize: 26 }}>🔥</span>
            <span style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 700, color: "#FF8C42" }}>
              {streak} {streak === 1 ? "dag" : "dager"} på rad!
            </span>
          </div>
        )}

        <div style={{ fontSize: "var(--ex-body-size)", color: "rgba(255,255,255,0.8)", fontFamily: "var(--font-body)", marginTop: 4 }}>
          Trykk for å lukke
        </div>
      </div>
    </div>
  );
}

export default function HomeScreen({ okt, words, setWords, grammarWords, streak, sessionMsgs, onStart, noWordsMsg, onCloseNoWords, dagensLoading, isOnline, offlineBanner, screen, showWords, onNav, onShowWords, onProfileSave, tutorPrefs, onTutorPrefsChange, langId, onLangChange }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedWord, setSelectedWord] = useState(null);
  const [goalOrderOpen, setGoalOrderOpen] = useState(false);
  const [ordmesterEditOpen, setOrdmesterEditOpen] = useState(false);
  const [goalOrder, setGoalOrder] = useState(() => loadGoalOrder());
  const [ordmesterVersion, setOrdmesterVersion] = useState(0);
  const [activityOpen, setActivityOpen] = useState(false);
  const [svarOpen, setSvarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState(() => loadUserProfile());
  const [showTutorOnboarding, setShowTutorOnboarding] = useState(false);
  const [confettiActive, setConfettiActive] = useState(false);
  const [, setNow] = useState(() => new Date()); // re-renders every minute (greeting, time of day)
  const searchRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  // Save/restore scroll position so back-nav returns to same spot
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const saved = loadResume("home-scroll")?.top || 0;
    if (saved > 0) { requestAnimationFrame(() => { el.scrollTop = saved; }); }
    const onScroll = () => saveResume("home-scroll", { top: el.scrollTop });
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const hour = new Date().getHours();
  const tp = tutorPrefs || { tutorPersona: "henri", tutorName: "Henri", tutorVisibility: "all" };

  // Placement 08 — long absence (2+ weeks since last activity)
  const absenceDays = (() => {
    const log = loadActivityLog();
    const lastActive = log.filter(e => e.answers > 0).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!lastActive) return 0;
    const diff = (Date.now() - new Date(lastActive.date + "T12:00:00").getTime()) / 86400000;
    return Math.floor(diff);
  })();
  const showAbsenceBanner = absenceDays >= 14 && tutorVisible(tp);

  const searchResults = searchQuery.trim().length > 0
    ? words.filter(w => {
        const q = searchQuery.toLowerCase();
        return w.fr?.toLowerCase().includes(q) || w.no?.toLowerCase().includes(q) || w.phonetic?.toLowerCase().includes(q);
      }).slice(0, 20)
    : [];

  const dailyGoal = profile.dailyGoal || DEFAULT_DAILY_GOAL;
  const sentenceGoal = profile.sentenceGoal || 5;
  const answerCount = loadAnswerCount();
  const todayLog = loadActivityLog().find(e => e.date === todayStr());
  const todayAnswers = todayLog?.answers || 0;
  const todaySentences = todayLog?.sentences || 0;

  useEffect(() => {
    if (todayAnswers < dailyGoal) return;
    const key = `goal-reached-${todayStr()}-${pageLangId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      setConfettiActive(true);
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayAnswers]);
  const bestStreak = loadBestStreak();
  const streakData = loadStreak();
  const dueCount = getDue(words, answerCount).length;
  const masteredCount = getMasteredCount(words) + (grammarWords || []).filter(w => (w.points || 0) >= MASTERY_POINTS).length;

  const dagensDone = (() => {
    try { const s = JSON.parse(localStorage.getItem(DAGENS_GLOSE_KEY) || "{}"); return s.date === todayStr() && s.phase2done; }
    catch { return false; }
  })();

  const completedGrammar = loadGrammarProgress();
  const grammarProgress = `${completedGrammar.length}/${GRAMMAR_TOPICS.length}`;
  const grammarOvDue = getDue(grammarWords, answerCount).length;

  const orderedGoals = getOrderedGoals(goalOrder);
  const wordCountByGoal = getWordCountByGoal(words);
  const activeIdx = orderedGoals.findIndex(g => (wordCountByGoal[g.id] || 0) < g.target);
  const idx = activeIdx === -1 ? orderedGoals.length - 1 : activeIdx;
  const activeGoal = orderedGoals[idx];
  const activeWordCount = wordCountByGoal[activeGoal.id] || 0;
  const pct = Math.min(100, (activeWordCount / activeGoal.target) * 100);

  const todaysGloseImg = (goalImages && goalImages[activeGoal?.id]) || GOAL_IMAGES[activeGoal?.id] || MODE_IMAGES["dagens-glose"];

  const grammarDoneToday = (() => {
    const log = loadActivityLog();
    const entry = log.find(e => e.date === todayStr());
    return (entry?.dagligGrammatikk || 0) > 0;
  })();

  const todayEntry = loadActivityLog().find(e => e.date === todayStr()) || { vocab: 0, grammar: 0, voice: 0 };
  const hasGrammarTopics = completedGrammar.length < GRAMMAR_TOPICS.length;

  const pierreRecommend = (() => {
    // 1. Daily duties first
    if (!dagensDone)
      return { id: "dagens-glose", msg: "har du tid til dagens gloser?" };
    if (!grammarDoneToday && hasGrammarTopics)
      return { id: "dagens-grammatikk", msg: "grammatikk venter på deg!" };

    // 3. Correction — first priority if not done today
    const worstNow = loadWorstWords(5, 10);
    const rettelseDoneToday = (todayEntry.rettelse || 0) > 0;
    if (worstNow.length > 0 && !rettelseDoneToday)
      return { id: "dagens-rettelse", msg: `du har ${worstNow.length} ord du sliter med — la oss fikse det!` };

    // 4. SRS — overdue items
    if (dueCount > 0 && grammarOvDue > 0) {
      if ((todayEntry.grammar || 0) <= (todayEntry.vocab || 0))
        return { id: "grammatikk-ovelse", msg: `${grammarOvDue} grammatikkord venter på repetisjon!` };
      return { id: "glose", msg: `${dueCount} gloser klar for repetisjon!` };
    }
    if (dueCount > 0)
      return { id: "glose", msg: `${dueCount} gloser klar for repetisjon!` };
    if (grammarOvDue > 0)
      return { id: "grammatikk-ovelse", msg: `${grammarOvDue} grammatikkord venter på repetisjon!` };

    // 5. Balance vocab vs grammar
    const vocabToday = todayEntry.vocab || 0;
    const grammarToday = todayEntry.grammar || 0;
    const voiceToday = todayEntry.voice || 0;

    if (words.length >= 5 && grammarToday > vocabToday)
      return { id: "ordoversettelse", msg: "prøv ordoversettelse for variasjon?" };
    if ((grammarWords || []).length >= 5 && vocabToday > grammarToday)
      return { id: "oversett-grammatikken", msg: "oversett litt grammatikk i dag?" };

    // 6. Voice practice if neglected
    if (words.length >= 3 && voiceToday === 0)
      return { id: "si-ordet", msg: "øv på uttalen — prøv Si ordet!" };

    // 7. Revisit rettelse if already done but errors remain
    if (worstNow.length > 0)
      return { id: "dagens-rettelse", msg: `${worstNow.length} ord trenger fortsatt øvelse` };

    // 8. Varied rotation
    if (words.length >= 8 && vocabToday === 0)
      return { id: "flervalg", msg: "flervalg er bra for å befeste ord!" };
    if ((grammarWords || []).length >= 5 && grammarToday === 0)
      return { id: "grammatikk-flervalg", msg: "grammatikkflervalg — kjapt og effektivt!" };

    // 9. Fallback
    if (words.length > 0)
      return { id: "glose", msg: "bra jobbet i dag — vil du øve mer?" };
    return { id: "dagens-glose", msg: "start med dagens gloser!" };
  })();

  const rettelseWords = loadWorstWords(5, 10);
  const rettelseCount = rettelseWords.length;

  const dagensOvelse = [
    {
      id: "dagens-glose",
      title: "Dagens fem gloser",
      sub: dagensDone ? "Fullført i dag ✓" : dagensLoading ? "Henter…" : "Ny øvelse klar nå",
      done: dagensDone,
      img: todaysGloseImg,
    },
    {
      id: "dagens-grammatikk",
      title: "Daglig grammatikk",
      sub: grammarDoneToday ? "Fullført i dag ✓" : `${grammarProgress} temaer fullført`,
      done: grammarDoneToday,
      img: MODE_IMAGES["dagens-grammatikk"],
    },
    {
      id: "dagens-rettelse",
      title: "Dagens rettelse",
      sub: rettelseCount > 0 ? `${rettelseCount} ord trenger ekstra øvelse` : "Øv mer for å aktivere",
      done: false,
      disabled: rettelseCount === 0,
      img: MODE_IMAGES["dagens-rettelse"] || photo("1455390582262-044cdead277a"),
    },
  ].sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));

  const last7Days = (() => {
    const log = loadActivityLog();
    return Array.from({ length: 7 }, (_, i) => {
      const date = dateStr(-(6 - i));
      return log.find(e => e.date === date) || { date, answers: 0 };
    });
  })();


  return (
    <div style={{ height: "100dvh", background: "var(--app-bg)", color: "var(--text)", fontFamily: "var(--font-body)", display: "flex", flexDirection: "column", overflow: "hidden" }} data-home-screen="">

      {offlineBanner}

      <div ref={scrollRef} className="home-screen" style={{ flex: 1, overflowY: "auto", overflowX: "hidden", paddingBottom: "calc(84px + env(safe-area-inset-bottom, 0px))", scrollbarWidth: "none" }}>

        {/* Header */}
        <div style={{ padding: "calc(env(safe-area-inset-top, 0px) + 32px) var(--space-5) var(--space-3)", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontFamily: "var(--font-body)", fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", marginBottom: 6, fontWeight: 500 }}>{brand}</div>
            <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 500, fontSize: "var(--font-size-3xl)", color: "var(--text)", lineHeight: 1.4 }}>
              {frenchGreeting()}, {profile.name}
            </h1>
            <div style={{ marginTop: 4, fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: "var(--font-size-base)", color: "var(--text-subtle)" }}>
              {new Date().toLocaleDateString(dateLocale, { weekday: "long", day: "numeric", month: "long" })}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", paddingTop: 14 }}>
            <ThemeToggle />
            <LanguagePicker langId={langId || "fr"} setLang={onLangChange} />
          </div>
        </div>

        {/* Search + profile: right under the header so it is visible without scrolling */}
        <div style={{ padding: "0 var(--space-5) var(--space-4)", display: "flex", gap: 10, position: "relative" }}>
          <div style={{ flex: 1, minHeight: 48, borderRadius: "var(--radius-control)", background: "var(--surface)", border: `1px solid ${searchOpen ? "var(--cream)" : "var(--border)"}`, display: "flex", alignItems: "center", padding: "0 14px", gap: 10, transition: "border-color 0.2s" }}>
            <IcoSearch size={16} stroke="var(--text-muted)" sw={1.5} />
            <input
              ref={searchRef}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => setSearchOpen(true)}
              placeholder="Søk på ord eller tema…"
              style={{ flex: 1, background: "none", border: "none", outline: "none", fontSize: "var(--font-size-md)", color: "var(--text)", fontFamily: "var(--font-body)", minHeight: 44 }}
            />
            {searchQuery && (
              <button aria-label="Tøm søk" onClick={() => { setSearchQuery(""); setSearchOpen(false); }} style={{ background: "none", border: "none", color: "var(--text-subtle)", cursor: "pointer", fontSize: "var(--ex-body-size)", minWidth: 44, minHeight: 44, flexShrink: 0 }}>✕</button>
            )}
          </div>
          <button aria-label="Profil" onClick={() => setProfileOpen(true)} style={{ width: 46, minHeight: 48, borderRadius: "var(--radius-control)", background: "var(--surface)", border: "1px solid var(--border)", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
            <IcoUser size={18} stroke="var(--text-subtle)" sw={1.5} />
          </button>
        </div>

        {/* Search results */}
        {searchOpen && searchQuery.trim().length > 0 && (
          <div style={{ margin: "0 20px 16px", background: "var(--surface)", borderRadius: 16, boxShadow: "var(--shadow-md)", border: "1px solid var(--border)", overflow: "hidden", maxHeight: 280, overflowY: "auto" }}>
            {searchResults.length === 0 ? (
              <div style={{ padding: "16px", textAlign: "center", color: "var(--text-subtle)", fontSize: "var(--ex-body-size)" }}>Ingen ord funnet</div>
            ) : searchResults.map((w, i) => {
              const tier = getWordTier(w.points || 0);
              return (
                <div key={w.id || i} onClick={() => { setSelectedWord(w); setSearchOpen(false); }}
                  style={{ borderBottom: i < searchResults.length - 1 ? "1px solid var(--border)" : "none", padding: "6px 16px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: "var(--font-body)" }}>
                  <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                    <span style={{ fontSize: "var(--font-size-lg)", fontStyle: "italic", color: "var(--text)", fontFamily: "var(--font-display)" }}>{w.fr}</span>
                    {w.no && <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginLeft: 8 }}>= {w.no}</span>}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                    <button aria-label={`Hør ${w.fr}`} onClick={(e) => { e.stopPropagation(); speakFr(w.fr); }}
                      style={{ background: "var(--track)", border: "none", borderRadius: 8, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: "var(--ex-body-size)", flexShrink: 0 }}>
                      🔊
                    </button>
                    <span style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 500, whiteSpace: "nowrap" }}><TierDot tier={tier} />{MASTERY_LABELS[tier]}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {searchOpen && !searchQuery && (
          <div style={{ position: "fixed", inset: 0, zIndex: 10 }} onClick={() => setSearchOpen(false)} />
        )}

        {okt && (
          <>
            <DagensOktCard session={okt.session} dueCount={dueCount} dagensDone={!!dagensDone} hasWords={words.length > 0} streak={streak}
              onStart={okt.start} onResume={okt.resume} onSkip={okt.skip} />
            <TourCountdown words={words} onStart={onStart} />
          </>
        )}

        {/* Stats row */}
        <div style={{ display: "flex", gap: 8, padding: "0 var(--space-5) var(--space-3)" }}>
          <button className="home-stat press" onClick={onShowWords}>
            <b style={{ color: "var(--text)" }}>{words.length}</b>
            <span>Ord lært</span>
          </button>
          <button className="home-stat press" onClick={() => setActivityOpen(true)} aria-label={`Streak ${streak} ${streak === 1 ? "dag" : "dager"}`}>
            <b style={{ color: "var(--text)" }}>{streak}</b>
            <span>Streak{streakData.startDate && streak > 0 && bestStreak.days > streak ? ` · rekord ${bestStreak.days}` : ""}</span>
          </button>
          <button className="home-stat press" onClick={() => setSvarOpen(true)}>
            <b style={{ color: "var(--text)" }}>{todayAnswers}<small style={{ fontSize: "var(--font-size-md)", color: "var(--text-subtle)" }}>/{dailyGoal}{todayAnswers >= dailyGoal ? " ✓" : ""}</small></b>
            <span>Svar i dag</span>
          </button>
        </div>

        {/* Tutor greeting */}
        <div style={{ padding: "0 var(--space-5) var(--space-3)" }}>
          <button
            onClick={() => onStart(pierreRecommend.id)}
            style={{
              width: "100%", background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: "var(--radius-card)", padding: "var(--space-3) var(--space-4)", minHeight: 72,
              display: "flex", alignItems: "center", gap: 14,
              cursor: "pointer", textAlign: "left",
            }}>
            {tutorVisible(tp) ? (
              <div style={{ color: "var(--accent, #5a9af0)", flexShrink: 0, marginTop: -4 }}>
                <TutorAnimated
                  persona={tp.tutorPersona}
                  emotion={hour >= 22 ? "sleeping" : "encouraging"}
                  accessory="espresso"
                  crop="bust"
                  size={56}
                  title={tp.tutorName}
                  nodOnMount
                />
              </div>
            ) : (
              <div style={{ width: 46, height: 46, borderRadius: 99, background: "linear-gradient(135deg, var(--cream), var(--cream-deep))", color: "var(--bg)", fontFamily: "var(--font-display)", fontStyle: "italic", fontWeight: 600, fontSize: 22, display: "grid", placeItems: "center", flexShrink: 0 }}>
                {tp.tutorName.charAt(0)}
              </div>
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", marginBottom: 3 }}>
                {tp.tutorName} · læreren din
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: "var(--font-size-base)", color: "var(--text)", lineHeight: 1.5 }}>
                «{frenchGreeting()}, {profile.name} — {pierreRecommend.msg}»
              </div>
            </div>
            <IcoArrow size={18} stroke="var(--cream-deep)" sw={1.5} />
          </button>
        </div>

        {/* Placement 08 — long absence banner */}
        {showAbsenceBanner && (
          <div style={{ padding: "0 var(--space-5) var(--space-3)" }}>
            <div style={{
              background: "rgba(90,154,240,0.08)", border: "1px solid rgba(90,154,240,0.25)",
              borderRadius: "var(--radius-card)", padding: 16,
              display: "flex", alignItems: "flex-start", gap: 14,
            }}>
              <div style={{ color: "var(--accent, #5a9af0)", flexShrink: 0 }}>
                <TutorAnimated persona={tp.tutorPersona} emotion="amused" crop="bust" size={72} title={tp.tutorName} />
              </div>
              <div style={{ flex: 1, paddingTop: 8 }}>
                <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: "var(--font-size-lg)", lineHeight: 1.4, color: "var(--text)", marginBottom: 4 }}>
                  {frenchGreeting()}, igjen.
                </div>
                <div style={{ fontSize: "var(--font-size-base)", color: "var(--text-subtle)", lineHeight: 1.5 }}>
                  Det er {absenceDays} dager siden sist. Vi tar en mild start.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dagens øvelse — horisontal scroll */}
        <div style={{ padding: "0 0 var(--space-6)" }}>
          <div style={{ padding: "4px var(--space-5) 10px", display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <h2 className="home-section-title">Dagens øvelse</h2>
            {dagensOvelse.filter(c => !c.disabled).every(c => c.done) && dagensOvelse.some(c => !c.disabled) && <span style={{ fontSize: "var(--font-size-sm)", color: "var(--sage)", fontFamily: "var(--font-body)" }}>{dagensOvelse.filter(c => !c.disabled).length} av {dagensOvelse.filter(c => !c.disabled).length} ✓</span>}
          </div>
          <div style={{ display: "flex", gap: 12, padding: "0 var(--space-5) 4px", overflowX: "auto", scrollbarWidth: "none" }}>
            {dagensOvelse.map(card => {
              const isLoading = card.id === "dagens-glose" && dagensLoading;
              return (
                <button key={card.id}
                  onClick={() => !card.done && !card.disabled && !isLoading && onStart(card.id)}
                  style={{
                    flexShrink: 0, width: "calc(80vw)", maxWidth: 320, height: 168,
                    borderRadius: "var(--radius-lg)", overflow: "hidden", position: "relative",
                    border: "none", padding: 0,
                    cursor: card.done || card.disabled || isLoading ? "default" : "pointer",
                    opacity: card.disabled || isLoading ? 0.5 : 1,
                    boxShadow: "var(--shadow-md)",
                    background: PHOTO_FALLBACK,
                  }}>
                  {card.img && (
                    <img src={card.img} alt={card.title} onError={(e) => { e.currentTarget.style.display = "none"; }}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  )}
                  <div style={{ position: "absolute", inset: 0, background: card.done
                    ? "linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.45) 100%)"
                    : "linear-gradient(to top, rgba(0,0,0,0.84) 0%, rgba(0,0,0,0.28) 55%, rgba(0,0,0,0.04) 100%)"
                  }} />
                  {card.done && (
                    <div style={{ position: "absolute", top: 14, right: 14, width: 30, height: 30, borderRadius: "50%", background: "var(--cream)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 700, color: "var(--bg)", boxShadow: "0 2px 8px rgba(0,0,0,0.3)" }}>✓</div>
                  )}
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "16px 18px 18px", textAlign: "left" }}>
                    <div style={{ fontSize: "var(--font-size-lg)", fontWeight: 700, color: "var(--text-on-photo)", marginBottom: 4, lineHeight: 1.4 }}>
                      {isLoading ? "Henter øvelse…" : card.title}
                    </div>
                    <div style={{ fontSize: "var(--font-size-base)", color: "var(--text-on-photo-subtle)" }}>{card.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="home-pad" style={{ padding: "4px var(--space-5) var(--space-3)" }}><h2 className="home-section-title">Fremgang</h2></div>

        {/* Siste 7 dager */}
        {(() => {
          const weekTotal = last7Days.reduce((s, d) => s + d.answers, 0);
          const bestDay = last7Days.reduce((best, d) => d.answers > best.answers ? d : best, { answers: 0 });
          const todayAns = last7Days[6]?.answers || 0;
          const max = Math.max(...last7Days.map(d => d.answers), 1);
          return (
            <div style={{ margin: "0 var(--space-5) var(--space-4)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: "var(--space-4)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", fontFamily: "var(--font-body)", marginBottom: 4 }}>Siste 7 dager</div>
                  <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 22, fontWeight: 500, color: "var(--text)", lineHeight: 1.4 }}>{weekTotal.toLocaleString("nb")} svar</div>
                </div>
                <button onClick={() => setActivityOpen(true)} style={{ background: "transparent", border: "none", color: "var(--cream)", fontFamily: "var(--font-body)", fontSize: "var(--font-size-sm)", display: "flex", alignItems: "center", gap: 5, cursor: "pointer", padding: "0 0 0 8px", minHeight: 48 }}>
                  Se historikk <IcoArrow size={12} stroke="var(--cream)" sw={1.5} />
                </button>
              </div>
              <div style={{ height: 72, display: "flex", alignItems: "flex-end", gap: 5 }}>
                {last7Days.map((d, i) => {
                  const isToday = i === 6;
                  const hPct = d.answers === 0 ? 3 : Math.max(8, (d.answers / max) * 100);
                  const dt = new Date(d.date + "T12:00:00");
                  const lbl = isToday ? "i dag" : dt.toLocaleDateString("nb", { weekday: "short" }).slice(0, 2);
                  return (
                    <div key={d.date} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%" }}>
                      <div style={{ flex: 1, width: "100%", display: "flex", alignItems: "flex-end" }}>
                        <div style={{ width: "100%", height: `${hPct}%`, borderRadius: 4, background: isToday ? "var(--cream)" : d.answers > 0 ? "var(--cream-deep)" : "var(--track)", transition: "height 0.4s ease" }} />
                      </div>
                      <div style={{ fontSize: "var(--font-size-sm)", color: isToday ? "var(--cream)" : "var(--text-muted)", fontWeight: isToday ? 600 : 400, textAlign: "center", whiteSpace: "nowrap" }}>{lbl}</div>
                    </div>
                  );
                })}
              </div>
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                {todayAns > 0 && <span style={{ fontSize: "var(--font-size-sm)", color: "var(--cream)", fontFamily: "var(--font-body)", fontWeight: 600 }}>+{todayAns} i dag</span>}
                {bestDay.answers > 0 && <span style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: "var(--font-size-sm)", color: "var(--text-subtle)" }}>beste dag: {bestDay.answers}</span>}
              </div>
            </div>
          );
        })()}

        {/* Læringsmål */}
        <div onClick={() => setGoalOrderOpen(true)} style={{ margin: "0 var(--space-5) var(--space-4)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-card)", padding: "var(--space-4)", cursor: "pointer" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", fontFamily: "var(--font-body)" }}>Læringsmål</div>
            <div style={{ fontSize: "var(--font-size-sm)", color: "var(--cream)", fontFamily: "var(--font-body)", display: "flex", alignItems: "center", gap: 4 }}>
              Bolk {idx + 1} av {orderedGoals.length} <IcoArrow size={12} stroke="var(--cream)" sw={1.5} />
            </div>
          </div>
          <div style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: 22, fontWeight: 500, color: "var(--text)", marginTop: 4 }}>{activeGoal.label}</div>
          <div style={{ marginTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "var(--font-size-sm)", color: "var(--text-subtle)", fontFamily: "var(--font-body)" }}>
            <span>{activeWordCount} / {activeGoal.target} ord i bolken</span>
            <span style={{ color: "var(--cream)", fontWeight: 600 }}>{Math.round(pct)} %</span>
          </div>
          <div style={{ height: 4, background: "var(--track)", borderRadius: 2, overflow: "hidden", marginTop: 6 }}>
            <div style={{ width: `${pct}%`, height: "100%", background: "var(--cream)", borderRadius: 2, transition: "width 0.8s ease" }} />
          </div>
        </div>

        {/* Ordmestertelleren */}
        <div style={{ margin: "0 var(--space-5)", background: "var(--surface)", borderRadius: "var(--radius-card)", padding: "var(--space-4)", border: "1px solid var(--border)" }}>
          <OrdmesterTeller key={ordmesterVersion} masteredCount={masteredCount} onEdit={() => setOrdmesterEditOpen(true)} />
        </div>

        {BUILD_LABEL && (
          <div style={{ margin: "var(--space-4) var(--space-5) 0", textAlign: "center", fontSize: "var(--font-size-sm)", color: "var(--text-subtle)" }}>{BUILD_LABEL}</div>
        )}

      </div>

      <NoticeBar message={noWordsMsg} onClose={onCloseNoWords} />

      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />

      {selectedWord && (
        <WordDetailModal
          word={selectedWord}
          words={words}
          onClose={() => setSelectedWord(null)}
          onSave={updated => {
            setWords(prev => prev.map(w => w.id === updated.id ? updated : w));
            setSelectedWord(null);
          }}
        />
      )}
      {goalOrderOpen && (
        <VocabGoalOrderModal
          words={words}
          onClose={() => setGoalOrderOpen(false)}
          onSave={(newOrder) => { setGoalOrder(newOrder); setGoalOrderOpen(false); }}
        />
      )}
      {ordmesterEditOpen && (
        <OrdmesterEditModal
          onClose={() => setOrdmesterEditOpen(false)}
          onSave={() => { setOrdmesterVersion(v => v + 1); setOrdmesterEditOpen(false); }}
        />
      )}
      {confettiActive && <ConfettiBlast streak={streak} onDone={() => setConfettiActive(false)} />}
      {activityOpen && <ActivityModal streak={streak} onClose={() => setActivityOpen(false)} />}
      {svarOpen && <TodaysAnswersModal onClose={() => setSvarOpen(false)} todayAnswers={todayAnswers} dailyGoal={dailyGoal} todaySentences={todaySentences} sentenceGoal={sentenceGoal} />}
      {profileOpen && (
        <UserProfileModal
          onClose={() => setProfileOpen(false)}
          onSave={(p) => { setProfile(p); setProfileOpen(false); onProfileSave?.(p); }}
          tutorPrefs={tp}
          onChangeTutor={() => { setProfileOpen(false); setShowTutorOnboarding(true); }}
          onToggleTutorVisibility={() => { if (onTutorPrefsChange) onTutorPrefsChange({ tutorVisibility: tp.tutorVisibility === "hidden" ? "all" : "hidden" }); }}
        />
      )}
      {showTutorOnboarding && (
        <div style={{ position: "fixed", inset: 0, zIndex: 600 }}>
          <OnboardingScreen onDone={(newPrefs) => {
            if (newPrefs && onTutorPrefsChange) onTutorPrefsChange(newPrefs);
            setShowTutorOnboarding(false);
          }} />
        </div>
      )}

      <style>{`@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
    </div>
  );
}
