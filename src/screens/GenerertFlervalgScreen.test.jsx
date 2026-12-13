import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import GenerertFlervalgScreen from "./GenerertFlervalgScreen.jsx";
import { proxyFetch } from "../api.js";

vi.mock("../api.js", () => ({ proxyFetch: vi.fn() }));

globalThis.React = React; // vitest.config has no React plugin; components rely on the automatic runtime
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

const click = (text) => act(() => { [...container.querySelectorAll("button")].find(b => b.textContent.trim() === text).click(); });
const question = (n) => ({ prompt: `spørsmål ${n}`, correct: `riktig ${n}`, distractors: [`galt a${n}`, `galt b${n}`], direction: "no-fr" });

describe("GenerertFlervalgScreen", () => {
  it("brings a wrong question back once, at the end of the round", async () => {
    proxyFetch.mockResolvedValue({ json: async () => ({ content: [{ type: "text", text: JSON.stringify([question(1), question(2)]) }] }) });
    const words = Array.from({ length: 6 }, (_, i) => ({ fr: `mot ${i}`, no: `ord ${i}` }));
    await act(async () => {
      root.render(<GenerertFlervalgScreen words={words} grammarWords={[]} isOnline onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    });
    const answer = (option) => { click(option); click("Sjekk svar"); };
    answer("galt a1");
    click("Neste");
    answer("riktig 2");
    click("Neste");
    expect(container.textContent).toContain("spørsmål 1");
    answer("galt a1");
    click("Se resultat");
    expect(container.textContent).toContain("Runden er ferdig!");
  });

  const words = Array.from({ length: 6 }, (_, i) => ({ fr: `mot ${i}`, no: `ord ${i}` }));
  const start = async (items) => {
    proxyFetch.mockResolvedValue({ json: async () => ({ content: [{ type: "text", text: JSON.stringify(items) }] }) });
    await act(async () => {
      root.render(<GenerertFlervalgScreen words={words} grammarWords={[]} isOnline onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    });
  };
  const options = () => [...container.querySelectorAll("button.ex-option")].map(b => b.textContent.trim()).sort();
  const FRENCH_TERMS = /passé composé|avoir|être|imparfait|le\/lui|futur antérieur|subjonctif/i;
  const GERMAN_TERMS = /Perfekt|haben\/sein|Präteritum|Futur II|Konjunktiv/;

  describe.each([
    ["fr", { A2: ["passé composé", "avoir/être"], B1: ["Imparfait", "le/lui/y/en"], B2: ["subjonctif"] }],
    ["de-CH", { A2: ["Perfekt", "haben/sein"], B1: ["Präteritum", "ihn/mir"], B2: ["Konjunktiv"] }],
  ])("AI prompt (%s)", (lang, levels) => {
    it.each(["A1", "A1/A2", "A2", "A2/B1", "B1", "B1/B2", "B2", "C1"])("uses only its own grammar terms at %s", async (level) => {
      localStorage.setItem("sprakappen-lang", lang);
      // German keys are namespaced by the app; the plain test storage takes both.
      const profile = JSON.stringify({ level });
      localStorage.setItem("fransk-user-profile", profile);
      localStorage.setItem("de-CH:fransk-user-profile", profile);
      await start([question(1)]);
      const body = proxyFetch.mock.calls.at(-1)[0];
      const prompt = body.messages[0].content;
      expect(prompt).toContain(`Nivå (${level})`);
      for (const term of levels[level] || []) expect(prompt).toContain(term);
      expect(prompt).not.toMatch(lang === "fr" ? GERMAN_TERMS : FRENCH_TERMS);
      expect(prompt).toContain(lang === "fr" ? "je/tu/il" : "ich/du/er");
      expect(body.system).toContain(lang === "fr" ? "French" : "no dialect, no ß");
    });
  });

  it("lets every French option be heard after the answer, not before", async () => {
    await start([question(1)]);
    expect(container.querySelector(".ex-option .ex-speak")).toBeNull();
    click("galt a1");
    click("Sjekk svar");
    expect(container.querySelectorAll(".ex-option .ex-speak")).toHaveLength(3);
    expect(container.querySelector("button button")).toBeNull();
  });

  describe.each(["fr", "de-CH"])("AI result (%s)", (lang) => {
    beforeEach(() => localStorage.setItem("sprakappen-lang", lang));

    it("drops distractors equal to the answer or to each other", async () => {
      await start([{ prompt: "p", correct: "Ja", distractors: [" ja ", "nei", "Nei", "kanskje", ""], direction: "no-fr" }]);
      expect(options()).toEqual(["Ja", "kanskje", "nei"]);
    });

    it("drops questions with fewer than two distractors left", async () => {
      await start([
        { prompt: "bort", correct: "a", distractors: ["A", "b", "b "], direction: "no-fr" },
        { prompt: "igjen", correct: "c", distractors: ["d", "e"], direction: "no-fr" },
      ]);
      expect(container.textContent).not.toContain("bort");
      expect(container.textContent).toContain("igjen");
    });

    it("shows the retry message when nothing is left", async () => {
      await start([{ prompt: "p", correct: "a", distractors: ["a", "a"] }]);
      expect(container.textContent).toContain("Klarte ikke å lage oppgaver.");
    });
  });
});
