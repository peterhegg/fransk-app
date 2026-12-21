// Load simulation: what does the daily plan ask of a learner over many days?
//
// The scheduling itself is the app's real code: which words are due (getDue), points,
// mastery and the next review (applyAnswerToWord), the five new words of the day
// (getTodaysGloseWords, getActiveGoal, needsNewVocab), the plan of Dagens økt (planSession,
// DUE_MAX) and the free word exercise (selectExerciseWords). The small queue loops that live
// inside App.jsx (a wrong card returns three cards later; Dagens gloser runs new words one way
// and then ten words the other way) are copied here, because they are not exported.
//
// The caller owns the clock and the dice: `setNow(ms)` must move Date.now(), and Math.random
// should be seeded, so a run can be repeated. See load-simulation.test.js.
import {
  getDue, applyAnswerToWord, incrementAnswerCount, getTodaysGloseWords, getActiveGoal, loadGoalOrder,
  needsNewVocab, selectExerciseWords, shuffle,
} from "../utils.jsx";
import { planSession, DUE_MAX, STEP_DEFS } from "../habit/dagensOkt.js";
import { SR_INTERVALS, MASTERY_POINTS } from "../constants.js";

export const DAY = 86400000;
// The app's own yardstick: 40 answers are "about 10 minutes" (habit/streak.js).
export const SECONDS_PER_ANSWER = 15;
const SECONDS_PER_NEW_WORD = 15;      // reading a new word before the test
const GENERATED_BATCH = 10;           // stand-in for the AI call that tops up a word list
const stepMinutes = (id) => STEP_DEFS.find(s => s.id === id).minutes;

const isMastered = (w) => (w.points || 0) >= MASTERY_POINTS;
const key = (w) => w.id ?? w.fr;

// One exercise queue as the app runs it: a wrong card comes back three cards later,
// until every card has been answered right once.
function runQueue(cards, answer) {
  let queue = [...cards];
  let answers = 0;
  while (queue.length) {
    const [card, ...rest] = queue;
    answers++;
    if (answer(card)) { queue = rest; continue; }
    const at = Math.min(3, rest.length);
    queue = [...rest.slice(0, at), card, ...rest.slice(at)];
  }
  return answers;
}

