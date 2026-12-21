import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const tts = { speaking: false };
vi.mock("../../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => tts.speaking, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [],
}));

const { retryStage, finalResult } = await import("./useRetryOnce.js");
const { INSTRUCTIONS, instruction, fillLang, FEEDBACK_TEXT, APP_EXIT_PHRASES, ROUND_TEXT, GAME_TEXT, EMPTY_TEXT } = await import("./instructions.js");
const { playFeedback, vibrate, canVibrate, effectPrefs } = await import("./effects.js");
const { DEFAULT_PROFILE, saveUserProfile } = await import("../../utils.jsx");
const { default: ExerciseFrame } = await import("./ExerciseFrame.jsx");
const { default: QuizExerciseScreen } = await import("../QuizExerciseScreen.jsx");
const { default: ExitDialog } = await import("../ExitDialog.jsx");
const { default: TranslationExerciseScreen } = await import("../TranslationExerciseScreen.jsx");
const { default: MultipleChoiceOnlyScreen } = await import("../MultipleChoiceOnlyScreen.jsx");
const { submitScore, loadRecord, recordKey, isBetter, formatScore } = await import("./gameRecord.js");
const { default: GameStart } = await import("./GameStart.jsx");
const { default: GameShell } = await import("./GameShell.jsx");
const { handleBackPress } = await import("./backGuard.js");
const { default: BottomNav } = await import("../BottomNav.jsx");
const { pickGameWords } = await import("./gameWords.js");
const { useGameClock } = await import("./gameClock.js");
const { default: NotEnoughWords } = await import("./NotEnoughWords.jsx");
const { default: ResultScreen } = await import("./ResultScreen.jsx");
const { requeueAtEnd, roundProgress, cardKeyOf, REQUEUE_WRONG, requeuesWrong } = await import("./roundQueue.js");

let root, container;
beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

const render = (el) => act(() => root.render(el));
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (label) => { const b = button(label); expect(b, `button "${label}"`).toBeTruthy(); act(() => b.click()); };
const typeInto = (input, value) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

describe("retry once", () => {
  it.each([
    [{ enabled: true, firstResult: null, secondResult: null }, "answer"],
    [{ enabled: true, firstResult: "correct", secondResult: null }, "done"],
    [{ enabled: true, firstResult: "close", secondResult: null }, "done"],
    [{ enabled: true, firstResult: "wrong", secondResult: null }, "retry"],
    [{ enabled: true, firstResult: "wrong", secondResult: "wrong" }, "done"],
    [{ enabled: false, firstResult: "wrong", secondResult: null }, "done"],
  ])("%o → %s", (state, stage) => expect(retryStage(state)).toBe(stage));

  it("shows the second result after a retry, the first otherwise", () => {
    expect(finalResult({ enabled: true, firstResult: "wrong", secondResult: "correct" })).toBe("correct");
    expect(finalResult({ enabled: false, firstResult: "wrong", secondResult: "correct" })).toBe("wrong");
    expect(finalResult({ enabled: true, firstResult: "close", secondResult: null })).toBe("close");
  });
});

describe("standard instructions", () => {
  it.each(Object.entries(INSTRUCTIONS))("%s is one short Norwegian sentence", (key, text) => {
    expect(text, key).toMatch(/^[A-ZÆØÅ][^.?!]*[.?]$/);
    expect(text.length, key).toBeLessThanOrEqual(60);
    expect(text, `${key}: language name must come from {lang}`).not.toMatch(/fransk|tysk|french|german/i);
  });
  it("fills in the language name from the language file", () => {
    expect(instruction("translateToTarget")).toBe("Oversett til fransk.");
    expect(fillLang(INSTRUCTIONS.sayWord, "tysk")).toBe("Si ordet høyt på tysk.");
    expect(() => instruction("nope")).toThrow(/instructions\.js/);
  });
  it("keeps the app exit phrases language-neutral", () => {
    for (const p of APP_EXIT_PHRASES) expect(p).not.toMatch(/fransk|houellebecq|pierre|[éèêàç]/i);
  });
});

