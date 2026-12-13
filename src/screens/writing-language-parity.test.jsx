import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// content.js resolves the language at import time, so pick it before any import.
const bodies = vi.hoisted(() => {
  localStorage.setItem("sprakappen-lang", "de-CH");
  return [];
});

vi.mock("../api.js", () => ({
  proxyFetch: vi.fn(async (body) => {
    bodies.push(body);
    const prompt = JSON.stringify(body);
    const reply = /sentence[- ](generator|building)/.test(prompt) || body.system?.includes("JSON array")
      ? JSON.stringify([
        { no: "Hunden er her.", fr: "Der Hund ist hier.", distractors: ["die"] },
        { no: "Huset er stort.", fr: "Das Haus ist gross.", distractors: ["der"] },
      ])
      : JSON.stringify({ forklaring: "Forklaring.", huskeregel: "Regel." });
    return new Response(JSON.stringify({ content: [{ type: "text", text: reply }] }));
  }),
}));

import SentenceTranslationScreen from "./SentenceTranslationScreen.jsx";
import ByggSetningenScreen from "./ByggSetningenScreen.jsx";
import OrdstokkenScreen from "./OrdstokkenScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const LEVELS = ["A1", "A1/A2", "A2", "A2/B1", "B1", "B1/B2", "B2", "C1"];
const FRENCH = /fransk|french|🇫🇷|passé composé|imparfait|subjonctif|le\/la\/les/i;
const words = [["Hund", "hund"], ["Haus", "hus"], ["Brot", "brød"], ["Buch", "bok"]]
  .map(([fr, no], i) => ({ id: i + 1, fr, no, forms: [] }));
const props = { words, grammarWords: [], isOnline: true, onBack() {}, speak() {}, onNav() {} };

let root, container;
let seen = "";
const snapshot = () => { seen += container.innerHTML; };
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
const render = async (element) => { await act(async () => { root.render(element); }); await settle(); snapshot(); };
const click = async (label) => {
  const button = [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
  expect(button, `button «${label}»`).toBeTruthy();
  await act(async () => { button.click(); });
  await settle();
  snapshot();
};
const type = async (value) => {
  const input = container.querySelector("textarea");
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  snapshot();
};
const expectNoFrench = () => {
  expect(seen).not.toMatch(FRENCH);
  expect(JSON.stringify(bodies)).not.toMatch(FRENCH);
};

beforeEach(() => {
  bodies.length = 0;
  seen = "";
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("writing exercises in Swiss German show no French, on screen or in AI prompts", () => {
  it.each(LEVELS)("translate the sentence, level %s", async (level) => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ level }));
    await render(<SentenceTranslationScreen {...props} />);
    await type("xx");
    await click("Sjekk svar");
    await type("xx");
    await click("Sjekk svar");
    await click("Få tilbakemelding");
    expect(bodies).toHaveLength(2);
    expect(bodies[0].system).toContain("Switzerland");
    expectNoFrench();
  });

  it.each(LEVELS)("build the sentence, level %s", async (level) => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ level }));
    for (const direction of ["Fra norsk", "Fra sveitsertysk"]) {
      await render(<ByggSetningenScreen key={direction} {...props} />);
      await click(direction);
      await click("Gi opp");
      await click("Få tilbakemelding");
    }
    expect(bodies).toHaveLength(4);
    expect(bodies[0].messages[0].content).toContain("Swiss Standard");
    expectNoFrench();
  });

  it("word scramble", async () => {
    await render(<OrdstokkenScreen {...props} />);
    await click("Gi opp");
    expect(seen).toContain("sveitsertysk");
    expectNoFrench();
  });
});