// opts:
//   days, accuracy (0–1), skipEvery (5 = every fifth day is skipped, 0 = never)
//   masteredAccuracy: share right on mastered words (default: the same as accuracy)
//   startWords: word bank on day 1 (default empty)
//   extraRounds: free "Gloseøvelse" rounds of 20 cards on top of Dagens økt, per active day
//   ai: true = a finished word list is topped up, as the app does online
//   whatIf: changes that exist only here, to try a proposal before anyone builds it
//     learningFirst: words still being learned go before mastered words in the repetition step
//     masteredPauseDays: a mastered word rests this many days (today: 20–40 answers)
//     dueMax: cards in the repetition step (today: DUE_MAX)
//     newPerDay: new words per session (today: 5)
//     softLapse: a wrong answer moves a word two steps down the interval ladder (today: to the bottom)
//     extraIntervals: longer steps after the last one, e.g. [64, 128] days (today: 32 is the longest)
//     pauseNewAbove: no new words on a day when more words than this wait for repetition;
//       the time goes to a double repetition step instead
export function simulate(opts, { setNow, startMs }) {
  const { days = 200, accuracy = 0.8, masteredAccuracy = accuracy, skipEvery = 5, startWords = [], extraRounds = 0, ai = true, whatIf = {} } = opts;
  const dueMax = whatIf.dueMax || DUE_MAX;
  let words = startWords.map(w => ({ ...w }));
  let generated = [];
  let nextId = 1 + words.reduce((m, w) => Math.max(m, Number(w.id) || 0), 0);
  let madeUp = 0;
  const log = [];
  let staticRanOutDay = null;
  let noNewWordsDays = 0;
  let lostMastery = 0;

  // What-if only: another interval ladder for words that are still being learned.
  const ladder = [...SR_INTERVALS, ...(whatIf.extraIntervals || [])];
  const reschedule = (before, after, ok, now) => {
    if ((!whatIf.softLapse && !whatIf.extraIntervals) || isMastered(before) || isMastered(after)) return after;
    const prev = before._simLevel ?? before.level ?? 0;
    const step = ok ? Math.min(prev + 1, ladder.length - 1) : whatIf.softLapse ? Math.max(0, prev - 2) : 0;
    return { ...after, level: Math.min(step, SR_INTERVALS.length - 1), _simLevel: step, nextReview: now + ladder[step] * DAY };
  };
  const right = (w) => Math.random() < (w && isMastered(w) ? masteredAccuracy : accuracy);
  const lastSeen = new Map();
  const patch = (id, fn) => { words = words.map(w => (key(w) === id ? fn(w) : w)); };

  for (let day = 1; day <= days; day++) {
    const now = startMs + (day - 1) * DAY + 18 * 3600000; // every day at 18:00
    setNow(now);

    // A mastered word that rests for days instead of answers (what-if only).
    const resting = (w) => whatIf.masteredPauseDays && isMastered(w) && now < (w._simMasteredAt || 0) + whatIf.masteredPauseDays * DAY;
    const due = getDue(words).filter(w => !resting(w));
    const dueLearning = due.filter(w => !isMastered(w));
    const entry = {
      day, active: false, bank: words.length,
      due: due.length, dueLearning: dueLearning.length, dueMastered: due.length - dueLearning.length,
      oldestLearningDays: dueLearning.length ? Math.round(Math.max(...dueLearning.map(w => (now - w.nextReview) / DAY))) : 0,
      reviewed: 0, reviewedMastered: 0, newWords: 0, answers: 0, minutes: 0, mastered: 0,
    };

    const active = !(skipEvery && day % skipEvery === 0);
    if (active) {
      entry.active = true;
      // One graded answer on a bank word, scored by the app's own rules.
      const score = (id) => {
        const ok = right(words.find(w => key(w) === id));
        const gc = incrementAnswerCount();
        patch(id, w => {
          const u = reschedule(w, applyAnswerToWord(w, ok ? "correct" : "wrong", gc), ok, now);
          if (isMastered(w) && !isMastered(u)) lostMastery++;
          return isMastered(u) ? { ...u, _simMasteredAt: now } : u;
        });
        lastSeen.set(id, day);
        return ok;
      };

      const pauseNew = whatIf.pauseNewAbove != null && dueLearning.length > whatIf.pauseNewAbove;
      const plan = planSession({ dueCount: due.length, dagensDone: pauseNew, hasWords: words.length > 0 });
      let seconds = 0;

      if (plan.includes("due")) {
        // App.jsx startGloseDue: due words, oldest review date first, capped.
        const order = whatIf.learningFirst
          ? [...due].sort((x, y) => (isMastered(x) - isMastered(y)) || ((x.nextReview || 0) - (y.nextReview || 0)))
          : [...due].sort((x, y) => (x.nextReview || 0) - (y.nextReview || 0));
        const cards = order.slice(0, pauseNew ? dueMax * 2 : dueMax);
        entry.reviewed = cards.length;
        entry.reviewedMastered = cards.filter(isMastered).length;
        const n = runQueue(shuffle(cards), c => score(key(c)));
        entry.answers += n; seconds += n * SECONDS_PER_ANSWER;
      }

      if (plan.includes("glose")) {
        const goalId = getActiveGoal(words, loadGoalOrder()).id;
        if (needsNewVocab(words, generated, goalId)) {
          if (staticRanOutDay == null) staticRanOutDay = day;
          if (ai) {
            generated = [...generated, ...Array.from({ length: GENERATED_BATCH }, () => {
              madeUp++;
              return { fr: `mot${madeUp}`, no: `ord${madeUp}`, p: "", goal: goalId };
            })];
          }
        }
        const fresh = (getTodaysGloseWords(words, generated, goalId).words || []).slice(0, whatIf.newPerDay || 5);
        entry.newWords = fresh.length;
        if (!fresh.length) noNewWordsDays++;
        if (fresh.length) {
          seconds += fresh.length * SECONDS_PER_NEW_WORD;
          // App.jsx submitDagens, round 1: a new word enters the bank on its first right answer.
          const n1 = runQueue(shuffle(fresh), card => {
            const inBank = words.find(w => w.fr === card.fr);
            if (inBank) return score(key(inBank));
            const ok = right();
            incrementAnswerCount();
            if (ok) {
              const id = nextId++;
              words = [...words, { id, fr: card.fr, no: card.no, level: 1, nextReview: now + SR_INTERVALS[1] * DAY, added: now, points: 1, goal: goalId }];
              lastSeen.set(id, day);
            }
            return ok;
          });
          // Round 2: the new words and five other bank words, the other way round.
          const fill = shuffle(words.filter(w => !fresh.some(d => d.fr === w.fr))).slice(0, 5);
          const all = [...words.filter(w => fresh.some(d => d.fr === w.fr)), ...fill];
          const n2 = runQueue(shuffle(all), c => score(key(c)));
          entry.answers += n1 + n2; seconds += (n1 + n2) * SECONDS_PER_ANSWER;
        }
      } else noNewWordsDays++;
      if (plan.includes("say")) seconds += stepMinutes("say") * 60;
      if (plan.includes("listen")) seconds += stepMinutes("listen") * 60;

      // Free practice on top of Dagens økt: "Gloseøvelse", 20 cards picked by the app.
      for (let r = 0; r < extraRounds && words.length; r++) {
        const n = runQueue(selectExerciseWords(words), c => score(key(c)));
        entry.answers += n; seconds += n * SECONDS_PER_ANSWER;
      }
      entry.minutes = seconds / 60;
    }
    entry.mastered = words.filter(isMastered).length;
    log.push(entry);
  }

  const end = startMs + days * DAY;
  const learning = words.filter(w => !isMastered(w));
  const overdue = (n) => learning.filter(w => end - w.nextReview > n * DAY).length;
  const unseen = (n) => words.filter(w => days - (lastSeen.get(key(w)) || 0) > n).length;
  return {
    opts, log, words,
    staticRanOutDay, noNewWordsDays,
    end: { bank: words.length, mastered: words.length - learning.length, overdue7: overdue(7), overdue30: overdue(30), unseen60: unseen(60), lostMastery },
  };
}

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const max = (xs) => (xs.length ? Math.max(...xs) : 0);
const r1 = (n) => Math.round(n * 10) / 10;

