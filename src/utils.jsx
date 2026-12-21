import { runPhoneticMigration, runGrammarFixMigration } from "./phonetic-migration.js";
import { tutorName } from "./hooks/useTutorPrefs.js";
import { nextWordId, repairDuplicateIds } from "./wordbank/ids.js";
import { runParenRepair } from "./wordbank/paren-repair.js";
import {
  SR_INTERVALS, WORDS_KEY, GRAMMAR_WORDS_KEY, GRAMMAR_PROGRESS_KEY,
  STREAK_KEY, BEST_STREAK_KEY, DAGENS_GLOSE_KEY,
  MASTERY_POINTS, MASTERY_PAUSE_MIN, MASTERY_PAUSE_MAX, ANSWER_COUNT_KEY,
  GENERATED_VOCAB_KEY,
  gold, brd,
} from "./constants.js";
import {
  VOCAB_LIST, STATIC_VOCAB, GRAMMAR_TOPICS, VOCAB_GOALS, VOCAB_CAT_MAP,
} from "./content.js";
import { getActiveLang } from "./languages/index.js";
import { applyStreakTouch, lostStreak, streakGoalMet, STREAK_ANSWERS } from "./habit/streak.js";
import { sessionDoneToday } from "./habit/dagensOkt.js";
import { recordAidAnswer } from "./memory-aid/index.js";

// --- Goal helpers ---
export function getOrderedGoals(customOrder) {
  if (!customOrder) return VOCAB_GOALS;
  const ordered = customOrder.map(id => VOCAB_GOALS.find(g => g.id === id)).filter(Boolean);
  const missing = VOCAB_GOALS.filter(g => !customOrder.includes(g.id));
  return [...ordered, ...missing];
}

export function getWordCountByGoal(words) {
  const counts = {};
  for (const w of words) {
    const g = w.goal || "core";
    counts[g] = (counts[g] || 0) + 1;
  }
  return counts;
}

export function getActiveGoal(words, goalOrder) {
  const ordered = getOrderedGoals(goalOrder);
  const counts = getWordCountByGoal(words);
  const idx = ordered.findIndex(g => (counts[g.id] || 0) < g.target);
  return ordered[idx === -1 ? ordered.length - 1 : idx] || ordered[0];
}

// --- Text helpers ---
// Typographic apostrophes (iOS smart punctuation types U+2019) become a plain '.
function foldApostrophes(s) {
  return s.replace(/[\u2018\u2019\u02BC]/g, "'");
}

