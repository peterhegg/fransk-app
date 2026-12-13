import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [],
}));

const { default: KategorisorteringScreen } = await import("./KategorisorteringScreen.jsx");

// Two own categories with locked categories, so the game finds them without the built-in map.
const ANIMALS = ["chat", "chien", "cheval", "vache"];
const FOOD = ["pain", "fromage", "pomme", "lait"];
const WORDS = [
  ...ANIMALS.map((fr, i) => ({ id: i + 1, fr, no: `dyr ${i}`, points: 0, cat: "Dyr", catLocked: true })),
  ...FOOD.map((fr, i) => ({ id: i + 10, fr, no: `mat ${i}`, points: 0, cat: "Mat", catLocked: true })),
];
const categoryOf = (fr) => WORDS.find(w => w.fr === fr).cat;

let root, container, speak;
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  speak = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

const render = () => act(() => root.render(<KategorisorteringScreen words={WORDS} onBack={() => {}} speak={speak} onNav={() => {}} />));
const tick = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const click = (el) => act(() => el.click());
const asked = () => container.querySelector("button.ex-speak span[lang]").textContent;
const choices = () => [...container.querySelectorAll("button.ex-option")];
const right = () => choices().find(b => b.textContent.trim() === categoryOf(asked()));
const wrong = () => choices().find(b => b.textContent.trim() !== categoryOf(asked()));

describe("Kategorisortering: right and wrong on the category buttons", () => {
  it("a right answer shows a check inside the right button, not only colour", () => {
    render();
    const button = right();
    expect(choices().every(b => b.querySelector("svg") === null)).toBe(true);
    click(button);
    expect(button.dataset.state).toBe("correct");
    expect(button.querySelector("svg")).toBeTruthy();
    expect(choices().filter(b => b.querySelector("svg"))).toHaveLength(1);
  });

  it("a wrong answer shows a cross in the chosen button and a check in the right one", () => {
    render();
    const bad = wrong();
    const good = right();
    click(bad);
    expect(bad.dataset.state).toBe("wrong");
    expect(bad.querySelector("svg")).toBeTruthy();
    expect(good.dataset.state).toBe("correct");
    expect(good.querySelector("svg")).toBeTruthy();
    expect(bad.querySelector("svg").innerHTML).not.toBe(good.querySelector("svg").innerHTML);
  });

  it("the buttons shake or pulse only when the animation switch is on", () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: false }));
    render();
    click(wrong());
    expect(choices().some(b => /fb-anim/.test(b.className))).toBe(false);
    act(() => root.unmount());
    root = createRoot(container);
    localStorage.setItem("fransk-user-profile", JSON.stringify({ fxAnimation: true }));
    render();
    click(wrong());
    expect(choices().some(b => b.className.includes("fb-anim-wrong"))).toBe(true);
    expect(choices().some(b => b.className.includes("fb-anim-correct"))).toBe(true);
  });

  it("the category names stay readable next to the icon", () => {
    render();
    click(wrong());
    expect(choices().map(b => b.textContent.trim()).sort()).toEqual(["Dyr", "Mat"]);
    tick(1000);
  });
});

describe("Kategorisortering: leaving right after the last card", () => {
  const stored = () => Object.fromEntries(
    Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i))]),
  );
  const answerAll = () => {
    for (let i = 0; i < WORDS.length; i++) {
      click(right());
      if (i < WORDS.length - 1) tick(900);
    }
  };
  const byText = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));

  it("saves the round when the player waits", () => {
    render();
    answerAll();
    tick(900);
    expect(container.textContent).toContain("Glimrende sortering!");
    expect(JSON.parse(localStorage.getItem("fransk-game-record-kategorisortering")).score).toBe(100);
  });

  it("saves nothing when the screen is gone before the result", () => {
    render();
    answerAll();
    act(() => root.unmount());
    tick(5000);
    expect(stored()).toEqual({});
    root = createRoot(container);
  });

  it("holds while the exit dialog is open, and saves nothing on «Avslutt»", () => {
    render();
    answerAll();
    click(byText("← "));
    tick(5000);
    expect(stored()).toEqual({});
    expect(container.textContent).not.toContain("Glimrende sortering!");
    click(byText("Fortsett"));
    tick(900);
    expect(container.textContent).toContain("Glimrende sortering!");
  });
});
