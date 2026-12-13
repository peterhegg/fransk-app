import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";
import ThemeToggle from "./ThemeToggle.jsx";
import StreakTaptModal from "./StreakTaptModal.jsx";
import OrdmesterTeller from "./OrdmesterTeller.jsx";
import OnboardingScreen from "../screens/OnboardingScreen.jsx";
import { sendTestPush } from "../hooks/usePushSubscription.js";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Roots are unmounted after each test so React never commits once the test
// environment is gone (slow CI runs otherwise throw "window is not defined").
const roots = [];
afterEach(() => { act(() => roots.splice(0).forEach((r) => r.unmount())); });

function render(node) {
  const container = document.createElement("div");
  const root = createRoot(container);
  roots.push(root);
  act(() => root.render(node));
  return container;
}

const uppercased = (root) => [...root.querySelectorAll("*")].filter(el => el.style.textTransform === "uppercase");

describe("dyslexia rules on shell pieces", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("names the theme button in Norwegian", () => {
    expect(render(<ThemeToggle />).querySelector("button").getAttribute("aria-label")).toMatch(/^Bytt til (lys|mørk) modus$/);
  });

  it("says a lost streak in one plain sentence without looping movement", () => {
    const el = render(<StreakTaptModal lostStreak={4} onClose={() => {}} />);
    expect(el.textContent).toContain("Rekken på 4 dager er brutt. Start igjen i dag.");
    expect(el.innerHTML).not.toContain("infinite");
    expect(uppercased(el)).toEqual([]);
  });

  it("shows the word counter without capitals or fixed beige", () => {
    const el = render(<OrdmesterTeller masteredCount={100000} />);
    expect(el.textContent).toContain("Alle mål er nådd!");
    expect(el.innerHTML).not.toMatch(/230, ?211, ?168, ?0\.[157]\)/);
    expect(uppercased(el)).toEqual([]);
  });

  it("marks the chosen tutor with a tick, not only colour", () => {
    const el = render(<OnboardingScreen onDone={() => {}} />);
    const chosen = el.querySelector('button[aria-pressed="true"]');
    expect(chosen.textContent).toContain("✓");
    expect(uppercased(el)).toEqual([]);
  });

  it("gives push test results without technical codes", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => ({ endpoint: "x" }) } }) } });
    vi.stubGlobal("Notification", { permission: "granted" });
    for (const code of ["no_vapid", "push_rejected", "unknown"]) {
      vi.stubGlobal("fetch", async () => ({ status: 500, json: async () => ({ code, status: 410 }) }));
      const text = await sendTestPush();
      expect(text).toContain("Varselet virker ikke nå.");
      expect(text).not.toMatch(/VAPID|\d/);
    }
  });
});