// Lenient comparison: ignores case, accents, spacing and apostrophe style;
// the œ ligature (hard to type) matches "oe".
export function normalizeAnswer(s) {
  return foldApostrophes(s.trim().toLowerCase()).replace(/\u0153/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}

function stripParticles(s) {
  return s.replace(/^(a |le |la |les |l'|l |un |une |en |et |de |du |des )/i, "").trim();
}

function levenshtein(a, b) {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return dp[a.length][b.length];
}

// Accent-sensitive comparison: keeps diacritics (é/è, ä/a) that normalizeAnswer strips.
function normalizeKeepAccents(s) {
  return foldApostrophes(s.trim().toLowerCase()).normalize("NFC").replace(/\s+/g, " ");
}

// Accent slips count as "close" (not "correct") when answering in the target
// language: always for non-French (ä/ö/ü change the word), and for French when
// the profile has strictAccents on.
function accentStrict(reverse) {
  if (!reverse) return false;
  return !getActiveLang().accentsOptional || !!loadUserProfile().strictAccents;
}

// Leading article or subject pronoun of an answer, used by the strict grammar check.
const LEADING_PARTICLE = /^(de la |de l'|l'|j'|(le|la|les|un|une|des|du|der|die|das|ein|eine|je|tu|il|elle|on|nous|vous|ils|elles|ich|er|sie|es|wir|ihr) )/;
function leadingParticle(s) {
  const m = s.match(LEADING_PARTICLE);
  if (!m) return "";
  return m[1] === "j'" ? "je" : m[1].trim();
}

// strictParticles (grammar exercises only, target-language answers): the article or
// person must match too, so "la chat" for "le chat" and "il parle" for "je parle" are wrong.
export function checkQuizAnswer(input, card, reverse = false, { strictParticles = false } = {}) {
  const inp = normalizeAnswer(input);
  const field = reverse ? card.fr : card.no;
  const extraAccepted = reverse ? (card.frAccepted || []) : (card.noAccepted || []);
  let rawVariants = [...field.split(/\s*\/\s*/), ...extraAccepted];
  if (strictParticles && reverse) {
    const lead = leadingParticle(inp);
    rawVariants = rawVariants.filter(v => leadingParticle(normalizeAnswer(v)) === lead);
    if (!rawVariants.length) return "wrong";
  }
  const variants = rawVariants.map(normalizeAnswer);
  const inpStripped = stripParticles(inp);
  let result;
  if (variants.some(v => v === inp) || (inpStripped.length > 1 && variants.some(v => stripParticles(v) === inpStripped))) {
    result = "correct";
  } else {
    const minDist = Math.min(...variants.map(v =>
      Math.min(levenshtein(inp, v), levenshtein(inpStripped, stripParticles(v)))
    ));
    const maxLen = Math.max(...variants.map(v => v.length));
    // Never so lenient that a complete rewrite of a very short word counts as close.
    const threshold = Math.min(Math.max(2, Math.floor(maxLen / 4)), maxLen - 1);
    result = minDist <= threshold ? "close" : "wrong";
  }
  if (result === "correct" && accentStrict(reverse)) {
    const exact = normalizeKeepAccents(input);
    const exactStripped = stripParticles(exact);
    const same = rawVariants.map(normalizeKeepAccents).some(v => v === exact || stripParticles(v) === exactStripped);
    if (!same) return "close";
  }
  return result;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Similar distractors: prefer words with similar-length translations
export function getQuizOptions(card, bank = [], isReverse = false) {
  const targetField = isReverse ? card.fr : card.no;
  const correct = targetField.split(/\s*\/\s*/)[0].trim();
  const correctLen = correct.length;

  const candidates = bank.filter(v => v.no !== card.no && v.fr !== card.fr);
  if (candidates.length === 0) return [correct];

  // One bounded pass: empty fields never become options, and the ranking below
  // covers the whole bank so four distinct options come out whenever they exist.
  const scored = candidates.map(w => {
    const field = String((isReverse ? w.fr : w.no) || "").split(/\s*\/\s*/)[0].trim();
    if (!field) return null;
    const lenDiff = Math.abs(field.length - correctLen);
    return { opt: field, score: lenDiff * 0.6 + Math.random() * Math.max(3, correctLen * 0.4) };
  }).filter(Boolean);
  scored.sort((a, b) => a.score - b.score);

  const distractors = [];
  for (const s of scored) {
    if (distractors.length >= 3) break;
    if (s.opt !== correct && !distractors.includes(s.opt)) distractors.push(s.opt);
  }
  return shuffle([...distractors, correct]);
}

// --- Date ---
// Local calendar date (not UTC), so day boundaries match the user's actual
// midnight instead of flipping at 01:00-02:00 Norwegian time.
export function dateStr(offsetDays = 0) {
  // Calendar arithmetic, not +N*24h: a DST changeover day is 23 or 25 hours long.
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function todayStr() { return dateStr(0); }

// --- Storage ---
// French-only helpers (articles, sentence patterns) — no-op for other
// languages so they can't misfire against non-French vocab.
function stripFrArticle(fr) {
  if (getActiveLang().id !== "fr") return fr;
  return fr.replace(/^(le |la |les |l')/i, "").trim();
}

function stripPhoneticArticle(p) {
  if (getActiveLang().id !== "fr") return p;
  return p.replace(/^(lə |la |læ |l'|l )/i, "").trim();
}

function lookupForms(baseFr) {
  for (const section of Object.values(STATIC_VOCAB)) {
    if (!Array.isArray(section)) continue;
    const match = section.find(e => e.fr === baseFr);
    if (match && match.forms) return match.forms;
  }
  return [];
}

function stripWordTags(field) {
  if (!field) return field;
  return field
    .replace(/\s*\[pts:[\d.]+\]/g, "")
    .replace(/\s*\[goal:[^\]]+\]/g, "")
    .replace(/\s*\[cat:[^\]]+\]/g, "")
    .trim();
}

function migrateWord(w) {
  let result = { ...w };
  // strip tag cruft from no field
  const no = stripWordTags(result.no || "");
  if (no !== result.no) result = { ...result, no };
  // strip article from fr (le/la/les/l')
  const baseFr = stripFrArticle(result.fr || "");
  if (baseFr !== result.fr) {
    result = {
      ...result,
      fr: baseFr,
      phonetic: stripPhoneticArticle(result.phonetic || ""),
    };
  }
  // add forms if missing or empty (re-lookup so stale [] entries get corrected)
  if (!result.forms?.length) {
    result = { ...result, forms: lookupForms(result.fr) };
  }
  return result;
}

const WB_MIGRATION_KEY = "fransk-wb-migration";
const WB_MIGRATION_VERSION = 6;

const LEGACY_CATS_MIGRATION = new Set([
  "Andre ord", "Hilsener", "Tid", "Verden og natur", "Politikk og samfunn",
]);

const SENTENCE_ENTRIES = new Set([
  "Je suis à Paris", "Tu es au café", "Il est au musée",
  "Elle est à la bibliothèque", "Nous sommes à la ville",
  "être-bøying", "je suis",
]);

function isSentenceLike(fr) {
  if (getActiveLang().id !== "fr") return false;
  return /^(Je|Tu|Il|Elle|Nous|Vous|Ils|Elles)\s.+\s/i.test(fr);
}

function runWordBankMigrations(words) {
  // These migrations fix up legacy French vocab data (French articles, sentence
  // entries, VOCAB_CAT_MAP keys are all French words) — never run them for
  // other languages, or they silently corrupt that language's word bank
  // (e.g. injecting the French word "à" into a German word bank).
  if (getActiveLang().id !== "fr") return words;
  const version = parseInt(localStorage.getItem(WB_MIGRATION_KEY) || "0");
  if (version >= WB_MIGRATION_VERSION) return words;

  let result = [...words];

  if (version < 2) {
    // Remove sentence entries, deduplicate by fr (keep highest pts)
    const removed = result.filter(w => SENTENCE_ENTRIES.has(w.fr) || isSentenceLike(w.fr));
    result = result.filter(w => !SENTENCE_ENTRIES.has(w.fr) && !isSentenceLike(w.fr));
    const seen = new Map();
    for (const w of result) {
      const ex = seen.get(w.fr);
      if (!ex || (w.points || 0) > (ex.points || 0)) seen.set(w.fr, w);
    }
    result = [...seen.values()];
    // Add "à" if not present, using max pts from removed sentences
    if (!result.some(w => w.fr === "à")) {
      const pts = Math.max(...removed.map(w => w.points || 0), 0);
      result.push({ id: nextWordId(), fr: "à", no: "til / i / på", phonetic: "a", forms: [], level: 1, nextReview: Date.now() + SR_INTERVALS[1] * 86400000, added: Date.now(), points: pts, goal: "core" });
    }
    saveWords(result);
  }

  if (version < 3) {
    // Fix words with legacy/default category by writing correct cat from VOCAB_CAT_MAP
    result = result.map(w => {
      if (w.catLocked) return w; // category picked by the user is never remapped
      if (!w.cat || !LEGACY_CATS_MIGRATION.has(w.cat)) return w;
      const correct = VOCAB_CAT_MAP[w.fr];
      if (!correct) return { ...w, cat: undefined };
      return { ...w, cat: correct };
    });
    saveWords(result);
  }

  if (version < 4) {
    // Reset explicit cat for words where stored cat conflicts with VOCAB_CAT_MAP
    // (e.g. réponse was wrongly stored as "Vanlige verb")
    result = result.map(w => {
      if (!w.cat || w.catLocked) return w;
      const correct = VOCAB_CAT_MAP[w.fr];
      if (!correct || w.cat === correct) return w;
      return { ...w, cat: correct };
    });
    saveWords(result);
  }

  if (version < 5) {
    const CAT_TO_GOAL = { "Tour de France": "tdf" };
    result = result.map(w => {
      if (w.goal && w.goal !== "core") return w;
      const cat = VOCAB_CAT_MAP[w.fr];
      const correctGoal = cat ? CAT_TO_GOAL[cat] : null;
      if (!correctGoal) return w;
      return { ...w, goal: correctGoal };
    });
    saveWords(result);
  }

  if (version < 6) {
    // Also check stored w.cat for words missing from VOCAB_CAT_MAP (e.g. manually imported)
    const CAT_TO_GOAL = { "Tour de France": "tdf" };
    result = result.map(w => {
      if (w.goal && w.goal !== "core") return w;
      const cat = w.cat || VOCAB_CAT_MAP[w.fr];
      const correctGoal = cat ? CAT_TO_GOAL[cat] : null;
      if (!correctGoal) return w;
      return { ...w, goal: correctGoal };
    });
    saveWords(result);
  }

  try { localStorage.setItem(WB_MIGRATION_KEY, WB_MIGRATION_VERSION.toString()); } catch {}
  return result;
}

// An empty bank has nothing to migrate. Mark the old word bank migrations done so
// they never run on words saved later (a text import on a new device would lose
// sentence entries and user categories, and get "à" added). The phonetic
// migration is left alone on purpose: it should still fix imported old phonetics.
function markWordBankMigrationsDone() {
  if (getActiveLang().id !== "fr") return;
  try { if (!localStorage.getItem(WB_MIGRATION_KEY)) localStorage.setItem(WB_MIGRATION_KEY, String(WB_MIGRATION_VERSION)); } catch {}
}

// One-time copy of the stored value before ids are repaired, never overwritten.
function stashIdRepairBackup(key, raw) {
  try {
    const backupKey = key + "-id-repair-backup";
    if (raw && !localStorage.getItem(backupKey)) localStorage.setItem(backupKey, raw);
  } catch {}
}

// Keep an unparseable value under a side key so a later save of the empty
// fallback can't destroy the only copy of the user's data. The first copy is
// never overwritten; a different later value gets its own timestamped key.
function stashCorrupt(key, raw) {
  if (!raw) return;
  try {
    let stashKey = key + "-corrupt-backup";
    const existing = localStorage.getItem(stashKey);
    if (existing === raw) return;
    if (existing) stashKey += `-${Date.now()}`;
    localStorage.setItem(stashKey, raw);
  } catch (e) {
    console.error(`Could not stash unreadable ${key}`, e);
  }
}

// True when the stored word bank existed but could not be loaded. The caller must
// not auto-save the empty fallback over it.
let wordsLoadFailed = false;
export function didWordsLoadFail() { return wordsLoadFailed; }

export function loadWords() {
  let s;
  try { s = localStorage.getItem(WORDS_KEY); } catch { return []; }
  if (s) {
    // Only unparseable data counts as corrupt. Any other exception (e.g. quota while
    // migrating) leaves the stored value alone: nothing is stashed or flagged.
    let arr;
    try {
      arr = JSON.parse(s);
      if (!Array.isArray(arr)) throw new Error("not-an-array");
    } catch { wordsLoadFailed = true; stashCorrupt(WORDS_KEY, s); return []; }
    try {
      const migrated = arr.map(migrateWord);
      const langId = getActiveLang().id;
      const phoneticDone = runParenRepair(
        runPhoneticMigration(runWordBankMigrations(migrated), { save: saveWords, langId }),
        { langId, wordsKey: WORDS_KEY, raw: s },
      );
      const cleaned = repairDuplicateIds(phoneticDone);
      if (cleaned !== phoneticDone) stashIdRepairBackup(WORDS_KEY, s);
      // Write back only when a migration actually changed something.
      if (JSON.stringify(cleaned) !== s) saveWords(cleaned);
      return cleaned;
    } catch (e) {
      console.error("Word bank migration failed; keeping stored words unchanged", e);
      wordsLoadFailed = true; // never auto-save over a bank that could not be migrated
      return arr.filter(w => w && typeof w === "object");
    }
  }
  try {
    const old = localStorage.getItem("fransk-laering-ord");
    if (old) {
      const arr = JSON.parse(old);
      if (Array.isArray(arr)) return arr.map((w, i) => ({ id: Date.now() + i, fr: w, no: "", phonetic: "", level: 0, nextReview: Date.now(), added: Date.now() }));
    }
  } catch {}
  markWordBankMigrationsDone();
  return [];
}
export function saveWords(w) { try { localStorage.setItem(WORDS_KEY, JSON.stringify(w)); } catch {} }

export function loadGrammarWords() {
  let s = null;
  try {
    s = localStorage.getItem(GRAMMAR_WORDS_KEY);
    if (!s) return [];
    const arr = JSON.parse(s);
    const fixed = repairDuplicateIds(arr);
    if (fixed !== arr) { stashIdRepairBackup(GRAMMAR_WORDS_KEY, s); saveGrammarWords(fixed); }
    return runGrammarFixMigration(fixed, { save: saveGrammarWords, langId: getActiveLang().id });
  } catch { stashCorrupt(GRAMMAR_WORDS_KEY, s); return []; }
}
export function saveGrammarWords(w) { try { localStorage.setItem(GRAMMAR_WORDS_KEY, JSON.stringify(w)); } catch {} }

export function loadGrammarProgress() {
  try { const s = localStorage.getItem(GRAMMAR_PROGRESS_KEY); return s ? JSON.parse(s) : []; } catch { return []; }
}
export function saveGrammarProgress(arr) { try { localStorage.setItem(GRAMMAR_PROGRESS_KEY, JSON.stringify(arr)); } catch {} }

export function loadStreak() {
  try { const s = localStorage.getItem(STREAK_KEY); const v = s ? JSON.parse(s) : null; return v && typeof v === "object" ? v : { current: 0, lastDate: null, startDate: null }; }
  catch { return { current: 0, lastDate: null, startDate: null }; }
}
export function loadBestStreak() {
  try { const s = localStorage.getItem(BEST_STREAK_KEY); const v = s ? JSON.parse(s) : null; return v && typeof v === "object" ? v : { days: 0, startDate: null, endDate: null }; }
  catch { return { days: 0, startDate: null, endDate: null }; }
}
export function checkStreakBroken() {
  return lostStreak(loadStreak(), todayStr());
}

export function touchStreak() {
  const today = todayStr();
  const s = loadStreak();
  if (s.lastDate === today) return s.current;
  const { state, brokenFrom } = applyStreakTouch(s, today);

  // A streak that just broke may have been a record: keep it.
  if (brokenFrom > 0) {
    const best = loadBestStreak();
    if (brokenFrom > best.days) {
      try { localStorage.setItem(BEST_STREAK_KEY, JSON.stringify({ days: brokenFrom, startDate: s.startDate || s.lastDate, endDate: s.lastDate })); } catch {}
    }
  }

  try { localStorage.setItem(STREAK_KEY, JSON.stringify(state)); } catch {}

  const best = loadBestStreak();
  if (state.current > best.days) {
    try { localStorage.setItem(BEST_STREAK_KEY, JSON.stringify({ days: state.current, startDate: state.startDate, endDate: today })); } catch {}
  }

  return state.current;
}

// Registers today as a streak day once the goal is met: Dagens økt finished or the
// answer goal reached. Returns the streak, or null while the goal is not met.
export function touchStreakIfGoalMet() {
  const today = todayStr();
  const entry = loadActivityLog().find(e => e.date === today);
  const met = streakGoalMet({ answers: entry?.answers || 0, sessionDone: sessionDoneToday(today), goal: loadUserProfile().dailyGoal });
  return met ? touchStreak() : null;
}

// --- Global answer counter ---
export function loadAnswerCount() {
  try {
    const n = parseInt(localStorage.getItem(ANSWER_COUNT_KEY) || "0", 10);
    return Number.isFinite(n) ? n : 0;
  } catch { return 0; }
}
export function incrementAnswerCount() {
  const n = loadAnswerCount() + 1;
  try { localStorage.setItem(ANSWER_COUNT_KEY, String(n)); } catch {}
  return n;
}

const ORDMESTER_GOALS_KEY = "ordmester-custom-goals";
export function loadOrdmesterGoals() {
  try {
    const s = localStorage.getItem(ORDMESTER_GOALS_KEY);
    if (!s) return null;
    const arr = JSON.parse(s);
    if (Array.isArray(arr) && arr.length > 0 && arr.every(g => Number.isInteger(g.target) && g.target > 0 && typeof g.reward === "string")) return arr;
  } catch {}
  return null;
}
export function saveOrdmesterGoals(goals) {
  try { localStorage.setItem(ORDMESTER_GOALS_KEY, JSON.stringify(goals)); } catch {}
}
export function resetOrdmesterGoals() {
  try { localStorage.removeItem(ORDMESTER_GOALS_KEY); } catch {}
}

const VOCAB_GOAL_ORDER_KEY = "vocab-goals-order";
export function loadGoalOrder() {
  try { const s = localStorage.getItem(VOCAB_GOAL_ORDER_KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}
export function saveGoalOrder(ids) {
  try { localStorage.setItem(VOCAB_GOAL_ORDER_KEY, JSON.stringify(ids)); } catch {}
}
export function resetGoalOrder() {
  try { localStorage.removeItem(VOCAB_GOAL_ORDER_KEY); } catch {}
}

// --- Points + mastery ---
export function getWordTier(pts) {
  if (pts >= 20) return 5;
  if (pts >= 17) return 4;
  if (pts >= 15) return 3;
  if (pts >= 10) return 2;
  if (pts >= 5) return 1;
  return 0;
}

export function getMasteredCount(words) {
  return words.filter(w => (w.points || 0) >= MASTERY_POINTS).length;
}

export function updateWordPoints(word, result, globalCount, pointsPerCorrect = 1) {
  if (result === "close") return word;
  const correct = result === "correct";
  const pts = Math.min(MASTERY_POINTS, Math.max(0, word.points || 0));
  const wasMastered = pts >= MASTERY_POINTS;
  const newPts = correct
    ? Math.min(MASTERY_POINTS, pts + pointsPerCorrect)
    : Math.max(0, pts - 2);
  let extra = {};

  if (!wasMastered && newPts >= MASTERY_POINTS) {
    const pause = MASTERY_PAUSE_MIN + Math.floor(Math.random() * (MASTERY_PAUSE_MAX - MASTERY_PAUSE_MIN + 1));
    extra = { masteredRound: globalCount, retestRound: globalCount + pause };
  } else if (wasMastered && correct) {
    const pause = MASTERY_PAUSE_MIN + Math.floor(Math.random() * (MASTERY_PAUSE_MAX - MASTERY_PAUSE_MIN + 1));
    extra = { masteredRound: globalCount, retestRound: globalCount + pause };
  } else if (wasMastered && !correct) {
    extra = { masteredRound: null, retestRound: null, _srOverride: { level: 4, nextReview: Date.now() + SR_INTERVALS[4] * 86400000 } };
  }

  return { ...word, points: newPts, ...extra };
}

// Applies one answer to a word: points, mastery state and next review date.
// Used by exercises that don't need the points-popup bookkeeping.
export function applyAnswerToWord(word, result, globalCount) {
  const updated = updateWordPoints(word, result, globalCount);
  const { _srOverride, ...clean } = updated;
  if (_srOverride) return { ...clean, ..._srOverride };
  if (result !== "close" && (clean.points || 0) < MASTERY_POINTS) {
    const { level, nextReview } = scheduleNext(word.level || 0, result === "correct");
    return { ...clean, level, nextReview };
  }
  return clean;
}

export function getDue(words, globalCount) {
  const gc = globalCount ?? loadAnswerCount();
  return words.filter(w => {
    const pts = w.points || 0;
    if (pts >= MASTERY_POINTS) return !w.retestRound || gc >= w.retestRound;
    return w.nextReview <= Date.now();
  });
}

// Selects words for exercises with a biased distribution toward less-learned words.
// Tier A (not learned / low familiarity): points 0–7  → 60%
// Tier B (learned / well-learned):        points 8–17 → 35%
// Tier C (well-learned / mastered):       points ≥18  → 5%
// Falls back to random shuffle if tier A is too small to fill the 60% quota.
export function selectExerciseWords(words, count = 20) {
  if (words.length <= count) return shuffle([...words]);

  // Within each tier, words that are due for review come first.
  const due = new Set(getDue(words).map(w => w.id ?? w.fr));
  const dueFirst = (list) => {
    const shuffled = shuffle(list);
    return [...shuffled.filter(w => due.has(w.id ?? w.fr)), ...shuffled.filter(w => !due.has(w.id ?? w.fr))];
  };
  const tierA = dueFirst(words.filter(w => (w.points || 0) < 8));
  const tierB = dueFirst(words.filter(w => (w.points || 0) >= 8 && (w.points || 0) < 18));
  const tierC = dueFirst(words.filter(w => (w.points || 0) >= 18));

  const target = Math.min(count, words.length);
  const picked = [];
  const used = new Set();

  const take = (pool, n) => {
    for (const w of pool) {
      if (picked.length >= target) break;
      if (n <= 0) break;
      if (!used.has(w.id ?? w.fr)) { picked.push(w); used.add(w.id ?? w.fr); n--; }
    }
  };

  const nA = Math.round(target * 0.60);
  const nC = Math.max(0, Math.round(target * 0.05));
  const nB = target - nA - nC;

  take(tierA, nA);
  take(tierB, nB);
  take(tierC, nC);

  // Fill remaining slots from any tier in priority order
  if (picked.length < target) take(tierA, target);
  if (picked.length < target) take(tierB, target);
  if (picked.length < target) take(tierC, target);

  return shuffle(picked);
}

export function scheduleNext(level, correct) {
  const newLevel = correct ? Math.min((level || 0) + 1, SR_INTERVALS.length - 1) : 0;
  return { level: newLevel, nextReview: Date.now() + SR_INTERVALS[newLevel] * 86400000 };
}

// ─── Mastery count log ───────────────────────────────────────────────────────
const MASTERY_LOG_KEY = "fransk-mastery-log";
const MASTERY_MIDPOINT_KEY = "fransk-mastery-midpoint";

export function loadMasteryLog() {
  try { return JSON.parse(localStorage.getItem(MASTERY_LOG_KEY) || "[]"); } catch { return []; }
}

export function touchMasteryCount(count) {
  try {
    const today = todayStr();
    const log = loadMasteryLog();
    const idx = log.findIndex(e => e.date === today);
    if (idx >= 0) { log[idx] = { date: today, count }; } else { log.push({ date: today, count }); }
    log.sort((a, b) => a.date.localeCompare(b.date));
    localStorage.setItem(MASTERY_LOG_KEY, JSON.stringify(log.slice(-30)));
  } catch {}
}

// ─── Activity log ────────────────────────────────────────────────────────────
const ACTIVITY_LOG_KEY = "fransk-activity-log";

function saveActivityLog(log) {
  try { localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(log.filter(e => e && typeof e.date === "string").sort((a, b) => a.date.localeCompare(b.date)).slice(-90))); } catch {}
}

export function loadActivityLog() {
  try {
    const log = JSON.parse(localStorage.getItem(ACTIVITY_LOG_KEY) || "[]");
    return Array.isArray(log) ? log.filter(e => e && typeof e.date === "string") : [];
  } catch { return []; }
}

function touchDay(update) {
  const log = loadActivityLog();
  const today = todayStr();
  const idx = log.findIndex(e => e.date === today);
  const entry = idx >= 0 ? { ...log[idx] } : { date: today, answers: 0, vocab: 0, grammar: 0, voice: 0 };
  if (idx >= 0) log[idx] = update(entry); else log.push(update(entry));
  saveActivityLog(log);
}

export function logDailyAnswer(type = "vocab") {
  touchDay(e => ({ ...e, answers: (e.answers || 0) + 1, [type]: (e[type] || 0) + 1 }));
}
export function logSentenceAnswer() {
  touchDay(e => ({ ...e, sentences: (e.sentences || 0) + 1 }));
}
export function logVocabSession() {}
export function logGrammarSession() {}
export function logDagligGrammatikk() {
  touchDay(e => ({ ...e, dagligGrammatikk: (e.dagligGrammatikk || 0) + 1 }));
}
// One spoken attempt or one conversation turn. Counts in "Snakk" and in "Svar".
export function logSpeakingAnswer() { logDailyAnswer("voice"); }
// Height and number of a day in the history chart. Writing games count answers
// only as games, so a day with nothing but those would otherwise look empty.
export function activityAmount(day) {
  return day.answers || (day.games || 0) + (day.voice || 0);
}
export function logGameSession(count = 1) {
  touchDay(e => ({ ...e, games: (e.games || 0) + count }));
}

// ─── Today's word answers ────────────────────────────────────────────────────
const TODAYS_ANSWERS_KEY = "fransk-todays-answers";

export function logWordAnswer(fr, no, phonetic, pointsBefore, pointsAfter, result) {
  try {
    const today = todayStr();
    const stored = JSON.parse(localStorage.getItem(TODAYS_ANSWERS_KEY) || "null");
    const entries = stored?.date === today ? stored.entries : [];
    entries.push({ fr, no, phonetic: phonetic || "", pointsBefore: pointsBefore || 0, pointsAfter: pointsAfter || 0, result });
    localStorage.setItem(TODAYS_ANSWERS_KEY, JSON.stringify({ date: today, entries }));
  } catch {}
  if (result === "wrong" || result === "close") logWordError(fr, no, phonetic);
  recordAidAnswer(fr, result); // no-op unless the Huskehjelp prototype is on
}

// ─── Word error history (10-day rolling) ─────────────────────────────────────
const WORD_ERRORS_KEY = "fransk-word-errors";

export function clearWordError(fr) {
  try {
    const store = JSON.parse(localStorage.getItem(WORD_ERRORS_KEY) || "{}");
    if (Object.hasOwn(store, fr)) { delete store[fr]; localStorage.setItem(WORD_ERRORS_KEY, JSON.stringify(store)); }
  } catch {}
}

function logWordError(fr, no, phonetic) {
  try {
    const today = todayStr();
    const store = JSON.parse(localStorage.getItem(WORD_ERRORS_KEY) || "{}");
    const entry = Object.hasOwn(store, fr) ? store[fr] : { fr, no: no || "", phonetic: phonetic || "", errors: {} };
    entry.errors[today] = (entry.errors[today] || 0) + 1;
    // prune keys older than 15 days
    const cutoff = dateStr(-15);
    Object.keys(entry.errors).forEach(d => { if (d < cutoff) delete entry.errors[d]; });
    store[fr] = entry;
    localStorage.setItem(WORD_ERRORS_KEY, JSON.stringify(store));
  } catch {}
}

export function loadWorstWords(n = 5, days = 10) {
  try {
    const store = JSON.parse(localStorage.getItem(WORD_ERRORS_KEY) || "{}");
    const cutoff = dateStr(-days);
    return Object.values(store)
      .map(entry => {
        const total = Object.entries(entry.errors)
          .filter(([d]) => d >= cutoff)
          .reduce((s, [, c]) => s + c, 0);
        return { ...entry, errorCount: total };
      })
      .filter(e => e.errorCount > 0)
      .sort((a, b) => b.errorCount - a.errorCount)
      .slice(0, n);
  } catch { return []; }
}

export function loadTodaysWordAnswers() {
  try {
    const s = JSON.parse(localStorage.getItem(TODAYS_ANSWERS_KEY) || "null");
    return (s?.date === todayStr()) ? (s.entries || []) : [];
  } catch { return []; }
}

// ─── Widget UUID ─────────────────────────────────────────────────────────────
const WIDGET_UUID_KEY = "fransk-widget-uuid";
export function getOrCreateWidgetUUID() {
  let id = null;
  try { id = localStorage.getItem(WIDGET_UUID_KEY); } catch {}
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem(WIDGET_UUID_KEY, id); } catch {}
  }
  return id;
}
// A new secret id for this app: nothing that knew the old one can read its data again.
export function renewWidgetUUID() {
  try { localStorage.removeItem(WIDGET_UUID_KEY); } catch {}
  return getOrCreateWidgetUUID();
}

// ─── User profile ────────────────────────────────────────────────────────────
const USER_PROFILE_KEY = "fransk-user-profile";
const GOAL_MIGRATED_KEY = "fransk-goal-150-migrated";

export const DEFAULT_PROFILE = {
  name: "Peter",
  level: "A1/A2",
  gender: "han",
  teacherName: "Pierre",
  teacherGender: "han",
  dysleksi: true,
  exerciseRounds: 5,
  autoPlay: false,
  dailyGoal: STREAK_ANSWERS,   // ~10 min of answers; was 150 before the habit-loop change
  sentenceGoal: 5,
  pushTime: "20:00",
  readingMode: false,
  strictAccents: false,
  fxAnimation: true,   // answer feedback effects (src/components/frame/effects.js)
  fxSound: true,
  fxVibration: true,
};

export function loadUserProfile() {
  try {
    const s = localStorage.getItem(USER_PROFILE_KEY);
    if (!s) return { ...DEFAULT_PROFILE, teacherName: tutorName() };
    // The tutor name chosen in the tutor picker is the single source of truth.
    const stored = JSON.parse(s);
    const p = { ...DEFAULT_PROFILE, ...stored, teacherName: tutorName() };
    // Old default (150) was unreachable in 10–15 min/day. It is migrated once; after
    // that 150 is a valid choice in the profile picker and must survive loading.
    if (p.dailyGoal === 150 && !localStorage.getItem(GOAL_MIGRATED_KEY)) {
      p.dailyGoal = STREAK_ANSWERS;
      saveUserProfile({ ...stored, dailyGoal: STREAK_ANSWERS });
    }
    try { localStorage.setItem(GOAL_MIGRATED_KEY, "1"); } catch {}
    // A hand-edited null/0/negative goal would make every day count as met.
    if (!(Number(p.dailyGoal) > 0)) p.dailyGoal = STREAK_ANSWERS;
    return p;
  } catch { return { ...DEFAULT_PROFILE }; }
}

export function applyReadingMode(on) {
  document.documentElement.setAttribute("data-reading", on ? "easy" : "off");
}

export function saveUserProfile(profile) {
  try { localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile)); } catch {}
}

export function buildSystemPrompt(profile) {
  const p = { ...DEFAULT_PROFILE, ...profile };
  return getActiveLang().systemPromptFor(p);
}

export function loadGeneratedVocab() {
  try {
    const arr = JSON.parse(localStorage.getItem(GENERATED_VOCAB_KEY) || "[]");
    if (arr.some(e => /^(le |la |les |l')/i.test(e.fr || ""))) {
      localStorage.removeItem(GENERATED_VOCAB_KEY);
      return [];
    }
    return arr;
  } catch { return []; }
}

export function saveGeneratedVocab(words) {
  try { localStorage.setItem(GENERATED_VOCAB_KEY, JSON.stringify(words)); } catch {}
}

// Normalize a French word for comparison: strip leading article, lowercase
// Also expands slash-variants: "grand / grande" → ["grand", "grande"]
function normFr(fr) {
  return (fr || "").replace(/^(le |la |les |l')/i, "").trim().toLowerCase();
}
function buildLearnedSet(wordBank) {
  const set = new Set();
  for (const w of wordBank) {
    const base = normFr(w.fr);
    set.add(base);
    // Expand "grand / grande" → add "grand" and "grande" separately
    if (base.includes("/")) {
      for (const part of base.split("/")) {
        const p = part.trim();
        if (p) set.add(p);
      }
    }
  }
  return set;
}

// --- Today's exercise ---
export function getTodaysGloseWords(words, generatedVocab = [], goalId = "core") {
  const learnedFr = buildLearnedSet(words);
  try {
    const saved = JSON.parse(localStorage.getItem(DAGENS_GLOSE_KEY) || "{}");
    if (saved.date === todayStr() && saved.goal === goalId) {
      const cachedWords = saved.words || [];
      {
        const stillNew = cachedWords.filter(w => !learnedFr.has(normFr(w.fr)));
        if (stillNew.length > 0) {
          if (stillNew.length < cachedWords.length) {
            const updated = { ...saved, words: stillNew };
            localStorage.setItem(DAGENS_GLOSE_KEY, JSON.stringify(updated));
            return updated;
          }
          if (saved.phase1done || saved.phase2done) return saved;
          return saved;
        }
        localStorage.removeItem(DAGENS_GLOSE_KEY);
      }
    }
  } catch {}
  const staticBase = goalId === "core"
    ? [...VOCAB_LIST, ...(STATIC_VOCAB.core || [])]
    : (STATIC_VOCAB[goalId] || []);
  const goalGenerated = generatedVocab.filter(v => (v.goal || "core") === goalId);
  const normalize = v => ({
    ...v,
    fr: normFr(v.fr),
    phonetic: v.phonetic || v.p || "",
  });
  // Deduplicate by normalized fr (keep first occurrence)
  const seen = new Set();
  const allVocab = [...staticBase, ...goalGenerated].map(normalize).filter(v => {
    if (seen.has(v.fr)) return false;
    seen.add(v.fr); return true;
  });
  const newVocab = allVocab.filter(v => !learnedFr.has(v.fr) && !isSentenceLike(v.fr) && !SENTENCE_ENTRIES.has(v.fr));
  const selected = newVocab.slice(0, 5);
  const exercise = { date: todayStr(), goal: goalId, words: selected, phase1done: false, phase2done: false };
  try { localStorage.setItem(DAGENS_GLOSE_KEY, JSON.stringify(exercise)); } catch {}
  return exercise;
}

export function getReplacementGloseWord(words, currentDailyFr = [], generatedVocab = [], goalId = "core") {
  const learnedFr = buildLearnedSet(words);
  for (const fr of currentDailyFr) learnedFr.add(normFr(fr));
  const staticBase = goalId === "core"
    ? [...VOCAB_LIST, ...(STATIC_VOCAB.core || [])]
    : (STATIC_VOCAB[goalId] || []);
  const goalGenerated = generatedVocab.filter(v => (v.goal || "core") === goalId);
  const normalize = v => ({ ...v, fr: normFr(v.fr), phonetic: v.phonetic || v.p || "" });
  const seen = new Set();
  const pool = [...staticBase, ...goalGenerated]
    .map(normalize)
    .filter(v => {
      if (seen.has(v.fr)) return false;
      seen.add(v.fr); return true;
    })
    .filter(v => !learnedFr.has(v.fr) && !isSentenceLike(v.fr) && !SENTENCE_ENTRIES.has(v.fr));
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

export function needsNewVocab(words, generatedVocab = [], goalId = "core") {
  const learnedFr = new Set(words.map(w => w.fr));
  const staticBase = goalId === "core"
    ? [...VOCAB_LIST, ...(STATIC_VOCAB.core || [])]
    : (STATIC_VOCAB[goalId] || []);
  const goalGenerated = generatedVocab.filter(v => (v.goal || "core") === goalId);
  return [...staticBase, ...goalGenerated].filter(v => !learnedFr.has(v.fr)).length < 10;
}

const VERB_FORM_TYPES = new Set(["v","pr","pc","imp","f","c","impv","pp"]);

export function getCurrentGrammarTopic() {
  const completed = loadGrammarProgress();
  return GRAMMAR_TOPICS.find(t => !completed.includes(t.id)) || null;
}

// --- Message parsing ---
export function parseLearnLine(line) {
  const m1 = line.match(/✓ LÆRT:\s*(.+?)\s*=\s*(.+?)\s*\((.+?)\)/);
  if (m1) return { fr: m1[1].trim(), no: m1[2].trim(), phonetic: m1[3].trim() };
  const m2 = line.match(/✓ LÆRT:\s*(.+?)\s*\((.+?)\)/);
  if (m2) return { fr: m2[1].trim(), no: "", phonetic: m2[2].trim() };
  return { fr: line.replace(/✓ LÆRT:\s*/, "").trim(), no: "", phonetic: "" };
}

export function parseInline(text) {
  const parts = [];
  const re = /(\*\*(.+?)\*\*|\*(.+?)\*)/g;
  let last = 0, m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[2]) parts.push(<strong key={m.index}>{m[2]}</strong>);
    else if (m[3]) parts.push(<em key={m.index} style={{ fontStyle: "italic" }}>{m[3]}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function extractSuggestions(text) {
  const m = text.match(/FORSLAG:\s*(.+)/);
  if (!m) return [];
  return m[1].split("|").map(s => s.trim()).filter(Boolean);
}

export function stripSuggestions(text) {
  return text.replace(/\nFORSLAG:.*$/s, "").trimEnd();
}

export function renderMessage(text) {
  return text.split("\n").map((line, i) => {
    if (line.startsWith("✓ LÆRT:")) return <div key={i} style={{ color: "var(--fb-correct)", fontWeight: "bold", margin: "4px 0", fontSize: "var(--ex-body-size)" }}>{parseInline(line)}</div>;
    if (line.startsWith("✗ FEIL:")) return <div key={i} style={{ color: "var(--fb-wrong)", fontWeight: "bold", margin: "4px 0", fontSize: "var(--ex-body-size)" }}>{parseInline(line)}</div>;
    if (line.startsWith("GLOSE:")) return <div key={i} style={{ background: "rgba(200,120,58,0.08)", borderLeft: `3px solid ${gold}`, padding: "6px 10px", margin: "6px 0", borderRadius: "0 8px 8px 0", fontSize: "var(--ex-body-size)" }}>{parseInline(line)}</div>;
    if (line === "---") return <hr key={i} style={{ border: "none", borderTop: `1px solid ${brd}`, margin: "8px 0" }} />;
    return <div key={i} style={{ minHeight: line === "" ? 10 : "auto" }}>{parseInline(line)}</div>;
  });
}