// Numbers for one run, in four equal parts of the period, so a trend shows.
export function summarize(run, parts = 4) {
  const size = Math.ceil(run.log.length / parts);
  const windows = Array.from({ length: parts }, (_, i) => run.log.slice(i * size, (i + 1) * size)).filter(w => w.length).map(w => {
    const act = w.filter(e => e.active);
    return {
      days: `${w[0].day}–${w.at(-1).day}`,
      due: r1(avg(w.map(e => e.due))), dueMax: max(w.map(e => e.due)),
      dueLearning: r1(avg(w.map(e => e.dueLearning))), dueMastered: r1(avg(w.map(e => e.dueMastered))),
      reviewedMasteredShare: Math.round(100 * avg(act.filter(e => e.reviewed).map(e => e.reviewedMastered / e.reviewed))),
      oldestLearningDays: max(w.map(e => e.oldestLearningDays)),
      newWords: r1(avg(act.map(e => e.newWords))),
      minutes: r1(avg(act.map(e => e.minutes))), minutesMax: r1(max(act.map(e => e.minutes))),
      over15: Math.round(100 * avg(act.map(e => (e.minutes > 15 ? 1 : 0)))),
      answers: Math.round(avg(act.map(e => e.answers))),
      bank: w.at(-1).bank, mastered: w.at(-1).mastered,
    };
  });
  return { windows, staticRanOutDay: run.staticRanOutDay, noNewWordsDays: run.noNewWordsDays, end: run.end };
}

// "✓ fr = no (lyd) [pts:N] [goal:x] [cat:y]" lines from the app's own text export.
// The export has no review dates, so they are assumed: a word being learned is spread over its
// interval, a mastered word carries an old review date and is ready for its re-test, which is
// what the app's own rules lead to.
export function parseBank(text, now) {
  const out = [];
  for (const line of String(text || "").split("\n")) {
    const m = line.match(/^\S+\s+(.+?) = (.+?) \((.*?)\) \[pts:([\d.]+)\] \[goal:([\w-]+)\]/);
    if (!m) continue;
    const points = Number(m[4]);
    const mastered = points >= MASTERY_POINTS;
    const level = Math.min(SR_INTERVALS.length - 1, Math.round(points / 4));
    out.push({
      id: out.length + 1, fr: m[1], no: m[2], phonetic: m[3], points, goal: m[5], level,
      nextReview: mastered ? now - Math.floor(Math.random() * 120) * DAY : now + Math.floor((Math.random() - 0.3) * SR_INTERVALS[level] * DAY),
      ...(mastered ? { masteredRound: 0, retestRound: Math.floor(Math.random() * 40) } : {}),
    });
  }
  return out;
}

export function formatRun(title, s) {
  const head = "| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |";
  const sep = "|---|---|---|---|---|---|---|---|---|---|---|";
  const rows = s.windows.map(w => `| ${w.days} | ${w.due} / ${w.dueMax} | ${w.dueLearning} | ${w.dueMastered} | ${w.reviewedMasteredShare} % | ${w.oldestLearningDays} | ${w.newWords} | ${w.minutes} / ${w.minutesMax} | ${w.over15} % | ${w.bank} | ${w.mastered} |`);
  const tail = `Slutt: ${s.end.bank} ord, ${s.end.mastered} mestret. Ord under læring som har ventet over 7 dager: ${s.end.overdue7}, over 30 dager: ${s.end.overdue30}. Ord som ikke er spurt om på 60 dager: ${s.end.unseen60}. Ordlisten i appen tok slutt dag ${s.staticRanOutDay ?? "–"}. Økter uten nye ord: ${s.noNewWordsDays}.`;
  return [`### ${title}`, "", head, sep, ...rows, "", tail, ""].join("\n");
}

// One line per run: where it stands after the last day.
export const SUMMARY_HEAD = [
  "| Kjøring | Ord i banken | Venter på repetisjon siste dag | Ventet over 30 dager | Ikke spurt om på 60 dager | Minutter per økt (snitt / topp) | Nye ord per økt | Mestret | Mistet mestring |",
  "|---|---|---|---|---|---|---|---|---|",
].join("\n");
export function formatRow(title, run) {
  const act = run.log.filter(e => e.active);
  const last = run.log.at(-1);
  return `| ${title} | ${run.end.bank} | ${last.due} | ${run.end.overdue30} | ${run.end.unseen60} | ${r1(avg(act.map(e => e.minutes)))} / ${r1(max(act.map(e => e.minutes)))} | ${r1(avg(act.map(e => e.newWords)))} | ${run.end.mastered} | ${run.end.lostMastery} |`;
}
