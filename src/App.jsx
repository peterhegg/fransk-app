import { proxyFetch } from "./api.js";
import { useState, useRef, useEffect, lazy } from "react";
import {
  MODES, EXIT_PHRASES,
  DAGENS_GLOSE_KEY, WORDS_KEY, SR_INTERVALS, SESSION_SCREEN_KEY, MASTERY_POINTS, 
  DEFAULT_DAILY_GOAL} from "./constants.js";
import { workerPost } from "./device-key/workerPost.js";
import { KEY_REQUIRED_TEXT, isKeyRequired } from "./device-key/keyRequired.js";
import {
  loadWords, saveWords, didWordsLoadFail, loadGrammarWords, saveGrammarWords,
  loadGrammarProgress, saveGrammarProgress,
  loadStreak, touchStreakIfGoalMet, scheduleNext, shuffle, getDue,
  getQuizOptions, checkQuizAnswer, todayStr,
  getTodaysGloseWords, getCurrentGrammarTopic,
  incrementAnswerCount, updateWordPoints,
  logDailyAnswer, logVocabSession, logGrammarSession, logDagligGrammatikk, logWordAnswer,
  loadGeneratedVocab, saveGeneratedVocab, needsNewVocab, getReplacementGloseWord,
  getActiveGoal, loadGoalOrder, selectExerciseWords,
  loadUserProfile, saveUserProfile, getWordTier, loadActivityLog, loadWorstWords,
  checkStreakBroken, getOrCreateWidgetUUID} from "./utils.jsx";
import BottomNav from "./components/BottomNav.jsx";
import ExitDialog from "./components/ExitDialog.jsx";
import DagensExerciseScreen from "./components/DagensExerciseScreen.jsx";
import QuizExerciseScreen from "./components/QuizExerciseScreen.jsx";
import TranslationExerciseScreen from "./components/TranslationExerciseScreen.jsx";
import MultipleChoiceOnlyScreen from "./components/MultipleChoiceOnlyScreen.jsx";
import HomeScreen from "./screens/HomeScreen.jsx";
import OvelserScreen from "./screens/OvelserScreen.jsx";
import SnakkScreen from "./screens/SnakkScreen.jsx";
import WordsScreen from "./screens/WordsScreen.jsx";
import BankScreen from "./screens/BankScreen.jsx";
import GrammatikkbankenScreen from "./screens/GrammatikkbankenScreen.jsx";
import ChatScreen from "./screens/ChatScreen.jsx";
import DagensRettelseScreen from "./screens/DagensRettelseScreen.jsx";
import OnboardingScreen from "./screens/OnboardingScreen.jsx";
import { useTutorPrefs, KEY as TUTOR_PREFS_KEY } from "./hooks/useTutorPrefs.js";
import StreakTaptModal, { wasStreakTaptShownToday } from "./components/StreakTaptModal.jsx";
import { useLang } from "./languages/index.js";
import { vocabGenPrompt } from "./content.js";
import { speak as ttsSpeak, stop as ttsStop, subscribeSpeaking, isSpeakingText } from "./tts.js";

// Rarely-used screens/games are code-split; <Suspense> lives in main.jsx.
const VoiceScreen = lazy(() => import("./screens/VoiceScreen.jsx"));
const SayWordScreen = lazy(() => import("./screens/SayWordScreen.jsx"));
const SentenceTranslationScreen = lazy(() => import("./screens/SentenceTranslationScreen.jsx"));
const SaySentenceScreen = lazy(() => import("./screens/SaySentenceScreen.jsx"));
const GenerertFlervalgScreen = lazy(() => import("./screens/GenerertFlervalgScreen.jsx"));
const BoyningsTabellScreen = lazy(() => import("./screens/BoyningsTabellScreen.jsx"));
const GrammatikkTeoriScreen = lazy(() => import("./screens/GrammatikkTeoriScreen.jsx"));
const MemoryMatchScreen = lazy(() => import("./screens/MemoryMatchScreen.jsx"));
const TidspressScreen = lazy(() => import("./screens/TidspressScreen.jsx"));
const LyttedetektivScreen = lazy(() => import("./screens/LyttedetektivScreen.jsx"));
const TourKommentarScreen = lazy(() => import("./screens/TourKommentarScreen.jsx"));
const TourProveScreen = lazy(() => import("./screens/TourProveScreen.jsx"));
const ByggSetningenScreen = lazy(() => import("./screens/ByggSetningenScreen.jsx"));
const KommentatorScreen = lazy(() => import("./screens/KommentatorScreen.jsx"));
const LydbiterScreen = lazy(() => import("./screens/LydbiterScreen.jsx"));
const EgenSetningScreen = lazy(() => import("./screens/EgenSetningScreen.jsx"));
const KategorisorteringScreen = lazy(() => import("./screens/KategorisorteringScreen.jsx"));
const TomHodetScreen = lazy(() => import("./screens/TomHodetScreen.jsx"));
const LyttejaktScreen = lazy(() => import("./screens/LyttejaktScreen.jsx"));
const GalgespillScreen = lazy(() => import("./screens/GalgespillScreen.jsx"));
const HorTalletScreen = lazy(() => import("./screens/HorTalletScreen.jsx"));
const TourSpurtScreen = lazy(() => import("./screens/TourSpurtScreen.jsx"));
const OrdstokkenScreen = lazy(() => import("./screens/OrdstokkenScreen.jsx"));
const RollespillScreen = lazy(() => import("./screens/RollespillScreen.jsx"));
const InterviewScreen = lazy(() => import("./screens/InterviewScreen.jsx"));
const KryssordScreen = lazy(() => import("./screens/KryssordScreen.jsx"));
const HistoriediktatScreen = lazy(() => import("./screens/HistoriediktatScreen.jsx"));
const SudokuScreen = lazy(() => import("./screens/SudokuScreen.jsx"));
const ArticleExerciseScreen = lazy(() => import("./screens/FormExerciseScreen.jsx").then(m => ({ default: m.ArticleExerciseScreen })));
const TenseListenScreen = lazy(() => import("./screens/TenseListenScreen.jsx"));
const NounNumberScreen = lazy(() => import("./screens/NounNumberScreen.jsx"));
const NegationScreen = lazy(() => import("./screens/NegationScreen.jsx"));
const ConjugationExerciseScreen = lazy(() => import("./screens/FormExerciseScreen.jsx").then(m => ({ default: m.ConjugationExerciseScreen })));

function TranslateIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12H19M5 12l4-4M5 12l4 4M19 12l-4-4M19 12l-4 4"/>
    </svg>
  );
}

function MultiChoiceIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="4" height="4" rx="1"/><line x1="10" y1="7" x2="21" y2="7"/>
      <rect x="3" y="13" width="4" height="4" rx="1"/><line x1="10" y1="15" x2="21" y2="15"/>
      <polyline points="4 7 5 8 7 5"/>
    </svg>
  );
}

// Tapping the same text while it is playing stops it; any other text replaces it.
// Module-level so its identity is stable and child effects can list it as a dependency.
function speak(text, rate = 0.85) {
  if (isSpeakingText(text)) { ttsStop(); return; }
  ttsSpeak(text, { rate });
}

import useDagensOkt from "./hooks/useDagensOkt.js";
import { sessionDoneToday } from "./habit/dagensOkt.js";
import { goalDate } from "./habit/readiness.js";
import { historyDigits } from "./habit/streak.js";
import { widgetIdFromHash, loadWidgetLinks, addWidgetLink, removeWidgetLink, takePendingWidget, isEmptyCopy, showWidgetNotice, askWidget, noteWidget, handOffLink, canHandOff, tryHandOff, takeLaunchInfo, setWidgetSync } from "./widget-link.js";
import { nextWordId } from "./wordbank/ids.js";
import { DUE_MAX } from "./habit/dagensOkt.js";
import { requeueAtEnd, requeuesWrong } from "./components/frame/roundQueue.js";
import { handleBackPress } from "./components/frame/backGuard.js";
import { saveResume, loadResume } from "./session-resume.js";

// Grammar exercises: article/person must match (Peter's decision 2).
const GRAMMAR_CHECK = { strictParticles: true };

