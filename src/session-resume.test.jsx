// sessionStorage is shared by both languages in a tab: a value saved by the
// French app must not put the German app into the same place after a reload.
import React, { act, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.hoisted(() => { localStorage.setItem("sprakappen-lang", "de-CH"); });
vi.mock("./tts.js", async original => ({ ...(await original()), speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false }));

await import("./storage-namespace.js"); // first, like main.jsx
const { default: App } = await import("./App.jsx");
const { KEY: TUTOR_PREFS_KEY } = await import("./hooks/useTutorPrefs.js");
const { saveResume, loadResume } = await import("./session-resume.js");
const { todayStr } = await import("./utils.jsx");

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

let root, container;
beforeEach(() => {
  sessionStorage.clear();
  localStorage.setItem(TUTOR_PREFS_KEY, JSON.stringify({ tutorPersona: "klaus", tutorName: "Klaus", tutorVisibility: "all" }));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const EMPTY_EXERCISE = "Ingen ord i ordbanken ennå";
const open = async (saved) => {
  sessionStorage.setItem("fransk-session-screen", JSON.stringify(saved));
  await act(async () => root.render(<Suspense fallback="…"><App /></Suspense>));
};
const shows = (text) => vi.waitFor(() => expect(container.textContent).toContain(text));

describe("resume after a reload", () => {
  it("returns to the exercise saved in the same language", async () => {
    await open({ screen: "flervalg", lang: "de-CH" });
    await shows(EMPTY_EXERCISE);
  });

  it.each([
    ["another language", { screen: "flervalg", lang: "fr" }],
    ["a value saved without a language (French)", { screen: "flervalg" }],
  ])("stays on Hjem for %s", async (_, saved) => {
    await open(saved);
    await act(() => new Promise(resolve => setTimeout(resolve, 200)));
    expect(container.textContent).not.toContain(EMPTY_EXERCISE);
    expect(container.textContent).toContain("Hjem");
  });

  it("tracks «goal reached» per language", async () => {
    sessionStorage.setItem(`goal-reached-${todayStr()}`, "1"); // set by French
    localStorage.setItem("fransk-activity-log", JSON.stringify([{ date: todayStr(), answers: 500 }]));
    await open({ screen: "home", lang: "de-CH" });
    expect(sessionStorage.getItem(`goal-reached-${todayStr()}-de-CH`)).toBe("1");
  });
});

describe("resume values", () => {
  it("carry the page's language, not the one another tab picked later", () => {
    localStorage.setItem("sprakappen-lang", "fr");
    saveResume("home-scroll", { top: 120 });
    localStorage.setItem("sprakappen-lang", "de-CH");
    expect(JSON.parse(sessionStorage.getItem("home-scroll"))).toEqual({ top: 120, lang: "de-CH" });
    expect(loadResume("home-scroll").top).toBe(120);
  });

  it("ignores a Hjem scroll position from another language", () => {
    for (const stored of ["300", JSON.stringify({ top: 300, lang: "fr" })]) {
      sessionStorage.setItem("home-scroll", stored);
      expect(loadResume("home-scroll")?.top).toBeUndefined();
    }
  });
});
