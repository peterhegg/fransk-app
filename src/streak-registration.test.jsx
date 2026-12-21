// A day that meets the goal must count for the streak wherever the goal was reached,
// also when the app is closed without a visit to Hjem.
import React, { act, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("./tts.js", async original => ({ ...(await original()), speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false }));

await import("./storage-namespace.js"); // first, like main.jsx
const { default: App } = await import("./App.jsx");
const { todayStr, dateStr, loadStreak, logDailyAnswer, touchStreakIfGoalMet, saveUserProfile, DEFAULT_PROFILE } = await import("./utils.jsx");
const { newSession, completeStep, saveSession } = await import("./habit/dagensOkt.js");
const { STREAK_ANSWERS } = await import("./habit/streak.js");

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

const answer = (n) => { for (let i = 0; i < n; i++) logDailyAnswer("vocab"); };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
});
afterEach(() => vi.unstubAllGlobals());

describe("touchStreakIfGoalMet", () => {
  it("does nothing below the answer goal", () => {
    answer(STREAK_ANSWERS - 1);
    expect(touchStreakIfGoalMet()).toBeNull();
    expect(loadStreak().lastDate).toBeNull();
  });

  it("counts the day at the answer goal, once", () => {
    answer(STREAK_ANSWERS);
    expect(touchStreakIfGoalMet()).toBe(1);
    expect(touchStreakIfGoalMet()).toBe(1);
    expect(loadStreak()).toMatchObject({ current: 1, lastDate: todayStr() });
  });

  it("follows the goal chosen in the profile", () => {
    saveUserProfile({ ...DEFAULT_PROFILE, dailyGoal: 20 });
    answer(20);
    expect(touchStreakIfGoalMet()).toBe(1);
  });

  it("counts the day when Dagens økt is finished, whatever the number of answers", () => {
    saveSession(completeStep(newSession(["say"], todayStr()), "say"));
    expect(touchStreakIfGoalMet()).toBe(1);
  });

  it("does not count games that give no answers", () => {
    localStorage.setItem("fransk-activity-log", JSON.stringify([{ date: todayStr(), answers: 0, games: 99 }]));
    expect(touchStreakIfGoalMet()).toBeNull();
  });
});

describe("the streak in the app", () => {
  let root, container;
  const open = async (screen) => {
    localStorage.setItem("fransk-tutor-prefs", JSON.stringify({ tutorPersona: "henri", tutorName: "Henri", tutorVisibility: "all" }));
    sessionStorage.setItem("fransk-session-screen", JSON.stringify({ screen, lang: "fr" }));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<Suspense fallback="…"><App /></Suspense>));
  };
  afterEach(() => { act(() => root.unmount()); container.remove(); });
  const hide = () => act(async () => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.visibilityState;
  });

  it("counts a day whose goal was reached in an exercise when the app is left from there", async () => {
    localStorage.setItem("fransk-streak", JSON.stringify({ current: 3, lastDate: dateStr(-1), startDate: dateStr(-3) }));
    await open("flervalg");
    expect(container.textContent).toContain("Ingen ord i ordbanken ennå");
    expect(loadStreak().lastDate).toBe(dateStr(-1));
    answer(STREAK_ANSWERS);
    await hide();
    expect(loadStreak()).toMatchObject({ current: 4, lastDate: todayStr() });
  });

  it("leaves the streak alone when the app is left before the goal", async () => {
    localStorage.setItem("fransk-streak", JSON.stringify({ current: 3, lastDate: dateStr(-1), startDate: dateStr(-3) }));
    await open("flervalg");
    answer(STREAK_ANSWERS - 1);
    await hide();
    expect(loadStreak()).toMatchObject({ current: 3, lastDate: dateStr(-1) });
  });
});