describe("effects", () => {
  it("defaults every switch to on", () => {
    expect(DEFAULT_PROFILE).toMatchObject({ fxAnimation: true, fxSound: true, fxVibration: true });
    expect(effectPrefs()).toEqual({ animation: true, sound: true, vibration: true });
  });
  it("feature-detects vibration", () => {
    const nav = globalThis.navigator;
    const had = "vibrate" in nav;
    const original = nav.vibrate;
    delete nav.vibrate;
    expect(canVibrate()).toBe(false);
    expect(vibrate("correct")).toBe(false);
    nav.vibrate = vi.fn(() => true);
    expect(vibrate("wrong")).toBe(true);
    expect(nav.vibrate).toHaveBeenCalledWith([45, 35, 45]);
    if (had) nav.vibrate = original; else delete nav.vibrate;
  });
  it("respects the switches and mutes sound while TTS speaks", () => {
    navigator.vibrate = vi.fn(() => true);
    const ctx = { state: "running", currentTime: 0, destination: {}, createOscillator: () => ({ frequency: {}, connect: (g) => g, start() {}, stop() {} }), createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: () => ({}) }) };
    window.AudioContext = function () { return ctx; };
    expect(playFeedback("correct", { sound: false, vibration: false })).toEqual({ sound: false, vibration: false });
    expect(navigator.vibrate).not.toHaveBeenCalled();
    expect(playFeedback("correct", { sound: true, vibration: true })).toEqual({ sound: true, vibration: true });
    tts.speaking = true;
    expect(playFeedback("wrong", { sound: true, vibration: false }).sound).toBe(false);
    tts.speaking = false;
    saveUserProfile({ ...DEFAULT_PROFILE, fxVibration: false });
    expect(effectPrefs().vibration).toBe(false);
    delete window.AudioContext; delete navigator.vibrate;
  });
});

describe("ExerciseFrame", () => {
  it("goes straight back before any answer, asks once an answer is given", () => {
    const onBack = vi.fn();
    render(<ExerciseFrame title="Test" onBack={onBack} answered={0} progress={{ done: 0, total: 4 }}><p>x</p></ExerciseFrame>);
    click("Tilbake");
    expect(onBack).toHaveBeenCalledTimes(1);
    render(<ExerciseFrame title="Test" onBack={onBack} answered={1} progress={{ done: 1, total: 4 }}><p>x</p></ExerciseFrame>);
    click("Tilbake");
    expect(container.textContent).toContain("Vil du avslutte øvelsen?");
    click("Fortsett");
    expect(onBack).toHaveBeenCalledTimes(1);
    click("Tilbake");
    click("Avslutt");
    expect(onBack).toHaveBeenCalledTimes(2);
    expect(container.querySelector('[role="progressbar"]').getAttribute("aria-valuenow")).toBe("1");
  });
});

describe("ExitDialog", () => {
  it("has no French content", () => {
    for (let i = 0; i < 12; i++) {
      render(<ExitDialog phraseIdx={i} onStay={() => {}} onExit={() => {}} />);
      expect(container.textContent).not.toMatch(/Houellebecq|Êtes|Déjà|🗼/);
    }
  });
});

