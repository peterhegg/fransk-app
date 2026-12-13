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
const { INSTRUCTIONS, instruction, fillLang, FEEDBACK_TEXT, APP_EXIT_PHRASES } = await import("./instructions.js");
const { playFeedback, vibrate, canVibrate, effectPrefs } = await import("./effects.js");
const { DEFAULT_PROFILE, saveUserProfile } = await import("../../utils.jsx");
const { default: ExerciseFrame } = await import("./ExerciseFrame.jsx");
const { default: QuizExerciseScreen } = await import("../QuizExerciseScreen.jsx");
const { default: ExitDialog } = await import("../ExitDialog.jsx");
const { default: TranslationExerciseScreen } = await import("../TranslationExerciseScreen.jsx");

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

  it("is off by default (protected Oversett grammatikken)", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    render(<TranslationExerciseScreen {...base} setWords={() => {}} />);
    typeInto(container.querySelector("input"), "hund");
    click("Sjekk svar");
    expect(container.textContent).not.toContain(FEEDBACK_TEXT.retry);
    expect(container.textContent).toContain("Riktig svar:");
  });
});
