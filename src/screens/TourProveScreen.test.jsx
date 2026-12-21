import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const speak = vi.fn();
vi.mock("../tts.js", async (importOriginal) => ({
  ...(await importOriginal()),
  speak: (...a) => speak(...a), stop: vi.fn(), prefetchSpeech: vi.fn(),
  isSpeaking: () => false, isSpeakingText: () => false, subscribeSpeaking: () => () => {},
}));
vi.mock("../api.js", () => ({ proxyFetch: vi.fn() }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const DAY = 86400000;
let root, container;
beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
  speak.mockClear();
  Element.prototype.scrollIntoView = () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

// content.js resolves the language at import time, so set it before importing.
async function load() {
  localStorage.setItem("sprakappen-lang", "fr");
  const [screen, card, sets, logic, guard] = await Promise.all([
    import("./TourProveScreen.jsx"), import("../components/habit/TourCountdown.jsx"), import("../tour/testSets.js"),
    import("../tour/tourTest.js"), import("../components/frame/backGuard.js"),
  ]);
  return { Prove: screen.default, Card: card.default, loadReadiness: card.loadReadiness, sets: sets.TOUR_TEST_SETS, logic, back: guard.handleBackPress };
}

const render = el => act(() => root.render(el));
const buttons = () => [...container.querySelectorAll("button")];
const button = label => buttons().find(b => b.textContent.includes(label));
const click = label => {
  expect(button(label), `button "${label}"`).toBeTruthy();
  act(() => button(label).click());
};
const exact = text => buttons().find(b => b.textContent.trim() === text);
// The clip on screen: the one in the set whose four options are all shown.
const shown = set => set.find(i => [i.correct, ...i.wrong].every(exact) && container.textContent.includes(i.q));

describe("Tour-prøven", () => {
  const props = { words: [], isOnline: false, onNav: () => {} };

  it("plays each clip once at TV pace, locks the answers until it is heard, and stores the result", async () => {
    const { Prove, sets, logic } = await load();
    const onBack = vi.fn();
    render(<Prove {...props} onBack={onBack} />);
    expect(container.textContent).toContain("10 nye klipp i TV-tempo");
    click("Start prøven");

    const seen = new Set();
    for (let n = 0; n < 10; n++) {
      const item = shown(sets[0]);
      expect(item, `clip ${n + 1}`).toBeTruthy();
      seen.add(item.id);
      expect(container.textContent).not.toContain(item.fr);
      // Nothing happens before the clip has been heard.
      expect(exact(item.correct).disabled).toBe(true);
      act(() => exact(item.correct).click());
      expect(container.querySelector("[data-feedback]")).toBeNull();

      click("Hør klippet");
      expect(speak).toHaveBeenCalledTimes(n + 1);
      expect(speak.mock.calls[n][0]).toBe(item.fr);
      expect(speak.mock.calls[n][1]).toMatchObject({ rate: logic.TEST_RATE });
      expect(speak.mock.calls[n][1].neural).toMatch(/^fr-FR-/);
      // One hearing only.
      expect(button("Hør klippet")).toBeUndefined();
      expect(button("Klippet er spilt").disabled).toBe(true);

      act(() => exact(n < 6 ? item.correct : item.wrong[0]).click());
      expect(container.querySelector("[data-feedback]")).not.toBeNull();
      expect(container.textContent).toContain(item.fr);
      expect(container.textContent).toContain(item.no);
      expect(logic.loadTourTests()).toEqual([]);
      click(n < 9 ? "Neste" : "Se resultat");
    }
    expect(seen.size).toBe(10);
    expect(container.textContent).toContain("6 av 10");
    expect(container.textContent).toContain("Du forsto 6 av 10 nye klipp i TV-tempo.");
    const [test] = logic.loadTourTests();
    expect(test).toMatchObject({ set: 0, score: 6, total: 10 });
    expect(test.items.every(i => i.n === 4 && seen.has(i.id))).toBe(true);
    click("Tilbake");
    expect(onBack).toHaveBeenCalled();
  });

  it("asks before leaving and stores nothing from an unfinished test", async () => {
    const { Prove, sets, logic, back } = await load();
    const onBack = vi.fn();
    render(<Prove {...props} onBack={onBack} />);
    click("Start prøven");
    const item = shown(sets[0]);
    click("Hør klippet");
    act(() => exact(item.correct).click());
    act(() => { back(); });
    expect(container.querySelector('[role="alertdialog"]').textContent).toContain("Prøven blir ikke lagret.");
    expect(onBack).not.toHaveBeenCalled();
    expect(logic.loadTourTests()).toEqual([]);
  });

  it("shows the last result and uses the next set when a test is taken early", async () => {
    const { Prove, sets, logic } = await load();
    logic.saveTourTest({ set: 0, items: sets[0].map((i, n) => ({ id: i.id, ok: n < 4, n: 4 })) }, Date.now() - 3 * DAY);
    render(<Prove {...props} onBack={() => {}} />);
    expect(container.textContent).toContain("Sist: Du forsto 4 av 10 nye klipp i TV-tempo.");
    expect(container.textContent).toContain("om 11 dager");
    click("Ta prøven nå");
    expect(shown(sets[1])).toBeTruthy();
  });
});

describe("Beredskap card on Hjem", () => {
  it("asks for the first test and opens it", async () => {
    const { Card } = await load();
    const onStart = vi.fn();
    render(<Card words={[]} onStart={onStart} />);
    expect(container.textContent).toContain("Beredskap 0 %");
    expect(container.textContent).toContain("Ta Tour-prøven for å se hvor du står.");
    click("Ta Tour-prøven");
    expect(onStart).toHaveBeenCalledWith("tour-prove");
  });

  it("shows the latest result as a sentence and when the next test comes", async () => {
    const { Card, loadReadiness, sets, logic } = await load();
    logic.saveTourTest({ set: 0, items: sets[0].map(i => ({ id: i.id, ok: true, n: 4 })) }, Date.now() - 2 * DAY);
    expect(loadReadiness([])).toMatchObject({ percent: 50, parts: { test: 100, listening: 0, ear: 0, numbers: 0 } });
    render(<Card words={[]} onStart={() => {}} />);
    expect(container.textContent).toContain("Beredskap 50 %");
    expect(container.textContent).toContain("Du forsto 10 av 10 nye klipp i TV-tempo.");
    expect(container.textContent).toContain("Ny prøve om 12 dager.");
    expect(button("Ta Tour-prøven")).toBeUndefined();
    expect(container.textContent).toContain("Prøve 100 %");
    expect(container.textContent).toContain("Tall på øret 0 %");
  });

  it("lets an old test fall out of the number and offers a new one", async () => {
    const { Card, sets, logic } = await load();
    logic.saveTourTest({ set: 0, items: sets[0].map(i => ({ id: i.id, ok: true, n: 4 })) }, Date.now() - 31 * DAY);
    render(<Card words={[]} onStart={() => {}} />);
    expect(container.textContent).toContain("Beredskap 0 %");
    expect(container.textContent).toContain("Siste prøve er for gammel til å telle.");
    expect(button("Ta Tour-prøven")).toBeTruthy();
  });
});