describe("QuizExerciseScreen in the frame", () => {
  const card = { id: 1, fr: "la pomme", no: "eple", phonetic: "la pomm", level: 1 };
  const base = {
    title: "Gloseøvelse", icon: "◈", emptyMsg: "Tomt", queue: [card, { id: 2, fr: "le chat", no: "katt" }],
    card, input: "", setInput: () => {}, checked: false, result: "", stats: { correct: 0, wrong: 0 }, history: [],
    options: ["eple", "katt", "hund", "hus"], mode: "text", onSubmit: () => {}, onNext: () => {}, onBack: () => {},
    speak: () => {}, screen: "glose", showWords: false, onNav: () => {}, pointsInfo: null, autoPlay: false, isOnline: false, tutorPrefs: null,
  };

  it("uses the standard instruction and a progress line, no dots", () => {
    render(<QuizExerciseScreen {...base} />);
    expect(container.textContent).toContain("Oversett til norsk.");
    expect(container.querySelectorAll('[role="progressbar"]')).toHaveLength(1);
  });

  it("first wrong typed answer → try again, without showing the answer", () => {
    const onRetryScore = vi.fn();
    render(<QuizExerciseScreen {...base} input="banan" checked result="wrong" stats={{ correct: 0, wrong: 1 }} onRetryScore={onRetryScore} />);
    expect(container.textContent).toContain(FEEDBACK_TEXT.retry);
    expect(container.textContent).not.toContain("Riktig svar:");
    const inputs = container.querySelectorAll("input");
    typeInto(inputs[inputs.length - 1], "eple");
    click("Sjekk svar");
    expect(onRetryScore).toHaveBeenCalledWith("correct");
    expect(container.textContent).toContain(FEEDBACK_TEXT.correctOnRetry);
  });

  it("second wrong answer shows the correct answer", () => {
    render(<QuizExerciseScreen {...base} input="banan" checked result="wrong" stats={{ correct: 0, wrong: 1 }} />);
    const inputs = container.querySelectorAll("input");
    typeInto(inputs[inputs.length - 1], "pære");
    click("Sjekk svar");
    expect(container.textContent).toContain("Riktig svar:");
    expect(container.textContent).toContain("eple");
    expect(container.querySelector('[data-feedback="wrong"]')).toBeTruthy();
  });

  it("multiple choice never retries", () => {
    render(<QuizExerciseScreen {...base} mode="choice" input="katt" checked result="wrong" stats={{ correct: 0, wrong: 1 }} />);
    expect(container.textContent).not.toContain(FEEDBACK_TEXT.retry);
    expect(container.textContent).toContain("Riktig svar:");
  });

  it("shows a result screen after the last card", () => {
    const onNext = vi.fn();
    render(<QuizExerciseScreen {...base} queue={[card]} input="eple" checked result="correct" stats={{ correct: 3, wrong: 1 }} onNext={onNext} />);
    click("Se resultat");
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(onNext).not.toHaveBeenCalled();
    click("Ferdig");
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe("TranslationExerciseScreen retry scoring", () => {
  const words = [{ id: 7, fr: "le chat", no: "katt", points: 0, level: 1, nextReview: 0 }];
  const base = { title: "Ordoversettelse", icon: "⇄", words, onBack: () => {}, speak: () => {}, screen: "ordoversettelse", showWords: false, onNav: () => {} };

  it("scores the first and the second attempt, both through the same path", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9); // fr → no
    const setWords = vi.fn();
    render(<TranslationExerciseScreen {...base} setWords={setWords} retryOnce />);
    typeInto(container.querySelector("input"), "hund");
    click("Sjekk svar");
    expect(setWords).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain(FEEDBACK_TEXT.retry);
    const inputs = container.querySelectorAll("input");
    typeInto(inputs[inputs.length - 1], "katt");
    click("Sjekk svar");
    expect(setWords).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain(FEEDBACK_TEXT.correctOnRetry);
  });

  it("counts an answer as vocabulary, and as grammar for the grammar bank", () => {
    const today = () => JSON.parse(localStorage.getItem("fransk-activity-log") || "[]").at(-1);
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    render(<TranslationExerciseScreen {...base} setWords={() => {}} />);
    typeInto(container.querySelector("input"), "katt");
    click("Sjekk svar");
    expect(today()).toMatchObject({ answers: 1, vocab: 1, grammar: 0 });
    render(<TranslationExerciseScreen key="grammar" {...base} title="Oversett grammatikken" answerKind="grammar" setWords={() => {}} />);
    typeInto(container.querySelector("input"), "hund");
    click("Sjekk svar");
    expect(today()).toMatchObject({ answers: 2, vocab: 1, grammar: 1 });
  });

  it("is off by default (protected Oversett grammatikken)", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    render(<TranslationExerciseScreen {...base} setWords={() => {}} />);
    typeInto(container.querySelector("input"), "hund");
    click("Sjekk svar");
    expect(container.textContent).not.toContain(FEEDBACK_TEXT.retry);
    expect(container.textContent).toContain("Riktig svar:");
  });
});

describe("wrong cards at the end of the round", () => {
  const a = { id: 1, fr: "je suis", no: "jeg er" }, b = { id: 2, fr: "tu es", no: "du er" }, c = { id: 3, fr: "il est", no: "han er" };

  it("appends a wrong card once, then lets it go", () => {
    const once = requeueAtEnd([b, c], a);
    expect(once.map(x => x.id)).toEqual([2, 3, 1]);
    expect(requeueAtEnd([], once[2])).toEqual([]);
  });

  it("is on only for the three exercises Peter chose", () => {
    expect(Object.keys(REQUEUE_WRONG).sort()).toEqual(["generert-flervalg", "grammatikk-flervalg", "grammatikk-ovelse"]);
    expect(requeuesWrong("glose")).toBe(false);
  });

  it("keeps the counter on unique cards (no 1/6 → 2/7)", () => {
    const answered = new Set();
    expect(roundProgress([a, b, c], false, answered)).toMatchObject({ done: 0, total: 3 });
    expect(roundProgress([a, b, c], true, answered)).toMatchObject({ done: 1, total: 3 });
    answered.add(cardKeyOf(a));
    const q = requeueAtEnd([b, c], a);
    expect(roundProgress(q, false, answered)).toMatchObject({ done: 1, total: 3, repeating: false });
    answered.add(cardKeyOf(b)); answered.add(cardKeyOf(c));
    expect(roundProgress([q[2]], false, answered)).toMatchObject({ done: 3, total: 3, repeating: true });
    expect(roundProgress([q[2]], true, answered)).toMatchObject({ done: 3, total: 3 });
  });

  it("Grammatikkflervalg: a wrong card comes back last, the line counts unique cards", () => {
    const words = [a, b, c, { id: 4, fr: "nous sommes", no: "vi er" }].map(w => ({ ...w, level: 1, points: 5, nextReview: 0 }));
    render(<MultipleChoiceOnlyScreen title="Grammatikkflervalg" icon="◐" words={words} setWords={() => {}} onBack={() => {}} speak={() => {}} screen="x" showWords={false} onNav={() => {}} requeueWrong />);
    const bar = () => container.querySelector('[role="progressbar"]');
    const prompt = () => container.querySelector("[data-prompt]").textContent;
    const answerFor = () => {
      const p = prompt();
      for (const w of words) {
        if (p.includes(w.no) && !p.includes(w.fr)) return w.fr;
      }
      return words.filter(w => p.includes(w.fr)).sort((x, y) => y.fr.length - x.fr.length)[0].no;
    };
    const choose = (wantCorrect) => {
      const right = answerFor();
      const opt = [...container.querySelectorAll(".ex-option")].find(o => (o.textContent.trim() === right) === wantCorrect);
      act(() => opt.click());
      click("Sjekk svar");
    };
    const total = Number(bar().getAttribute("aria-valuemax"));
    expect(total).toBe(8);
    choose(false);
    expect(container.querySelector('[data-feedback="wrong"]')).toBeTruthy();
    click("Neste");
    expect(bar().getAttribute("aria-valuenow")).toBe("1");
    expect(bar().getAttribute("aria-valuemax")).toBe("8");
    for (let n = 2; n <= 8; n++) { choose(true); click("Neste"); }
    expect(bar().getAttribute("aria-valuenow")).toBe("8");
    expect(container.textContent).toContain(ROUND_TEXT.repeatWrong);
    choose(false);
    click("Se resultat");
    expect(container.textContent).toContain("Runden er ferdig!");
  });
});

describe("retry is scored once per card", () => {
  it("a double tap on the second check scores one time", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const words = [{ id: 7, fr: "le chat", no: "katt", points: 0, level: 1, nextReview: 0 }];
    const setWords = vi.fn();
    render(<TranslationExerciseScreen title="Ordoversettelse" icon="⇄" words={words} setWords={setWords} onBack={() => {}} speak={() => {}} screen="x" showWords={false} onNav={() => {}} retryOnce />);
    typeInto(container.querySelector("input"), "hund");
    click("Sjekk svar");
    const inputs = container.querySelectorAll("input");
    typeInto(inputs[inputs.length - 1], "katt");
    const check = button("Sjekk svar");
    act(() => { check.click(); check.click(); });
    expect(setWords).toHaveBeenCalledTimes(2); // first try + one retry
  });

  it("Quiz: onRetryScore fires once and uses the grammar check options", () => {
    const onRetryScore = vi.fn();
    const card = { id: 1, fr: "je parle", no: "jeg snakker", reverse: true };
    render(<QuizExerciseScreen title="Grammatikkøvelse" icon="◐" emptyMsg="" queue={[card]} card={card} input="tu parle" setInput={() => {}}
      checked result="wrong" stats={{ correct: 0, wrong: 1 }} history={[]} options={[]} mode="text" onSubmit={() => {}} onNext={() => {}} onBack={() => {}}
      speak={() => {}} screen="x" showWords={false} onNav={() => {}} onRetryScore={onRetryScore} requeue="end" checkOptions={{ strictParticles: true }} />);
    const inputs = container.querySelectorAll("input");
    typeInto(inputs[inputs.length - 1], "il parle");
    const check = button("Sjekk svar");
    act(() => { check.click(); check.click(); });
    expect(onRetryScore).toHaveBeenCalledTimes(1);
    expect(onRetryScore).toHaveBeenCalledWith("wrong"); // wrong person is wrong with strictParticles
  });

  it("Quiz: a wrong last card that comes back at the end is not the last card", () => {
    const card = { id: 1, fr: "je suis", no: "jeg er" };
    const props = { title: "Grammatikkøvelse", icon: "◐", emptyMsg: "", queue: [card], card, input: "x", setInput: () => {}, checked: true, result: "wrong",
      stats: { correct: 0, wrong: 1 }, history: [], options: ["jeg er", "du er", "han er", "vi er"], mode: "choice", onSubmit: () => {}, onNext: () => {}, onBack: () => {},
      speak: () => {}, screen: "x", showWords: false, onNav: () => {} };
    render(<QuizExerciseScreen {...props} requeue="end" />);
    expect(button("Neste")).toBeTruthy();
    render(<QuizExerciseScreen {...props} requeue="end" card={{ ...card, _returns: 1 }} queue={[{ ...card, _returns: 1 }]} />);
    expect(button("Se resultat")).toBeTruthy();
    render(<QuizExerciseScreen {...props} requeue="none" />);
    expect(button("Se resultat")).toBeTruthy();
  });
});

