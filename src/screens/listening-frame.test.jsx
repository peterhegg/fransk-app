import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../tts.js", async (importOriginal) => ({
  ...(await importOriginal()),
  speak: vi.fn(), stop: vi.fn(), isSpeaking: () => false, isSpeakingText: () => false, subscribeSpeaking: () => () => {},
}));
vi.mock("../api.js", () => ({ proxyFetch: vi.fn() }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = [
  { fr: "le chat", no: "katten", points: 0 }, { fr: "le chien", no: "hunden", points: 0 },
  { fr: "la maison", no: "huset", points: 0 }, { fr: "le pain", no: "brødet", points: 0 },
];

let root, container;
beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
  Element.prototype.scrollIntoView = () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

// content.js resolves the language at import time, so set it before importing.
async function load(lang = "fr") {
  localStorage.setItem("sprakappen-lang", lang);
  const [listen, tour, guard] = await Promise.all([
    import("./LyttedetektivScreen.jsx"), import("./TourKommentarScreen.jsx"), import("../components/frame/backGuard.js"),
  ]);
  return { Listen: listen.default, Tour: tour.default, back: guard.handleBackPress };
}

const render = el => act(() => root.render(el));
const buttons = () => [...container.querySelectorAll("button")];
const click = label => {
  const b = buttons().find(x => x.textContent.includes(label));
  expect(b, `button "${label}"`).toBeTruthy();
  act(() => b.click());
};
const options = () => [...container.querySelectorAll("button.press")].filter(b => b.style.textAlign && /^(katten|hunden|huset|brødet)$/.test(b.textContent));
const progress = () => container.querySelector('[role="progressbar"]').getAttribute("aria-valuenow");
const dialog = () => container.querySelector('[role="alertdialog"]');

describe("Lyttedetektiv on the shared frame", () => {
  const props = { words, grammarWords: [], speak: () => {}, speaking: false, isOnline: true, onNav: () => {} };

  it("asks before leaving once an answer is given, then runs to the result", async () => {
    const { Listen, back } = await load();
    const onBack = vi.fn();
    render(<Listen {...props} onBack={onBack} />);
    expect(container.textContent).toContain("Hør og velg riktig svar.");
    expect(container.textContent).not.toMatch(/fransk/i);
    click("Hør et ord");
    expect(progress()).toBe("0");
    act(() => options()[0].click());
    expect(progress()).toBe("1");
    expect(container.querySelector("[data-feedback]")).not.toBeNull();
    expect(container.querySelector('.ex-speak [lang="fr"]')).not.toBeNull();

    act(() => { back(); });
    expect(dialog().textContent).toContain("Runden blir ikke lagret.");
    expect(onBack).not.toHaveBeenCalled();
    act(() => { back(); });
    expect(dialog()).toBeNull();
    click("Tilbake");
    expect(dialog()).not.toBeNull();
    click("Fortsett");

    for (let i = 1; i < words.length; i++) {
      click("Neste");
      act(() => options()[0].click());
    }
    click("Se resultat");
    expect(container.textContent).toContain("Spill igjen");
    act(() => { back(); });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("marks foreign words with the active language on German", async () => {
    const { Listen } = await load("de-CH");
    render(<Listen {...props} onBack={() => {}} />);
    click("Hør et ord");
    act(() => options()[0].click());
    expect(container.querySelector('.ex-speak [lang="de-CH"]')).not.toBeNull();
  });
});

describe("Tour-kommentar on the shared frame", () => {
  it("logs the answer, shows feedback and asks before leaving", async () => {
    const { Tour, back } = await load();
    const onBack = vi.fn();
    render(<Tour short words={[]} setWords={() => {}} isOnline={false} onBack={onBack} onNav={() => {}} />);
    act(() => buttons().find(b => b.style.textAlign === "left" && !b.classList.contains("ex-btn")).click());
    const log = JSON.parse(localStorage.getItem("fransk-tour-listening"));
    expect(log.answers).toHaveLength(1);
    expect(container.querySelector("[data-feedback]").dataset.feedback).toBe(log.answers[0].ok ? "correct" : "wrong");
    expect(progress()).toBe("1");
    expect(container.querySelector("[data-action-bar]").textContent).toContain("Neste");
    act(() => { back(); });
    expect(dialog().textContent).toContain("Svarene du har gitt er lagret.");
    click("Avslutt");
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
