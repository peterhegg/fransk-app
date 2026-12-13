// Pure logic for Tour-spurt: one stage of 15 mixed tasks (hear a word, pick the Norwegian meaning, hear a Tour number).
// No React, no storage. The tasks are the ones Lyttejakt and Hør tallet use; this file only picks and mixes them.
import { selectExerciseWords } from "../utils.jsx";
import { lyttejaktPool, buildQuestion as buildListenQuestion, shuffled } from "./lyttejaktLogic.js";
import { buildQuestions as buildNumberQuestions, listLevels, validTourNumbers, TOUR_LEVEL, maxDigits } from "./horTalletLogic.js";

export const STAGE_TASKS = 15;          // tasks in a full stage
export const WORD_TASKS = 12;           // of them, word tasks (6 listen + 6 choice) when Tour numbers exist
export const TOUR_MIN_WORDS = 8;        // fewest usable bank words that start a stage
export const PENALTY_SECONDS = 5;       // added to the stage time for every mistake
export const OPTION_COUNT = 4;          // buttons per choice task
export const MODES = ["stage", "easy"]; // «Etappe» (on the clock, record) and «Rolig etappe» (no clock, no record)
export const GAME_ID = "tourspurt";

// «le chat / les chats» → «le chat». The first alternative, article kept (the learner sees what the word looks like).
export const promptText = (raw) => String(raw ?? "").normalize("NFC").split(/\s*\/\s*/)[0].replace(/\s+/g, " ").trim();

// How many tasks of each kind. With Tour numbers: up to 12 word tasks (half listen, half choice) and the rest numbers,
// so a small bank still gives a full stage. Without them: word tasks only, as many as there are words (at most 15).
export function taskCounts(poolSize, hasNumbers) {
  const words = Math.min(hasNumbers ? WORD_TASKS : STAGE_TASKS, Math.max(0, poolSize));
  const listen = Math.ceil(words / 2);
  return { listen, choice: words - listen, number: hasNumbers ? STAGE_TASKS - words : 0 };
}

// The words of the stage: Tour de France words first (weak and due first), then the rest of the bank, never a word twice.
export function pickStageWords(pool, count) {
  const tdf = pool.filter(w => w.goal === "tdf");
  const first = selectExerciseWords(tdf, Math.min(count, tdf.length));
  const used = new Set(first.map(w => w.key));
  const rest = pool.filter(w => !used.has(w.key));
  const more = count > first.length ? selectExerciseWords(rest, Math.min(count - first.length, rest.length)) : [];
  return shuffled([...first, ...more]);
}

// A shuffle where the same kind of task never comes three times in a row (when that is possible).
export function arrangeTypes(types, rng = Math.random) {
  let best = shuffled(types, rng);
  for (let tries = 0; tries < 40; tries++) {
    const ok = best.every((t, i) => i < 2 || !(t === best[i - 1] && t === best[i - 2]));
    if (ok) return best;
    best = shuffled(types, rng);
  }
  return best;
}

// Foreign word → Norwegian: the right meaning and up to 3 other meanings from the bank. Never two equal meanings.
export function choiceQuestion(entry, pool, rng = Math.random) {
  const meaning = entry.meaning.toLowerCase();
  const seen = new Set([meaning]);
  const others = [];
  for (const w of shuffled(pool, rng)) {
    const m = w.meaning.toLowerCase();
    if (w.key === entry.key || seen.has(m)) continue;
    seen.add(m);
    others.push(w);
    if (others.length >= OPTION_COUNT - 1) break;
  }
  if (!others.length) return null;
  const options = shuffled([entry, ...others].map(w => ({ key: w.key, text: w.meaning, correct: w.key === entry.key })), rng);
  const prompt = promptText(entry.fr);
  return { id: entry.key, entry, prompt, meaning: entry.meaning, options };
}

// The stage. `enough` is false under TOUR_MIN_WORDS usable words. Every task is { id, type, q } with type
// «listen» (a Lyttejakt question), «choice» or «number» (a Hør tallet question).
export function buildStage(words, lang, { tourNumbers, ranges = [], rng = Math.random } = {}) {
  const pool = lyttejaktPool(words, lang);
  if (pool.length < TOUR_MIN_WORDS) return { enough: false, available: pool.length, tasks: [], pool };
  const hasNumbers = validTourNumbers(tourNumbers);
  const tourLevel = hasNumbers ? listLevels([], tourNumbers).find(l => l.id === TOUR_LEVEL) : null;
  const counts = taskCounts(pool.length, hasNumbers);
  const picked = pickStageWords(pool, counts.listen + counts.choice);
  const types = arrangeTypes([
    ...Array(counts.listen).fill("listen"), ...Array(counts.choice).fill("choice"), ...Array(counts.number).fill("number"),
  ], rng);
  const numbers = counts.number
    ? buildNumberQuestions(tourLevel, "numbers10", { ranges, rng }).questions
    : [];
  let wordAt = 0;
  let numberAt = 0;
  const tasks = [];
  for (const type of types) {
    if (type === "number") {
      const q = numbers[numberAt++];
      if (q) tasks.push({ id: `number:${q.key}`, type, q });
      continue;
    }
    const entry = picked[wordAt++];
    if (!entry) continue;
    const listen = type === "listen" ? buildListenQuestion(entry, pool, rng) : null;
    const q = listen ?? choiceQuestion(entry, pool, rng);
    if (!q) continue;
    tasks.push({ id: `${listen ? "listen" : "choice"}:${entry.key}`, type: listen ? "listen" : "choice", q });
  }
  return { enough: tasks.length > 0, available: pool.length, tasks, pool, digits: tourLevel ? maxDigits(tourLevel) : 0 };
}

// What a mistake looks like on the result screen: something to hear and its meaning.
export function missedEntry(task) {
  if (task.type === "number") return { key: task.id, kind: "number", value: task.q.value, text: task.q.text, shown: task.q.written ?? task.q.text, meaning: task.q.help };
  if (task.type === "listen") return { key: task.id, kind: "word", text: task.q.text, shown: task.q.shown, meaning: task.q.meaning };
  return { key: task.id, kind: "word", text: task.q.prompt, shown: task.q.prompt, meaning: task.q.meaning };
}

// ── Time, penalty and the ghost rider ──────────────────────────────────────────────────────────────────────────────

// The stage time: seconds on the clock plus the penalty for every mistake.
export const stageTime = (elapsed, mistakes) => Math.max(0, Math.round(elapsed)) + mistakes * PENALTY_SECONDS;

// Only a full stage on the clock counts for the record (a short stage, from a very small bank without Tour numbers, does not).
export const isRated = (mode, taskCount) => mode === "stage" && taskCount === STAGE_TASKS;

// The passing times of a run: one per task, never going back. Anything else is not a ghost.
export function validSplits(splits, count = STAGE_TASKS) {
  return Array.isArray(splits) && splits.length === count
    && splits.every((t, i) => Number.isFinite(t) && t >= 0 && (i === 0 || t >= splits[i - 1]));
}

// How far the ghost has come at `time`: the posts it had passed by then (0 to count).
export const ghostPosts = (splits, time) => (Array.isArray(splits) ? splits.filter(t => t <= time).length : 0);

// Seconds ahead (positive) or behind (negative) the record at the finish line.
export const gapToRecord = (time, previous) => (typeof previous === "number" ? previous - time : null);