describe("game record", () => {
  it("saves only better scores, per game and mode", () => {
    expect(loadRecord("lyttejakt", "words10")).toBeNull();
    expect(submitScore("lyttejakt", "words10", 0)).toMatchObject({ isRecord: false, previous: null });
    expect(submitScore("lyttejakt", "words10", 6)).toMatchObject({ isRecord: true, previous: null, record: 6 });
    expect(submitScore("lyttejakt", "words10", 4)).toMatchObject({ isRecord: false, previous: 6, record: 6 });
    expect(submitScore("lyttejakt", "seconds60", 3)).toMatchObject({ isRecord: true });
    expect(localStorage.getItem(recordKey("lyttejakt", "words10"))).toContain('"score":6');
    expect(recordKey("kategorisortering")).toBe("fransk-game-record-kategorisortering");
  });
  it("lower is better for times", () => {
    expect(submitScore("tour-spurt", null, 95, "lower").isRecord).toBe(true);
    expect(submitScore("tour-spurt", null, 120, "lower").isRecord).toBe(false);
    expect(submitScore("tour-spurt", null, 80, "lower")).toMatchObject({ isRecord: true, previous: 95 });
    expect(formatScore(80, "seconds")).toBe("1:20");
  });
  it("ignores broken stored values", () => {
    localStorage.setItem(recordKey("memory"), "{oops");
    expect(loadRecord("memory")).toBeNull();
    expect(isBetter(NaN, null)).toBe(false);
  });
  it("start screen shows record and modes, result screen shows a new record", () => {
    const onStart = vi.fn(), onMode = vi.fn();
    render(<GameStart title="Lyttejakt" instruction="Hør ordet og trykk riktig skrivemåte." record={null}
      modes={[{ id: "words10", label: "10 ord" }, { id: "seconds60", label: "60 sekunder" }]} mode="words10" onMode={onMode} onStart={onStart} />);
    expect(container.textContent).toContain(GAME_TEXT.noRecord);
    click("60 sekunder");
    expect(onMode).toHaveBeenCalledWith("seconds60");
    click("Start");
    expect(onStart).toHaveBeenCalled();
    render(<ResultScreen record={{ isRecord: true, previous: 4, score: 7 }} stats={[]} />);
    expect(container.textContent).toContain(GAME_TEXT.newRecord);
    render(<ResultScreen record={{ isRecord: false, previous: 75 }} unit="seconds" stats={[]} />);
    expect(container.textContent).toContain("Rekord: 1:15");
  });
});

