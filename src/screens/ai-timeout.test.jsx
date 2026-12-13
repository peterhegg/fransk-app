// A request the proxy gives up on must end in the error state, not load forever.
// api.js is the real one here: its timeout is what is being tested.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import LyttedetektivScreen from "./LyttedetektivScreen.jsx";
import HistoriediktatScreen from "./HistoriediktatScreen.jsx";
import GenerertFlervalgScreen from "./GenerertFlervalgScreen.jsx";
import SentenceTranslationScreen from "./SentenceTranslationScreen.jsx";
import ByggSetningenScreen from "./ByggSetningenScreen.jsx";

vi.mock("../tts.js", async original => ({ ...(await original()), speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const TIMEOUT_MS = 45000;
// Never answers; rejects like the browser's fetch when its signal is aborted.
const silence = (_, { signal }) => new Promise((_resolve, reject) => {
  signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
});
const answers = (json) => () => Promise.resolve({ ok: true, json: async () => ({ content: [{ type: "text", text: JSON.stringify(json) }] }) });

const WORDS = ["chat", "chien", "pain", "lait", "porte", "maison"].map((fr, i) => ({ id: i + 1, fr, no: `ord ${i}`, points: 0 }));

let root, container, fetchMock, onBack;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  fetchMock = vi.fn(silence);
  vi.stubGlobal("fetch", fetchMock);
  onBack = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const render = (element) => act(async () => { root.render(element); });
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (label) => act(async () => { button(label).click(); });
const wait = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const alertText = () => container.querySelector('[role="alert"]')?.textContent ?? "";

describe("Lyttedetektiv timeout", () => {
  const sentences = [1, 2, 3, 4].map(n => ({ fr: `Phrase ${n}.`, no: `Setning ${n}.`, wrong: ["a", "b", "c"] }));

  it("shows the error, can try again and can leave", async () => {
    await render(<LyttedetektivScreen words={WORDS} grammarWords={[]} onBack={onBack} speak={() => {}} isOnline onNav={() => {}} />);
    await click("Setning");
    expect(container.textContent).toContain("Lager setninger…");
    await wait(TIMEOUT_MS);
    expect(container.textContent).not.toContain("Lager setninger…");
    expect(alertText()).toContain("Nettverksfeil");
    fetchMock.mockImplementation(answers(sentences));
    await click("Setning");
    expect(container.textContent).toContain("0/4");
    await click("Tilbake");
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("Historiediktat timeout", () => {
  const story = { full: "Le chat dort.", segments: ["Le ", " dort."], answers: ["chat"] };

  it("shows the error, can try again and can leave", async () => {
    await render(<HistoriediktatScreen words={WORDS} onBack={onBack} speak={() => {}} isOnline onNav={() => {}} />);
    await click("Enkel");
    expect(container.textContent).toContain("Lager historien…");
    await wait(TIMEOUT_MS);
    expect(container.textContent).not.toContain("Lager historien…");
    expect(container.textContent).toContain("Kunne ikke laste historien");
    fetchMock.mockImplementation(answers(story));
    await click("Prøv igjen");
    expect(container.textContent).toContain("Hør historien.");
    await click("Tilbake");
    expect(container.textContent).toContain("Velg vanskelighetsgrad.");
    await click("Tilbake");
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("Generert flervalg timeout", () => {
  const questions = [{ prompt: "hunden", correct: "le chien", distractors: ["le chat", "le pain"], direction: "no-fr" }];

  it("shows the error, can try again and can leave", async () => {
    await render(<GenerertFlervalgScreen words={WORDS} grammarWords={[]} onBack={onBack} speak={() => {}} isOnline onNav={() => {}} />);
    expect(container.textContent).toContain("Genererer flervalgsoppgaver…");
    await wait(TIMEOUT_MS);
    expect(container.textContent).not.toContain("Genererer flervalgsoppgaver…");
    expect(container.textContent).toContain("Nettverksfeil. Sjekk forbindelsen og prøv igjen.");
    await click("Tilbake");
    expect(onBack).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(answers(questions));
    await click("Prøv igjen");
    expect(button("Sjekk svar")).toBeTruthy();
  });
});

describe("Oversett setningen timeout", () => {
  it("shows the error, can try again and can leave", async () => {
    await render(<SentenceTranslationScreen words={WORDS} grammarWords={[]} onBack={onBack} speak={() => {}} isOnline onNav={() => {}} />);
    expect(container.textContent).toContain("Genererer setninger fra ordbanken din…");
    await wait(TIMEOUT_MS);
    expect(container.textContent).not.toContain("Genererer setninger fra ordbanken din…");
    expect(container.textContent).toContain("Kunne ikke hente setninger. Prøv igjen.");
    await click("Tilbake");
    expect(onBack).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(answers([{ no: "Hunden sover.", fr: "Le chien dort." }]));
    await click("Prøv igjen");
    expect(container.querySelector("textarea")).toBeTruthy();
  });
});

describe("Bygg setningen timeout", () => {
  const sentences = [
    { no: "Hunden sover.", fr: "Le chien dort.", distractors: ["la"] },
    { no: "Katten sover.", fr: "Le chat dort.", distractors: ["la"] },
  ];

  it("shows the error, can try again and can leave", async () => {
    await render(<ByggSetningenScreen words={WORDS} grammarWords={[]} onBack={onBack} speak={() => {}} isOnline onNav={() => {}} />);
    await click("Fra norsk");
    expect(container.textContent).toContain("Lager setninger…");
    await wait(TIMEOUT_MS);
    expect(container.textContent).not.toContain("Lager setninger…");
    expect(container.textContent).toContain("Fikk ikke laget setninger. Sjekk nettet.");
    await click("Tilbake");
    expect(onBack).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(answers(sentences));
    await click("Prøv igjen");
    expect(container.textContent).toContain("Trykk på ordene.");
  });
});