export default function App() {
  // --- Navigation ---
  const [screen, setScreen] = useState("home");
  const [mode, setMode] = useState(null);
  const [bankScreen, setBankScreen] = useState(null); // null | "bank" | "ordbanken" | "grammatikkbanken"
  const launchSrcRef = useRef("home"); // tracks where exercises were launched from
  const backToHub = () => setScreen(launchSrcRef.current);

  // --- Group filters for exercises ---
  const [gloseGroup, setGloseGroup] = useState(() => { try { return localStorage.getItem("fransk-glose-group") || null; } catch { return null; } });
  const [gramGroup, setGramGroup] = useState(() => { try { return localStorage.getItem("fransk-gram-group") || null; } catch { return null; } });

  const saveGloseGroup = (g) => { setGloseGroup(g); try { if (g) localStorage.setItem("fransk-glose-group", g); else localStorage.removeItem("fransk-glose-group"); } catch {} };
  const saveGramGroup = (g) => { setGramGroup(g); try { if (g) localStorage.setItem("fransk-gram-group", g); else localStorage.removeItem("fransk-gram-group"); } catch {} };

  // --- Shared data ---
  const [words, setWords] = useState(loadWords);
  const [grammarWords, setGrammarWords] = useState(loadGrammarWords);
  // Group-filtered pools for the Øv exercises. Falls back to the full list when
  // the selected group has no words. Screens still receive the full setWords —
  // its functional updates map over the complete previous array, so filtering
  // the displayed pool never drops words from the bank.
  const gloseWords = (() => { const p = gloseGroup ? words.filter(w => (w.goal || "core") === gloseGroup) : words; return p.length ? p : words; })();
  const gramWords = (() => { const p = gramGroup ? grammarWords.filter(w => w.topicId === gramGroup) : grammarWords; return p.length ? p : grammarWords; })();
  const [oktIntervju, setOktIntervju] = useState(false); // Dagens økt opened the interview practice
  const [oktTour, setOktTour] = useState(false); // Dagens økt opened the short Tour-kommentar round
  const [streak, setStreak] = useState(() => loadStreak().current);
  const [sessionMsgs, setSessionMsgs] = useState(() => { try { const s = JSON.parse(localStorage.getItem("fransk-session-msgs") || "{}"); return s.date === todayStr() ? (s.count || 0) : 0; } catch { return 0; } });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [noWordsMsg, setNoWordsMsg] = useState("");
  const [dagensLoading, setDagensLoading] = useState(false);
  const [exerciseRounds, setExerciseRounds] = useState(() => loadUserProfile().exerciseRounds || 5);
  const [autoPlay, setAutoPlay] = useState(() => loadUserProfile().autoPlay ?? false);
  const toggleAutoPlay = () => setAutoPlay(prev => { const next = !prev; saveUserProfile({ ...loadUserProfile(), autoPlay: next }); return next; });
  const [, setLang, langId] = useLang();
  const [tutorPrefs, updateTutorPrefs] = useTutorPrefs();
  const [showOnboarding, setShowOnboarding] = useState(() => { try { return !localStorage.getItem(TUTOR_PREFS_KEY); } catch { return false; } });
  const [streakLost, setStreakLost] = useState(() => wasStreakTaptShownToday() ? 0 : checkStreakBroken());
  const [dagensPointsInfo, setDagensPointsInfo] = useState(null);
  const [glosePointsInfo, setGlosePointsInfo] = useState(null);
  const [gramOvPointsInfo, setGramOvPointsInfo] = useState(null);

  // --- Speech ---
  const [speaking, setSpeaking] = useState(false);

  // --- Exit dialog ---
  const [showExitDialog, _setShowExitDialog] = useState(false);
  const showExitDialogRef = useRef(false);
  const setShowExitDialog = v => { showExitDialogRef.current = v; _setShowExitDialog(v); };
  const [exitPhraseIdx, setExitPhraseIdx] = useState(0);

  const screenRef = useRef(screen);
  const bankScreenRef = useRef(bankScreen);
  const sessionSaveFirstRender = useRef(true);

  // --- Dagens Glose state ---
  const [dagensPhase, setDagensPhase] = useState(0);
  const [dagensWords, setDagensWords] = useState([]);
  const [dagensQueue, setDagensQueue] = useState([]);
  const [dagensCard, setDagensCard] = useState(null);
  const [dagensInput, setDagensInput] = useState("");
  const [dagensChecked, setDagensChecked] = useState(false);
  const [dagensResult, setDagensResult] = useState("");
  const [dagensStats, setDagensStats] = useState({ correct: 0, wrong: 0 });
  const [dagensMastered, setDagensMastered] = useState(new Set());
  const [dagensHistory, setDagensHistory] = useState([]);

  // --- Glose state ---
  const [gloseQueue, setGloseQueue] = useState([]);
  const [gloseCard, setGloseCard] = useState(null);
  const [gloseInput, setGloseInput] = useState("");
  const [gloseChecked, setGloseChecked] = useState(false);
  const [gloseResult, setGloseResult] = useState("");
  const [gloseStats, setGloseStats] = useState({ correct: 0, wrong: 0 });
  const [gloseOptions, setGloseOptions] = useState([]);
  const [gloseMode, setGloseMode] = useState("choice");
  const [gloseHistory, setGloseHistory] = useState([]);

  // --- Daglig Grammatikk state ---
  const [grammarTopic, setGrammarTopic] = useState(null);
  const [grammarPhase, setGrammarPhase] = useState(0);
  const [grammarQueue, setGrammarQueue] = useState([]);
  const [grammarCard, setGrammarCard] = useState(null);
  const [grammarInput, setGrammarInput] = useState("");
  const [grammarChecked, setGrammarChecked] = useState(false);
  const [grammarResult, setGrammarResult] = useState("");
  const [grammarStats, setGrammarStats] = useState({ correct: 0, wrong: 0 });
  const [grammarMastered, setGrammarMastered] = useState(new Set());
  const [grammarHistory, setGrammarHistory] = useState([]);

  // --- Grammatikk Ovelse state ---
  const [gramOvQueue, setGramOvQueue] = useState([]);
  const [gramOvCard, setGramOvCard] = useState(null);
  const [gramOvInput, setGramOvInput] = useState("");
  const [gramOvChecked, setGramOvChecked] = useState(false);
  const [gramOvResult, setGramOvResult] = useState("");
  const [gramOvStats, setGramOvStats] = useState({ correct: 0, wrong: 0 });
  const [gramOvOptions, setGramOvOptions] = useState([]);
  const [gramOvMode, setGramOvMode] = useState("choice");
  const [gramOvHistory, setGramOvHistory] = useState([]);

  // --- Persist words ---
  useEffect(() => { if (didWordsLoadFail()) return; saveWords(words); }, [words]);
  useEffect(() => { saveGrammarWords(grammarWords); }, [grammarWords]);

  // --- Online status ---
  useEffect(() => {
    const on = () => setIsOnline(true), off = () => setIsOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  // --- Widget data sync on load and visibility change ---
  useEffect(() => {
    syncWidgetData();
    // Also when the app is left: that is when the home screen widget is looked at next.
    const onVisibility = () => { touchStreakIfNew(); syncWidgetData(); };
    document.addEventListener("visibilitychange", onVisibility);
    // And right after "Koble fra alle widgeter" has given the app a new id.
    setWidgetSync(() => syncWidgetData());
    return () => { document.removeEventListener("visibilitychange", onVisibility); setWidgetSync(null); };
  }, []);

  // --- Home screen widget link: the widget opens the app with "#widget=<its id>" ---
  // handedOff: another copy of the app has already sent the person here ("?widget=").
  const linkWidget = async (id, handedOff = false) => {
    if (!id) return;
    // "link" tells the Worker that the widget belongs to this app from now on.
    const linkHere = () => { addWidgetLink(id); syncWidgetData(undefined, id); };
    const uuid = getOrCreateWidgetUUID();
    let owner = "none", app = null;
    try { ({ owner, app } = await askWidget(uuid, id)); } catch { /* offline: go by what this copy holds */ }
    if (owner === "me") { addWidgetLink(id); return; }
    // The widget belongs to another copy of the app, or this copy is empty: its link opened
    // in a browser tab that does not hold the installed app's data. This copy must not feed
    // the widget its data, and the person wants their own app: on to it, by itself where
    // the browser allows it, else by the button on the notice.
    if (owner === "other" || isEmptyCopy(todayStr())) {
      removeWidgetLink(id);
      const link = handOffLink(id, { app });
      showWidgetNotice({ id, uuid, onLinkHere: linkHere, paired: owner === "other", href: link.href, kind: link.kind });
      // The note goes first: the page may be left right after it.
      if (handedOff) noteWidget(uuid, "landed-in-copy");
      else if (link.href && canHandOff()) { noteWidget(uuid, "auto-" + link.kind); tryHandOff(link.href); }
      else noteWidget(uuid, "shown-" + link.kind);
      return;
    }
    if (loadWidgetLinks().includes(id)) return;
    if (!window.confirm("Koble hjemskjerm-widgeten til appen?")) return;
    linkHere();
  };
  useEffect(() => { const w = takePendingWidget(); if (w) linkWidget(w.id, w.handedOff); }, []);

  // --- Session screen save ---
  const exitIntentRef = useRef(false);
  const sentinelMountedRef = useRef(false);
  const gloseChoiceCountRef = useRef(0);
  const gramOvChoiceCountRef = useRef(0);
  const pickMode = (countRef) => {
    if (countRef.current >= 6) return "input";
    const m = Math.random() < 0.5 ? "input" : "choice";
    if (m === "choice") countRef.current++;
    return m;
  };
  useEffect(() => {
    if (!sentinelMountedRef.current) { sentinelMountedRef.current = true; return; }
    if (history.state?.fransNav) return;
    const base = window.location.pathname + window.location.search;
    if (window.location.hash) window.history.replaceState(null, "", base);
    window.history.pushState({ fransNav: true }, "", base + "#nav");
  }, [screen, bankScreen]);
  useEffect(() => { screenRef.current = screen; }, [screen]);
  useEffect(() => { bankScreenRef.current = bankScreen; }, [bankScreen]);
  // The no-words message stays until it is closed or the user moves on.
  useEffect(() => { setNoWordsMsg(""); }, [screen, bankScreen]);
  useEffect(() => {
    if (sessionSaveFirstRender.current) { sessionSaveFirstRender.current = false; return; }
    saveResume(SESSION_SCREEN_KEY, { screen, modeId: mode?.id || null, bankScreen });
  }, [screen, mode, bankScreen]);

  // --- Speaking state (from the shared TTS engine) ---
  useEffect(() => subscribeSpeaking(setSpeaking), []);

  // --- Back button / exit dialog ---
  // Uses #nav hash sentinel. pushSentinel strips any existing hash first (replaceState)
  // so that the subsequent pushState always causes a real URL change on back navigation —
  // guaranteeing hashchange + popstate fire on Samsung Android Chrome PWA.
  // Chrome PWA remembers last URL between sessions, so app may reload at #nav; the
  // replaceState ensures we always end up with [base, sentinel@#nav] regardless.
  useEffect(() => {
    const baseUrl = window.location.pathname + window.location.search;
    const sentinelUrl = baseUrl + "#nav";

    const pushSentinel = () => {
      if (history.state?.fransNav) return;
      if (window.location.hash) window.history.replaceState(null, "", baseUrl);
      window.history.pushState({ fransNav: true }, "", sentinelUrl);
    };

    pushSentinel();

    const restoreSentinel = () => {
      if (showExitDialogRef.current) return;
      pushSentinel();
    };

    let handling = false;
    const handler = () => {
      if (handling) return;
      handling = true;
      setTimeout(() => { handling = false; }, 50);

      // The widget opened the app while it was running: link it, this is no back press.
      const widgetId = widgetIdFromHash(window.location.hash);
      if (widgetId) {
        window.history.replaceState({ fransNav: true }, "", sentinelUrl);
        linkWidget(widgetId);
        return;
      }

      // Avslutt was clicked — ignore the popstate it causes, let PWA close
      if (exitIntentRef.current) { exitIntentRef.current = false; return; }
      if (showExitDialogRef.current) { setShowExitDialog(false); return; }
      // An open word card or a running exercise/game answers first (frame/backGuard.js).
      if (handleBackPress()) { pushSentinel(); return; }
      if (bankScreenRef.current === "ordbanken" || bankScreenRef.current === "grammatikkbanken") { pushSentinel(); setBankScreen("bank"); return; }
      if (bankScreenRef.current === "bank") { pushSentinel(); setBankScreen(null); return; }
      if (screenRef.current !== "home") { pushSentinel(); setScreen("home"); return; }
      // On home: show dialog (no sentinel push — we stay at base)
      setExitPhraseIdx(i => (i + 1) % EXIT_PHRASES.length);
      setShowExitDialog(true);
    };

    const onPageShow = e => { if (e.persisted) restoreSentinel(); };
    const onVisible = () => { if (!document.hidden) restoreSentinel(); };
    window.addEventListener("popstate", handler);
    window.addEventListener("hashchange", handler);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("popstate", handler);
      window.removeEventListener("hashchange", handler);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // --- Session restore ---
  useEffect(() => {
    try {
      const s = loadResume(SESSION_SCREEN_KEY);
      if (!s) return;
      if (s.bankScreen) { setBankScreen(s.bankScreen); return; }
      if (s.showWords) { setBankScreen("bank"); return; }
      const legacyMap = { quiz: "glose", dagens: "dagens-glose" };
      const rs = legacyMap[s.screen] || s.screen;
      if (rs === "glose") startGlose();
      else if (rs === "dagens-glose") startDagensGlose();
      else if (rs === "dagens-grammatikk") startDagensGrammatikk();
      else if (rs === "grammatikk-ovelse") startGramOvelse();
      else if (rs === "ordoversettelse") setScreen("ordoversettelse");
      else if (rs === "flervalg") setScreen("flervalg");
      else if (rs === "si-ordet") setScreen("si-ordet");
      else if (rs === "oversett-grammatikken") setScreen("oversett-grammatikken");
      else if (rs === "grammatikk-flervalg") setScreen("grammatikk-flervalg");
      else if (rs === "oversett-setningen") setScreen("oversett-setningen");
      else if (rs === "si-setningen") setScreen("si-setningen");
      else if (rs === "generert-flervalg") setScreen("generert-flervalg");
      else if (rs === "artikkel-ovelse") setScreen("artikkel-ovelse");
      else if (rs === "bøying-ovelse") setScreen("bøying-ovelse");
      else if (rs === "boyningstabell") setScreen("boyningstabell");
      else if (rs === "for-naa-senere") setScreen("for-naa-senere");
      else if (rs === "en-eller-flere") setScreen("en-eller-flere");
      else if (rs === "skjedde-det") setScreen("skjedde-det");
      else if (rs === "grammatikk-teori") setScreen("grammatikk-teori");
      else if (rs === "chat" && s.modeId) startMode(s.modeId);
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Start modes ---
  const startDagensGlose = async () => {
    const activeGoal = getActiveGoal(words, loadGoalOrder());
    const goalId = activeGoal.id;
    let genVocab = loadGeneratedVocab();

    // Check cached exercise for today
    let cached = null;
    try {
      const s = JSON.parse(localStorage.getItem(DAGENS_GLOSE_KEY) || "{}");
      if (s.date === todayStr() && s.goal === goalId) {
        if (s.phase1done || s.phase2done) {
          // Mid-exercise or done — resume as-is
          cached = s;
        } else {
          // Not started — filter out words added to bank since cache was written
          const normFr = fr => (fr || "").replace(/^(le |la |les |l')/i, "").trim().toLowerCase();
          const learnedFr = new Set();
          for (const w of words) {
            const base = normFr(w.fr);
            learnedFr.add(base);
            if (base.includes("/")) base.split("/").forEach(p => { const t = p.trim(); if (t) learnedFr.add(t); });
          }
          const stillNew = (s.words || []).filter(w => !learnedFr.has(normFr(w.fr)));
          if (stillNew.length > 0) {
            if (stillNew.length < (s.words || []).length) {
              const updated = { ...s, words: stillNew };
              localStorage.setItem(DAGENS_GLOSE_KEY, JSON.stringify(updated));
              cached = updated;
            } else {
              cached = s;
            }
          }
          // stillNew.length === 0 → cached stays null → generate fresh words
        }
      }
    } catch {}

    // Helper: fetch new vocab (with 15s timeout, always background-safe)
    let keyRequired = false;
    const fetchNewVocab = async (currentGenVocab, background = true) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);
      try {
        const knownFr = new Set([...words.map(w => w.fr), ...currentGenVocab.map(v => v.fr)]);
        const res = await proxyFetch({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 1500,
            system: "You are a vocabulary generator. Respond only with a valid JSON array, no markdown.",
            messages: [{
              role: "user",
              content: vocabGenPrompt(activeGoal, knownFr),
            }],
          }, { signal: controller.signal, background });
        const data = await res.json();
        keyRequired = isKeyRequired(data);
        const text = data.content?.find(b => b.type === "text")?.text || "";
        const match = text.match(/\[[\s\S]*\]/);
        if (match) {
          const generated = JSON.parse(match[0]);
          if (Array.isArray(generated) && generated.length) {
            const fresh = generated
              .filter(v => typeof v?.fr === "string" && typeof v.no === "string" && v.fr.trim() && v.no.trim() && !knownFr.has(v.fr))
              .map(v => ({
                fr: v.fr,
                no: v.no,
                p: typeof (v.p || v.phonetic) === "string" ? (v.p || v.phonetic) : "",
                forms: Array.isArray(v.forms) ? v.forms.filter(f => Array.isArray(f) && f.every(x => typeof x === "string")) : [],
                goal: goalId,
              }));
            const updated = [...currentGenVocab, ...fresh];
            saveGeneratedVocab(updated);
            return updated;
          }
        }
      } catch { /* ignore */ }
      finally { clearTimeout(timeoutId); }
      return currentGenVocab;
    };

    // Helper: launch exercise from data
    const launchExercise = (ex) => {
      const phase = ex.phase2done ? 3 : ex.phase1done ? 2 : 1;
      setDagensWords(ex.words); setDagensStats({ correct: 0, wrong: 0 }); setDagensMastered(new Set());
      setDagensInput(""); setDagensChecked(false); setDagensResult(""); setDagensHistory([]);
      // phase 1 = fresh start → show intro first (phase 0), queue set later by startDagensTestPhase1
      if (phase === 2) {
        const savedFill = Array.isArray(ex.fillFr)
          ? words.filter(w => ex.fillFr.includes(w.fr))
          : shuffle(words.filter(w => !ex.words.some(d => d.fr === w.fr))).slice(0, 5);
        const all = [...ex.words, ...savedFill]; setDagensWords(all);
        const p2 = shuffle(all).map(w => ({ ...w, reverse: true })); setDagensQueue(p2); setDagensCard(p2[0]);
      }
      setDagensPhase(phase === 1 ? 0 : phase); setScreen("dagens-glose");
    };

    // Use cached exercise directly — fetch more in background if needed
    if (cached) {
      launchExercise(cached);
      if (needsNewVocab(words, genVocab, goalId)) fetchNewVocab(genVocab); // fire & forget
      return;
    }

    // Check if we have any words available right now
    const ex = getTodaysGloseWords(words, genVocab, goalId);

    if (ex.words.length > 0) {
      // Start immediately — fetch more vocab in background, never block the user
      launchExercise(ex);
      if (needsNewVocab(words, genVocab, goalId)) fetchNewVocab(genVocab); // fire & forget
    } else if (needsNewVocab(words, genVocab, goalId)) {
      // Zero words available — only case where we block and show loading
      setDagensLoading(true);
      const updated = await fetchNewVocab(genVocab, false);
      setDagensLoading(false);
      const newEx = getTodaysGloseWords(words, updated, goalId);
      if (newEx.words.length > 0) {
        launchExercise(newEx);
      } else {
        setNoWordsMsg(keyRequired ? KEY_REQUIRED_TEXT : "Alle ord er mestret! Kom tilbake i morgen.");
      }
    } else {
      setNoWordsMsg("Alle ord er mestret! Kom tilbake i morgen.");
    }

  };

  const startDagensTestPhase1 = () => {
    const q = shuffle([...dagensWords]);
    setDagensQueue(q); setDagensCard(q[0]);
    setDagensPhase(1);
  };

  const skipDagensWord = (fr) => {
    let replacement = null;
    try {
      const saved = JSON.parse(localStorage.getItem(DAGENS_GLOSE_KEY) || "{}");
      const goalId = saved.goal || "core";
      const genVocab = loadGeneratedVocab();
      const remainingFr = (saved.words || dagensWords).filter(w => w.fr !== fr).map(w => w.fr);
      replacement = getReplacementGloseWord(words, remainingFr, genVocab, goalId);
      const filtered = (saved.words || []).filter(w => w.fr !== fr);
      const newWords = replacement ? [...filtered, replacement] : filtered;
      localStorage.setItem(DAGENS_GLOSE_KEY, JSON.stringify({ ...saved, words: newWords }));
    } catch {}
    setDagensWords(prev => {
      const filtered = prev.filter(w => w.fr !== fr);
      return replacement ? [...filtered, replacement] : filtered;
    });
    return replacement;
  };

  const startGlose = () => {
    if (!words.length) { setNoWordsMsg("Ingen ord i ordbanken ennå."); return; }
    gloseChoiceCountRef.current = 0;
    const pool = gloseGroup ? words.filter(w => (w.goal || "core") === gloseGroup) : words;
    const q = selectExerciseWords(pool.length ? pool : words).map(w => Math.random() < 0.5 ? { ...w, reverse: true } : w);
    setGloseQueue(q); setGloseCard(q[0]);
    setGloseOptions(getQuizOptions(q[0], words, !!q[0].reverse)); setGloseMode(pickMode(gloseChoiceCountRef));
    setGloseInput(""); setGloseChecked(false); setGloseResult(""); setGloseStats({ correct: 0, wrong: 0 }); setGloseHistory([]);
    setScreen("glose");
  };

  // Dagens økt, step 1: only words that are due, oldest first, capped for a ~4 min step.
  const startGloseDue = () => {
    const due = getDue(words).sort((x, y) => (x.nextReview || 0) - (y.nextReview || 0)).slice(0, DUE_MAX);
    if (!due.length) { startGlose(); return; }
    gloseChoiceCountRef.current = 0;
    const q = shuffle(due).map(w => Math.random() < 0.5 ? { ...w, reverse: true } : w);
    setGloseQueue(q); setGloseCard(q[0]);
    setGloseOptions(getQuizOptions(q[0], words, !!q[0].reverse)); setGloseMode(pickMode(gloseChoiceCountRef));
    setGloseInput(""); setGloseChecked(false); setGloseResult(""); setGloseStats({ correct: 0, wrong: 0 }); setGloseHistory([]);
    setScreen("glose");
  };

  const startGloseTier = (tiers) => {
    const pool = gloseGroup ? words.filter(w => (w.goal || "core") === gloseGroup) : words;
    const filtered = pool.filter(w => tiers.includes(getWordTier(w.points || 0)));
    if (!filtered.length) { setNoWordsMsg("Ingen ord på dette nivået ennå."); return; }
    gloseChoiceCountRef.current = 0;
    const q = selectExerciseWords(filtered).map(w => Math.random() < 0.5 ? { ...w, reverse: true } : w);
    setGloseQueue(q); setGloseCard(q[0]);
    setGloseOptions(getQuizOptions(q[0], words, !!q[0].reverse)); // whole bank: a small level still gets four options
    setGloseMode(pickMode(gloseChoiceCountRef));
    setGloseInput(""); setGloseChecked(false); setGloseResult(""); setGloseStats({ correct: 0, wrong: 0 }); setGloseHistory([]);
    setScreen("glose");
  };

  const startDagensGrammatikk = () => {
    const topic = getCurrentGrammarTopic();
    if (!topic) { setScreen("dagens-grammatikk"); setGrammarPhase(0); setGrammarTopic(null); return; }
    setGrammarTopic(topic); setGrammarPhase(0);
    setGrammarQueue([]); setGrammarCard(null);
    setGrammarInput(""); setGrammarChecked(false); setGrammarResult("");
    setGrammarStats({ correct: 0, wrong: 0 }); setGrammarMastered(new Set()); setGrammarHistory([]);
    setScreen("dagens-grammatikk");
  };

  const startGramOvelse = () => {
    if (!grammarWords.length) { setGramOvCard(null); setScreen("grammatikk-ovelse"); return; }
    gramOvChoiceCountRef.current = 0;
    const pool = gramGroup ? grammarWords.filter(w => w.topicId === gramGroup) : grammarWords;
    const q = selectExerciseWords(pool.length ? pool : grammarWords).map(w => Math.random() < 0.5 ? { ...w, reverse: true } : w);
    setGramOvQueue(q); setGramOvCard(q[0]);
    setGramOvOptions(getQuizOptions(q[0], grammarWords, !!q[0].reverse)); setGramOvMode(pickMode(gramOvChoiceCountRef));
    setGramOvInput(""); setGramOvChecked(false); setGramOvResult(""); setGramOvStats({ correct: 0, wrong: 0 }); setGramOvHistory([]);
    setScreen("grammatikk-ovelse");
  };

  const startMode = id => {
    if (id === "okt-due") startGloseDue();
    else if (id === "okt-question") { setOktIntervju(true); setScreen("intervju"); }
    else if (id === "okt-listen") { setOktTour(true); setScreen("tour-kommentar"); }
    else if (id === "tour-kommentar") { setOktTour(false); setScreen("tour-kommentar"); }
    else if (id === "tour-prove") setScreen("tour-prove");
    else if (id === "dagens-glose") startDagensGlose();
    else if (id === "glose") startGlose();
    else if (id === "glose-tier-0") startGloseTier([0]);
    else if (id === "glose-tier-1-2") startGloseTier([1, 2]);
    else if (id === "glose-tier-3-4") startGloseTier([3, 4]);
    else if (id === "dagens-grammatikk") startDagensGrammatikk();
    else if (id === "grammatikk-ovelse") startGramOvelse();
    else if (id === "ordoversettelse") setScreen("ordoversettelse");
    else if (id === "flervalg") setScreen("flervalg");
    else if (id === "si-ordet") setScreen("si-ordet");
    else if (id === "oversett-grammatikken") setScreen("oversett-grammatikken");
    else if (id === "grammatikk-flervalg") setScreen("grammatikk-flervalg");
    else if (id === "oversett-setningen") setScreen("oversett-setningen");
    else if (id === "si-setningen") setScreen("si-setningen");
    else if (id === "generert-flervalg") setScreen("generert-flervalg");
    else if (id === "dagens-rettelse") setScreen("dagens-rettelse");
    else if (id === "artikkel-ovelse") setScreen("artikkel-ovelse");
    else if (id === "bøying-ovelse") setScreen("bøying-ovelse");
    else if (id === "boyningstabell") setScreen("boyningstabell");
    else if (id === "for-naa-senere") setScreen("for-naa-senere");
    else if (id === "en-eller-flere") setScreen("en-eller-flere");
    else if (id === "skjedde-det") setScreen("skjedde-det");
    else if (id === "grammatikk-teori") setScreen("grammatikk-teori");
    else if (id === "memory-match") setScreen("memory-match");
    else if (id === "tidspress") setScreen("tidspress");
    else if (id === "lyttedetektiv") setScreen("lyttedetektiv");
    else if (id === "bygg-setningen") setScreen("bygg-setningen");
    else if (id === "kommentator") setScreen("kommentator");
    else if (id === "lydbiter") setScreen("lydbiter");
    else if (id === "egen-setning") setScreen("egen-setning");
    else if (id === "kategorisortering") setScreen("kategorisortering");
    else if (id === "lyttejakt") setScreen("lyttejakt");
    else if (id === "galgespill") setScreen("galgespill");
    else if (id === "hor-tallet") setScreen("hor-tallet");
    else if (id === "tour-spurt") setScreen("tour-spurt");
    else if (id === "ordstokken") setScreen("ordstokken");
    else if (id === "tom-hodet") setScreen("tom-hodet");
    else if (id === "rollespill") setScreen("rollespill");
    else if (id === "intervju") { setOktIntervju(false); setScreen("intervju"); }
    else if (id === "kryssord") setScreen("kryssord");
    else if (id === "historiediktat") setScreen("historiediktat");
    else if (id === "sudoku") setScreen("sudoku");
    else if (id === "fri") {
      setScreen("voice");
    } else {
      setMode(MODES.find(m => m.id === id)); setScreen("chat");
    }
  };

  // --- Dagens Glose handlers ---
  const submitDagens = () => {
    if (!dagensInput.trim()) return;
    const isReverse = dagensCard?.reverse;
    const result = checkQuizAnswer(dagensInput, dagensCard, isReverse);
    const passed = result !== "wrong";
    setDagensChecked(true); setDagensResult(result);
    setDagensStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    setDagensHistory(h => [...h, passed ? "correct" : "wrong"]);
    bumpSession();
    const gc = incrementAnswerCount();
    const inBank = words.find(w => w.fr === dagensCard.fr);
    if (inBank) {
      const ptsBefore = inBank.points || 0;
      const preUpdated = updateWordPoints({ ...inBank }, result, gc);
      const ptsAfter = preUpdated.points || 0;
      setDagensPointsInfo({ pts: ptsAfter, ptsBefore, tierBefore: getWordTier(ptsBefore), tierAfter: getWordTier(ptsAfter), justMastered: ptsAfter >= MASTERY_POINTS && ptsBefore < MASTERY_POINTS });
      setWords(prev => prev.map(w => {
        if (w.id !== inBank.id) return w;
        const updated = updateWordPoints(w, result, gc);
        logWordAnswer(w.fr, w.no, w.phonetic, w.points || 0, updated.points || 0, result);
        const srOverride = updated._srOverride;
        const { _srOverride: _, ...clean } = updated;
        if (srOverride) return { ...clean, ...srOverride };
        if ((clean.points || 0) < MASTERY_POINTS) { const { level: nl, nextReview: nr } = scheduleNext(w.level, passed); return { ...clean, level: nl, nextReview: nr }; }
        return clean;
      }));
    } else if (passed) {
      const gained = result === "correct" ? 1 : 0;
      logWordAnswer(dagensCard.fr, dagensCard.no, dagensCard.phonetic, 0, gained, result);
      setDagensPointsInfo({ pts: gained, ptsBefore: 0, tierBefore: 0, tierAfter: getWordTier(gained), justMastered: false });
      const currentGoalId = getActiveGoal(words, loadGoalOrder()).id;
      const nw = { id: nextWordId(), fr: dagensCard.fr, no: dagensCard.no, phonetic: dagensCard.p || dagensCard.phonetic || "", forms: dagensCard.forms || [], level: 1, nextReview: Date.now() + SR_INTERVALS[1] * 86400000, added: Date.now(), points: gained, goal: currentGoalId };
      setWords(prev => prev.some(w => w.fr === nw.fr) ? prev : [...prev, nw]);
    }
  };

  const nextDagens = () => {
    setDagensInput(""); setDagensChecked(false); setDagensResult(""); setDagensPointsInfo(null);
    const remaining = dagensQueue.slice(1);
    const passed = dagensResult !== "wrong";
    if (!passed) {
      const at = Math.min(3, remaining.length);
      const recycled = [...remaining.slice(0, at), { ...dagensCard }, ...remaining.slice(at)];
      setDagensQueue(recycled); setDagensCard(recycled[0]);
      return;
    }
    const newMastered = new Set([...dagensMastered, dagensCard.fr]);
    setDagensMastered(newMastered);
    if (remaining.length === 0) {
      const allDone = dagensWords.every(w => newMastered.has(w.fr));
      if (!allDone) {
        const unmastered = dagensWords.filter(w => !newMastered.has(w.fr)).map(w => dagensPhase === 2 ? { ...w, reverse: true } : w);
        setDagensQueue(unmastered); setDagensCard(unmastered[0]); return;
      }
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem(DAGENS_GLOSE_KEY) || "{}"); } catch {}
      if (dagensPhase === 1) {
        const fill = shuffle(words.filter(w => !dagensWords.some(d => d.fr === w.fr))).slice(0, 5);
        try { localStorage.setItem(DAGENS_GLOSE_KEY, JSON.stringify({ ...saved, phase1done: true, fillFr: fill.map(w => w.fr) })); } catch {}
        const allWords = [...dagensWords, ...fill]; setDagensWords(allWords);
        const p2 = shuffle(allWords).map(w => ({ ...w, reverse: true }));
        setDagensQueue(p2); setDagensCard(p2[0]); setDagensPhase(2);
        setDagensStats({ correct: 0, wrong: 0 }); setDagensMastered(new Set()); setDagensHistory([]);
      } else {
        try { localStorage.setItem(DAGENS_GLOSE_KEY, JSON.stringify({ ...saved, phase2done: true })); } catch {}
        logVocabSession();
        setDagensPhase(3); maybeTouchStreak();
      }
      return;
    }
    setDagensQueue(remaining); setDagensCard(remaining[0]);
  };

  // --- Glose handlers ---
  const submitGlose = () => {
    if (!gloseInput.trim()) return;
    const isReverse = !!gloseCard?.reverse;
    const result = checkQuizAnswer(gloseInput, gloseCard, isReverse);
    const passed = result !== "wrong";
    setGloseChecked(true); setGloseResult(result);
    setGloseStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    setGloseHistory(h => [...h, passed ? "correct" : "wrong"]);
    scoreGlose(result);
  };

  // Points, repetition and daily goal for one graded answer (first try or retry).
  const scoreGlose = (result) => {
    const passed = result !== "wrong";
    bumpSession();
    const gc = incrementAnswerCount();
    if (gloseCard.id) {
      const gw = words.find(w => w.id === gloseCard.id);
      if (gw) {
        const ptsBefore = gw.points || 0;
        const preUpdated = updateWordPoints({ ...gw }, result, gc);
        const ptsAfter = preUpdated.points || 0;
        setGlosePointsInfo({ pts: ptsAfter, ptsBefore, tierBefore: getWordTier(ptsBefore), tierAfter: getWordTier(ptsAfter), justMastered: ptsAfter >= MASTERY_POINTS && ptsBefore < MASTERY_POINTS });
      }
      setWords(prev => prev.map(w => {
        if (w.id !== gloseCard.id) return w;
        const updated = updateWordPoints(w, result, gc);
        logWordAnswer(w.fr, w.no, w.phonetic, w.points || 0, updated.points || 0, result);
        const srOverride = updated._srOverride;
        const { _srOverride: _, ...clean } = updated;
        if (srOverride) return { ...clean, ...srOverride };
        if ((clean.points || 0) < MASTERY_POINTS) { const { level: nl, nextReview: nr } = scheduleNext(w.level, passed); return { ...clean, level: nl, nextReview: nr }; }
        return clean;
      }));
    }
  };

  const nextGlose = () => {
    setGlosePointsInfo(null);
    const remaining = gloseQueue.slice(1);
    const passed = gloseResult !== "wrong";
    if (!passed) {
      const at = Math.min(3, remaining.length);
      const recycled = [...remaining.slice(0, at), { ...gloseCard }, ...remaining.slice(at)];
      setGloseQueue(recycled); setGloseCard(recycled[0]);
      setGloseOptions(getQuizOptions(recycled[0], words, !!recycled[0].reverse));
      setGloseMode(pickMode(gloseChoiceCountRef));
      setGloseInput(""); setGloseChecked(false); setGloseResult("");
      return;
    }
    if (!remaining.length) { logVocabSession(); maybeTouchStreak(); setScreen("home"); return; }
    setGloseQueue(remaining); setGloseCard(remaining[0]);
    setGloseOptions(getQuizOptions(remaining[0], words, !!remaining[0].reverse));
    setGloseMode(pickMode(gloseChoiceCountRef));
    setGloseInput(""); setGloseChecked(false); setGloseResult("");
  };

  // --- Daglig Grammatikk handlers ---
  const startGrammarExercise = () => {
    if (!grammarTopic) return;
    const q = shuffle([...grammarTopic.pairs]);
    setGrammarQueue(q); setGrammarCard(q[0]); setGrammarPhase(1);
  };

  const submitGrammar = () => {
    if (!grammarInput.trim()) return;
    const isReverse = grammarCard?.reverse;
    const result = checkQuizAnswer(grammarInput, grammarCard, isReverse, GRAMMAR_CHECK);
    setGrammarChecked(true); setGrammarResult(result);
    const passed = result !== "wrong";
    setGrammarStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    setGrammarHistory(h => [...h, passed ? "correct" : "wrong"]);
    bumpSession("grammar");
  };

  const nextGrammar = () => {
    setGrammarInput(""); setGrammarChecked(false); setGrammarResult("");
    const remaining = grammarQueue.slice(1);
    const passed = grammarResult !== "wrong";
    if (!passed) {
      const at = Math.min(3, remaining.length);
      const recycled = [...remaining.slice(0, at), { ...grammarCard }, ...remaining.slice(at)];
      setGrammarQueue(recycled); setGrammarCard(recycled[0]); return;
    }
    const newMastered = new Set([...grammarMastered, grammarCard.fr]);
    setGrammarMastered(newMastered);
    if (remaining.length === 0) {
      const allPairs = grammarTopic.pairs;
      const allDone = allPairs.every(p => newMastered.has(p.fr));
      if (!allDone && grammarPhase === 1) {
        const unmastered = allPairs.filter(p => !newMastered.has(p.fr));
        setGrammarQueue(unmastered); setGrammarCard(unmastered[0]); return;
      }
      if (grammarPhase === 1) {
        const p2 = shuffle(allPairs).map(p => ({ ...p, reverse: true }));
        setGrammarQueue(p2); setGrammarCard(p2[0]); setGrammarPhase(2);
        setGrammarStats({ correct: 0, wrong: 0 }); setGrammarMastered(new Set()); setGrammarHistory([]); return;
      }
      // Phase 2 done — save grammar words
      const newGW = grammarTopic.pairs.map(p => ({ id: nextWordId(), fr: p.fr, no: p.no, phonetic: p.phonetic, level: 1, nextReview: Date.now() + SR_INTERVALS[1] * 86400000, added: Date.now(), topicId: grammarTopic.id }));
      setGrammarWords(prev => [...prev, ...newGW.filter(nw => !prev.some(ow => ow.fr === nw.fr && ow.topicId === nw.topicId))]);
      const progress = [...loadGrammarProgress(), grammarTopic.id];
      saveGrammarProgress(progress);
      logGrammarSession();
      logDagligGrammatikk();
      maybeTouchStreak();
      setGrammarPhase(3);
      return;
    }
    setGrammarQueue(remaining); setGrammarCard(remaining[0]);
  };

  // --- Grammatikk Ovelse handlers ---
  const submitGramOvelse = () => {
    if (!gramOvInput.trim()) return;
    const isReverse = !!gramOvCard?.reverse;
    const result = checkQuizAnswer(gramOvInput, gramOvCard, isReverse, GRAMMAR_CHECK);
    const passed = result !== "wrong";
    setGramOvChecked(true); setGramOvResult(result);
    setGramOvStats(s => ({ correct: s.correct + (passed ? 1 : 0), wrong: s.wrong + (passed ? 0 : 1) }));
    setGramOvHistory(h => [...h, passed ? "correct" : "wrong"]);
    scoreGramOv(result);
  };

  // Points, repetition and daily goal for one graded answer (first try or retry).
  const scoreGramOv = (result) => {
    const passed = result !== "wrong";
    bumpSession("grammar");
    const gc = incrementAnswerCount();
    if (gramOvCard?.id) {
      const gw = grammarWords.find(w => w.id === gramOvCard.id);
      if (gw) {
        const ptsBefore = gw.points || 0;
        const preUpdated = updateWordPoints({ ...gw }, result, gc);
        const ptsAfter = preUpdated.points || 0;
        setGramOvPointsInfo({ pts: ptsAfter, ptsBefore, tierBefore: getWordTier(ptsBefore), tierAfter: getWordTier(ptsAfter), justMastered: ptsAfter >= MASTERY_POINTS && ptsBefore < MASTERY_POINTS });
      }
      setGrammarWords(prev => prev.map(w => {
        if (w.id !== gramOvCard.id) return w;
        const updated = updateWordPoints(w, result, gc);
        logWordAnswer(w.fr, w.no, w.phonetic, w.points || 0, updated.points || 0, result);
        const srOverride = updated._srOverride;
        const { _srOverride: _, ...clean } = updated;
        if (srOverride) return { ...clean, ...srOverride };
        if ((clean.points || 0) < MASTERY_POINTS) { const { level: nl, nextReview: nr } = scheduleNext(w.level, passed); return { ...clean, level: nl, nextReview: nr }; }
        return clean;
      }));
    }
  };

  const nextGramOvelse = () => {
    setGramOvPointsInfo(null);
    const rest = gramOvQueue.slice(1);
    const remaining = gramOvResult === "wrong" && requeuesWrong("grammatikk-ovelse") ? requeueAtEnd(rest, gramOvCard) : rest;
    if (!remaining.length) { logGrammarSession(); maybeTouchStreak(); setScreen("home"); return; }
    setGramOvQueue(remaining); setGramOvCard(remaining[0]);
    setGramOvOptions(getQuizOptions(remaining[0], grammarWords, !!remaining[0].reverse));
    setGramOvMode(pickMode(gramOvChoiceCountRef));
    setGramOvInput(""); setGramOvChecked(false); setGramOvResult("");
  };

  // --- Widget sync ---
  const syncWidgetData = (overrideStreak, linkId) => {
    try {
      const uuid = getOrCreateWidgetUUID();
      const profile = loadUserProfile();
      const activity = loadActivityLog();
      const entry = activity.find(e => e.date === todayStr());
      const dagensDone = (() => { try { const s = JSON.parse(localStorage.getItem("fransk-dagens-glose") || "{}"); return s.date === todayStr() && !!s.phase2done; } catch { return false; } })();
      const streakState = loadStreak();
      const payload = {
        uuid,
        streak: overrideStreak ?? streakState.current,
        // Local day and streak state: the home screen widget works out "today",
        // a lost streak and the weekly free day from these.
        date: todayStr(),
        lastDate: streakState.lastDate || null,
        freezeWeek: streakState.freezeWeek || null,
        widgets: loadWidgetLinks(), // home screen widgets that read the same data under their own id
        link: linkId || undefined,  // a widget the person has just confirmed as theirs
        launch: takeLaunchInfo() || undefined, // how the app was started, once for each start
        log: historyDigits(activity, profile.dailyGoal || DEFAULT_DAILY_GOAL, todayStr()),
        todayAnswers: entry?.answers || 0,
        dailyGoal: profile.dailyGoal || DEFAULT_DAILY_GOAL,
        dagensDone,
        sessionDone: sessionDoneToday(todayStr()),
        interviewDate: goalDate(), // field name kept for the Worker; now the Tour de France date
      };
      // keepalive: also sent while the app goes to the background
      workerPost("/widget/sync", payload, { keepalive: true, background: true }).catch(() => {});
    } catch {}
  };

  // --- Points toast ---
  const maybeTouchStreak = () => {
    // Streak counts when Dagens økt is finished or the (reachable) answer goal is met.
    const newStreak = touchStreakIfGoalMet();
    if (newStreak == null) return;
    setStreak(newStreak);
    syncWidgetData(newStreak);
  };
  // The goal can be reached on any screen, and the app can be closed without a visit
  // to Hjem: a day that met the goal must not be lost. Does nothing once today counts.
  const touchStreakIfNew = () => { if (loadStreak().lastDate !== todayStr()) maybeTouchStreak(); };

  useEffect(() => {
    if (screen === "home") maybeTouchStreak(); else touchStreakIfNew();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // --- Dagens økt (guided daily session). French only: question bank and vocab are French. ---
  const okt = useDagensOkt({ enabled: langId === "fr", words, screen, launch: (m) => { launchSrcRef.current = "home"; startMode(m); } });
  useEffect(() => {
    if (okt.session && okt.session.finishedAt != null) maybeTouchStreak();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [okt.session?.finishedAt]);

  // --- Session bump (called by all quiz submit handlers) ---
  const bumpSession = (type = "vocab") => {
    logDailyAnswer(type);
    setSessionMsgs(s => {
      const n = s + 1;
      try { localStorage.setItem("fransk-session-msgs", JSON.stringify({ date: todayStr(), count: n })); } catch {}
      return n;
    });
  };

  // --- Clear bank data (separate to avoid cross-deletion) ---
  const clearVocabBank = () => {
    setWords([]);
    localStorage.removeItem(WORDS_KEY);
    localStorage.removeItem("fransk-laering-ord");
    localStorage.removeItem(DAGENS_GLOSE_KEY);
  };

  const clearGrammarBank = () => {
    setGrammarWords([]);
    saveGrammarProgress([]);
  };

  // --- Nav helper ---
  const handleNav = id => {
    if (id === "words") { setBankScreen("bank"); setScreen("home"); }
    else if (id === "home") { setBankScreen(null); setScreen("home"); }
    else if (id === "glose") { setBankScreen(null); setScreen("ovelser"); }
    else if (id === "fri") { setBankScreen(null); setScreen("snakk"); }
  };

  const showWords = bankScreen !== null;
  const navProps = { screen, showWords, onNav: handleNav };

  const offlineBanner = !isOnline ? (
    <div style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", padding: "8px 16px", fontSize: 13, color: "var(--cream)", textAlign: "center", letterSpacing: 1 }}>
      Ingen internettforbindelse — Claude er ikke tilgjengelig
    </div>
  ) : null;

  // --- Routing ---
  if (showOnboarding) return (
    <OnboardingScreen onDone={(newPrefs) => { updateTutorPrefs(newPrefs); setShowOnboarding(false); }} />
  );

  if (bankScreen === "bank") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <BankScreen words={words} grammarWords={grammarWords} onGoOrdbanken={() => setBankScreen("ordbanken")} onGoGrammatikk={() => setBankScreen("grammatikkbanken")} onBack={() => setBankScreen(null)} {...navProps} />
    </>
  );

  if (bankScreen === "ordbanken") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <WordsScreen words={words} setWords={setWords} onBack={() => setBankScreen("bank")} onClearWords={clearVocabBank} {...navProps} />
    </>
  );

  if (bankScreen === "grammatikkbanken") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <GrammatikkbankenScreen speak={speak} grammarWords={grammarWords} setGrammarWords={setGrammarWords} onBack={() => setBankScreen("bank")} onClearGrammar={clearGrammarBank} {...navProps} />
    </>
  );

  if (screen === "dagens-glose") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <DagensExerciseScreen title="Dagens fem gloser" icon="◆" phase={dagensPhase} topic={null} dailyWords={dagensWords} queue={dagensQueue} card={dagensCard} input={dagensInput} setInput={setDagensInput} checked={dagensChecked} result={dagensResult} stats={dagensStats} history={dagensHistory} onStartExercise={startDagensTestPhase1} onSubmit={submitDagens} onNext={nextDagens} onBack={backToHub} speak={speak} exerciseRounds={exerciseRounds} pointsInfo={dagensPointsInfo} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} onSkipWord={skipDagensWord} tutorPrefs={tutorPrefs} {...navProps} />
    </>
  );

  if (screen === "glose") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <QuizExerciseScreen title="Gloseøvelse" onRetryScore={scoreGlose} requeue="later" icon="◈" emptyMsg="Ingen ord i ordbanken ennå. Gjør «Dagens fem gloser» for å lære dine første ord." queue={gloseQueue} card={gloseCard} input={gloseInput} setInput={setGloseInput} checked={gloseChecked} result={gloseResult} stats={gloseStats} history={gloseHistory} options={gloseOptions} mode={gloseMode} onSubmit={submitGlose} onNext={nextGlose} onBack={backToHub} speak={speak} speaking={speaking} pointsInfo={glosePointsInfo} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} isOnline={isOnline} tutorPrefs={tutorPrefs} {...navProps} />
    </>
  );

  if (screen === "dagens-grammatikk") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      {grammarTopic ? (
        <DagensExerciseScreen title="Daglig grammatikk" icon="◑" phase={grammarPhase} topic={grammarTopic} dailyWords={grammarTopic?.pairs || []} queue={grammarQueue} card={grammarCard} input={grammarInput} setInput={setGrammarInput} checked={grammarChecked} result={grammarResult} stats={grammarStats} history={grammarHistory} onStartExercise={startGrammarExercise} onSubmit={submitGrammar} onNext={nextGrammar} onBack={backToHub} speak={speak} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} tutorPrefs={tutorPrefs} {...navProps} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 66 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)", background: "var(--surface-solid)" }}>
            <button onClick={backToHub} style={{ background: "none", border: "none", color: "var(--cream)", fontSize: "var(--ex-small-size)", minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>← Tilbake</button>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, letterSpacing: 2 }}><span style={{ color: "var(--cream)" }}>◑</span> Daglig grammatikk</div>
            <div style={{ width: 60 }} />
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center", gap: 16 }}>
            <div style={{ fontSize: 40 }}>🎓</div>
            <div style={{ fontSize: 20, color: "var(--cream)", fontStyle: "italic" }}>Alle grammatikktemaer fullført!</div>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.8 }}>Du har lært all grammatikken som er tilgjengelig nå.<br />Bruk Grammatikkøvelse for å repetere.</div>
          </div>
          <BottomNav {...navProps} />
        </div>
      )}
    </>
  );

  if (screen === "grammatikk-ovelse") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <QuizExerciseScreen title="Grammatikkøvelse" onRetryScore={scoreGramOv} requeue={requeuesWrong("grammatikk-ovelse") ? "end" : "none"} checkOptions={GRAMMAR_CHECK} icon="◐" emptyMsg="Ingen grammatikk lært ennå. Gjør Daglig grammatikk for å låse opp." queue={gramOvQueue} card={gramOvCard} input={gramOvInput} setInput={setGramOvInput} checked={gramOvChecked} result={gramOvResult} stats={gramOvStats} history={gramOvHistory} options={gramOvOptions} mode={gramOvMode} onSubmit={submitGramOvelse} onNext={nextGramOvelse} onBack={backToHub} speak={speak} speaking={speaking} pointsInfo={gramOvPointsInfo} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} isOnline={isOnline} tutorPrefs={tutorPrefs} {...navProps} />
    </>
  );

  if (screen === "ordoversettelse") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <TranslationExerciseScreen title="Ordoversettelse" retryOnce icon={<TranslateIcon />} emptyMsg="Ingen ord i ordbanken ennå. Gjør «Dagens fem gloser» for å lære dine første ord." words={gloseWords} setWords={setWords} onBack={backToHub} speak={speak} speaking={speaking} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} {...navProps} />
    </>
  );

  if (screen === "flervalg") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <MultipleChoiceOnlyScreen title="Flervalg" icon={<MultiChoiceIcon />} emptyMsg="Ingen ord i ordbanken ennå. Gjør «Dagens fem gloser» for å lære dine første ord." words={gloseWords} setWords={setWords} onBack={backToHub} onFinish={backToHub} speak={speak} speaking={speaking} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} {...navProps} />
    </>
  );

  if (screen === "si-ordet") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <SayWordScreen words={gloseWords} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
    </>
  );

  if (screen === "oversett-grammatikken") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <TranslationExerciseScreen title="Oversett grammatikken" answerKind="grammar" icon={<TranslateIcon />} emptyMsg="Ingen grammatikk lært ennå. Gjør Daglig grammatikk for å låse opp." words={gramWords} setWords={setGrammarWords} onBack={backToHub} speak={speak} speaking={speaking} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} {...navProps} />
    </>
  );

  if (screen === "grammatikk-flervalg") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <MultipleChoiceOnlyScreen title="Grammatikkflervalg" answerKind="grammar" minWords={3} tooFewMsg={`Du trenger minst 3 grammatikkord. Nå har du ${gramWords.length}. Gjør Daglig grammatikk for å få flere.`} requeueWrong={requeuesWrong("grammatikk-flervalg")} icon={<MultiChoiceIcon />} emptyMsg="Ingen grammatikk lært ennå. Gjør Daglig grammatikk for å låse opp." words={gramWords} setWords={setGrammarWords} onBack={backToHub} onFinish={backToHub} speak={speak} speaking={speaking} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} {...navProps} />
    </>
  );

  if (screen === "oversett-setningen") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <SentenceTranslationScreen words={gloseWords} grammarWords={gramWords} isOnline={isOnline} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
    </>
  );

  if (screen === "si-setningen") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <SaySentenceScreen words={gloseWords} grammarWords={gramWords} isOnline={isOnline} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
    </>
  );

  if (screen === "generert-flervalg") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <GenerertFlervalgScreen words={gloseWords} grammarWords={gramWords} isOnline={isOnline} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
    </>
  );

  if (screen === "dagens-rettelse") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <DagensRettelseScreen words={gloseWords} setWords={setWords} worstWords={loadWorstWords(5, 10)} onBack={backToHub} speak={speak} speaking={speaking} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} {...navProps} />
    </>
  );

  if (screen === "artikkel-ovelse") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <ArticleExerciseScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} speaking={speaking} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} {...navProps} />
    </>
  );

  if (screen === "bøying-ovelse") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <ConjugationExerciseScreen words={gloseWords} grammarWords={gramWords} setWords={setWords} onBack={backToHub} speak={speak} speaking={speaking} autoPlay={autoPlay} onToggleAutoPlay={toggleAutoPlay} isOnline={isOnline} {...navProps} />
    </>
  );

  if (screen === "for-naa-senere") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <TenseListenScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} />
    </>
  );

  if (screen === "en-eller-flere") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <NounNumberScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} />
    </>
  );

  if (screen === "skjedde-det") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <NegationScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} />
    </>
  );

  if (screen === "boyningstabell") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <BoyningsTabellScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} {...navProps} />
    </>
  );

  if (screen === "grammatikk-teori") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <GrammatikkTeoriScreen onBack={backToHub} tutorPrefs={tutorPrefs} isOnline={isOnline} {...navProps} />
    </>
  );

  if (screen === "memory-match") return (
    <MemoryMatchScreen words={[...gloseWords, ...gramWords]} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
  );

  if (screen === "tidspress") return (
    <TidspressScreen words={[...gloseWords, ...gramWords]} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
  );

  if (screen === "lyttedetektiv") return (
    <LyttedetektivScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} speaking={speaking} isOnline={isOnline} {...navProps} />
  );

  if (screen === "tour-kommentar") return (
    <TourKommentarScreen key={oktTour ? "okt" : "hub"} short={oktTour} words={gloseWords} setWords={setWords} isOnline={isOnline} onBack={backToHub} {...navProps} />
  );

  if (screen === "tour-prove") return (
    <TourProveScreen words={gloseWords} setWords={setWords} isOnline={isOnline} onBack={backToHub} {...navProps} />
  );

  if (screen === "bygg-setningen") return (
    <ByggSetningenScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} speaking={speaking} isOnline={isOnline} {...navProps} />
  );

  if (screen === "kommentator") return (
    <KommentatorScreen words={words} grammarWords={grammarWords} onBack={backToHub} speak={speak} {...navProps} />
  );

  if (screen === "egen-setning") return (
    <EgenSetningScreen words={gloseWords} grammarWords={gramWords} isOnline={isOnline} onBack={backToHub} speak={speak} {...navProps} />
  );

  if (screen === "lydbiter") return (
    <LydbiterScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} {...navProps} />
  );

  if (screen === "galgespill") return (
    <GalgespillScreen words={gloseWords} onBack={backToHub} speak={speak} onGameComplete={maybeTouchStreak} {...navProps} />
  );
  if (screen === "lyttejakt") return (
    <LyttejaktScreen words={gloseWords} onBack={backToHub} speak={speak} speaking={speaking} onGameComplete={maybeTouchStreak} {...navProps} />
  );
  if (screen === "hor-tallet") return (
    <HorTalletScreen onBack={backToHub} speak={speak} speaking={speaking} onGameComplete={maybeTouchStreak} {...navProps} />
  );
  if (screen === "tour-spurt") return (
    <TourSpurtScreen words={words} onBack={backToHub} speak={speak} speaking={speaking} onGameComplete={maybeTouchStreak} {...navProps} />
  );

  if (screen === "kategorisortering") return (
    <KategorisorteringScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
  );

  if (screen === "tom-hodet") return (
    <TomHodetScreen words={words} onBack={backToHub} speak={speak} {...navProps} />
  );

  if (screen === "ordstokken") return (
    <OrdstokkenScreen words={gloseWords} grammarWords={gramWords} onBack={backToHub} speak={speak} speaking={speaking} {...navProps} />
  );

  if (screen === "rollespill") return (
    <RollespillScreen words={words} onBack={() => setScreen("snakk")} speak={speak} screen={screen} showWords={showWords} onNav={handleNav} onGameComplete={maybeTouchStreak} />
  );

  if (screen === "intervju") return (
    <InterviewScreen key={oktIntervju ? "okt" : "hub"} initialView={oktIntervju ? "practice" : "hub"} onBack={() => setScreen(oktIntervju ? "home" : "snakk")} onComplete={maybeTouchStreak} {...navProps} />
  );

  if (screen === "kryssord") return (
    <KryssordScreen words={gloseWords} onBack={backToHub} isOnline={isOnline} speak={speak} screen={screen} showWords={showWords} onNav={handleNav} onGameComplete={maybeTouchStreak} />
  );

  if (screen === "historiediktat") return (
    <HistoriediktatScreen words={gloseWords} onBack={backToHub} speak={speak} isOnline={isOnline} screen={screen} showWords={showWords} onNav={handleNav} onGameComplete={maybeTouchStreak} />
  );

  if (screen === "sudoku") return (
    <SudokuScreen onBack={backToHub} speak={speak} screen={screen} showWords={showWords} onNav={handleNav} onGameComplete={maybeTouchStreak} />
  );

  if (screen === "voice") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <VoiceScreen onBack={() => setScreen("snakk")} {...navProps} />
    </>
  );

  if (screen === "chat") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <ChatScreen mode={mode} words={words} setWords={setWords} isOnline={isOnline} speak={speak} speaking={speaking} sessionMsgs={sessionMsgs} setSessionMsgs={setSessionMsgs} onBack={() => setScreen("snakk")} onShowWords={() => setBankScreen("bank")} tutorPrefs={tutorPrefs} {...navProps} />
    </>
  );

  if (screen === "ovelser") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <OvelserScreen onStart={(id) => { launchSrcRef.current = "ovelser"; startMode(id); }} okt={langId === "fr" ? okt : null} words={words} grammarWords={grammarWords} gloseGroup={gloseGroup} onGloseGroupChange={saveGloseGroup} gramGroup={gramGroup} onGramGroupChange={saveGramGroup} noWordsMsg={noWordsMsg} onCloseNoWords={() => setNoWordsMsg("")} {...navProps} />
    </>
  );

  if (screen === "snakk") return (
    <>
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <SnakkScreen onStart={startMode} {...navProps} />
    </>
  );

  return (
    <>
      {streakLost > 0 && <StreakTaptModal lostStreak={streakLost} onClose={() => setStreakLost(0)} />}
      {showExitDialog && <ExitDialog phraseIdx={exitPhraseIdx} onStay={() => { setShowExitDialog(false); window.history.pushState({ fransNav: true }, "", window.location.pathname + window.location.search + "#nav"); }} onExit={() => { exitIntentRef.current = true; setShowExitDialog(false); window.history.back(); }} />}
      <HomeScreen okt={langId === "fr" ? okt : null} words={words} setWords={setWords} grammarWords={grammarWords} streak={streak} sessionMsgs={sessionMsgs} onStart={(id) => { launchSrcRef.current = "home"; startMode(id); }} noWordsMsg={noWordsMsg} onCloseNoWords={() => setNoWordsMsg("")} dagensLoading={dagensLoading} isOnline={isOnline} offlineBanner={offlineBanner} onShowWords={() => setBankScreen("bank")} onProfileSave={p => { setExerciseRounds(p.exerciseRounds || 5); setAutoPlay(p.autoPlay ?? false); }} tutorPrefs={tutorPrefs} onTutorPrefsChange={updateTutorPrefs} langId={langId} onLangChange={setLang} {...navProps} />
    </>
  );
}