describe("fixed button row and phone back", () => {
  it("keeps one button in the same bottom row through answer → feedback", () => {
    const card = { id: 1, fr: "la pomme", no: "eple" };
    const props = { title: "Gloseøvelse", icon: "◈", emptyMsg: "", queue: [card, { id: 2, fr: "le chat", no: "katt" }], card, input: "eple", setInput: () => {},
      checked: false, result: "", stats: { correct: 0, wrong: 0 }, history: [], options: [], mode: "text", onSubmit: () => {}, onNext: () => {}, onBack: () => {},
      speak: () => {}, screen: "x", showWords: false, onNav: () => {} };
    render(<QuizExerciseScreen {...props} />);
    const bar = () => container.querySelector("[data-action-bar]");
    expect(bar().textContent).toBe("Sjekk svar");
    render(<QuizExerciseScreen {...props} checked result="correct" stats={{ correct: 1, wrong: 0 }} />);
    expect(bar().textContent).toBe("Neste");
    expect(container.querySelectorAll("[data-action-bar] button")).toHaveLength(1);
  });

  it("phone back: asks after an answer, closes the dialog on a second press", () => {
    const onBack = vi.fn();
    render(<ExerciseFrame title="T" onBack={onBack} answered={0}><p>x</p></ExerciseFrame>);
    act(() => { expect(handleBackPress()).toBe(true); });
    expect(onBack).toHaveBeenCalledTimes(1);
    render(<ExerciseFrame title="T" onBack={onBack} answered={2}><p>x</p></ExerciseFrame>);
    act(() => { handleBackPress(); });
    expect(container.textContent).toContain("Vil du avslutte øvelsen?");
    act(() => { handleBackPress(); });
    expect(container.textContent).not.toContain("Vil du avslutte øvelsen?");
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("games say the round is not saved", () => {
    render(<GameShell title="Memory" onBack={() => {}} answered={1}><p>x</p></GameShell>);
    click("Tilbake");
    expect(container.textContent).toContain("Runden blir ikke lagret.");
  });

  it("nothing registered → App handles back", () => {
    act(() => root.render(<p>home</p>));
    expect(handleBackPress()).toBe(false);
  });
});

describe("game shell, part 2", () => {
  it("moves the old Tidspress record and keeps the old key", () => {
    localStorage.setItem("fransk-tidspress-highscore", "350");
    expect(loadRecord("tidspress")).toMatchObject({ score: 350 });
    expect(localStorage.getItem("fransk-tidspress-highscore")).toBe("350");
    expect(JSON.parse(localStorage.getItem(recordKey("tidspress"))).score).toBe(350);
    // equal is not a record; the old value is reported, not the new one
    expect(submitScore("tidspress", null, 350)).toMatchObject({ isRecord: false, previous: 350 });
    expect(submitScore("tidspress", null, 420)).toMatchObject({ isRecord: true, previous: 350, record: 420 });
  });

  it("formats percent and time", () => {
    expect(formatScore(73.4, "percent")).toBe("73 %");
    expect(formatScore(61, "seconds")).toBe("1:01");
  });

  it("picks weak words first and says when the bank is too small", () => {
    const bank = Array.from({ length: 12 }, (_, i) => ({ id: i, fr: `mot${i}`, no: `ord${i}`, points: i < 3 ? 0 : 20, level: 1, nextReview: Date.now() + 1e9 }));
    const pick = pickGameWords(bank, { count: 5, min: 4 });
    expect(pick.enough).toBe(true);
    expect(pick.words).toHaveLength(5);
    expect(pick.words.filter(w => w.points === 0)).toHaveLength(3);
    expect(pickGameWords(bank.slice(0, 3), { min: 4 })).toMatchObject({ enough: false, available: 3, words: [] });
    expect(pickGameWords(bank, { count: 20, min: 4 }).repeats).toBe(true);
    expect(pickGameWords(bank, { filter: w => w.id > 100 }).available).toBe(0);
  });

  it("shows one message for too few words", () => {
    render(<NotEnoughWords have={3} need={8} onBack={() => {}} />);
    expect(container.textContent).toContain("Du trenger minst 8 ord for å spille. Nå har du 3.");
    render(<NotEnoughWords have={0} need={8} />);
    expect(container.textContent).toContain(EMPTY_TEXT.none);
  });
});

describe("Enter moves on", () => {
  const pressEnter = () => act(() => { document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
  const card = { id: 1, fr: "la pomme", no: "eple" };
  const props = { title: "Gloseøvelse", icon: "◈", emptyMsg: "", queue: [card, { id: 2, fr: "le chat", no: "katt" }], card, input: "eple", setInput: () => {},
    checked: false, result: "", stats: { correct: 0, wrong: 0 }, history: [], options: [], mode: "text", onBack: () => {},
    speak: () => {}, screen: "x", showWords: false, onNav: () => {} };

  it("goes to the next card once the answer is shown, once per press", () => {
    const onNext = vi.fn(), onSubmit = vi.fn();
    render(<QuizExerciseScreen {...props} onNext={onNext} onSubmit={onSubmit} checked result="correct" stats={{ correct: 1, wrong: 0 }} />);
    pressEnter();
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not check an answer from the page (only the field submits)", () => {
    const onNext = vi.fn(), onSubmit = vi.fn();
    render(<QuizExerciseScreen {...props} onNext={onNext} onSubmit={onSubmit} />);
    pressEnter();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onNext).not.toHaveBeenCalled();
  });

  it("is ignored while a dialog is open", () => {
    const onNext = vi.fn();
    render(<QuizExerciseScreen {...props} onNext={onNext} onSubmit={() => {}} checked result="correct" stats={{ correct: 1, wrong: 0 }} />);
    click("Tilbake");
    pressEnter();
    expect(onNext).not.toHaveBeenCalled();
  });
});

describe("bottom menu and button row", () => {
  it("hides the bottom menu while the button row shows, on any screen", () => {
    const nav = <BottomNav screen="boying-ovelse" showWords={false} onNav={() => {}} />;
    render(<ExerciseFrame title="Bøyingstest" onBack={() => {}} bottomNav={nav} primary={{ label: "Sjekk svar", onClick: () => {} }}><p>x</p></ExerciseFrame>);
    expect(container.textContent).not.toContain("Hjem");
    expect(container.querySelector("[data-action-bar]")).toBeTruthy();
  });
  it("shows the menu with room for it when there is no button row", () => {
    const nav = <BottomNav screen="boying-ovelse" showWords={false} onNav={() => {}} />;
    render(<ExerciseFrame title="Bøyingstest" onBack={() => {}} bottomNav={nav}><p>x</p></ExerciseFrame>);
    expect(container.textContent).toContain("Hjem");
    expect(container.firstChild.style.paddingBottom).toContain("84px");
  });
});

describe("game clock", () => {
  function Game({ onTick, running = true }) {
    useGameClock(onTick, running);
    return <GameShell title="Tidspress" onBack={() => {}} answered={1}><p>x</p></GameShell>;
  }
  const advance = ms => act(() => { vi.advanceTimersByTime(ms); });

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("stands still while the exit dialog is open and keeps the part second", () => {
    const onTick = vi.fn();
    render(<Game onTick={onTick} />);
    advance(1600);
    expect(onTick).toHaveBeenCalledTimes(1);
    click("Tilbake");
    advance(10000);
    expect(onTick).toHaveBeenCalledTimes(1);
    click("Fortsett");
    advance(399);
    expect(onTick).toHaveBeenCalledTimes(1);
    advance(1);
    expect(onTick).toHaveBeenCalledTimes(2);
  });

  it("does not run when the game is not running", () => {
    const onTick = vi.fn();
    render(<Game onTick={onTick} running={false} />);
    advance(3000);
    expect(onTick).not.toHaveBeenCalled();
  });
});
