import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { handleBackPress } from "../components/frame/backGuard.js";

vi.mock("../api.js", () => ({
  SERVICE_UNREACHABLE_MSG: "unreachable",
  proxyFetch: vi.fn(async () => {
    const story = {
      full: "Le chat dort.",
      segments: [{ text: "Le ", blank: false }, { text: "chat", blank: true }, { text: " ", blank: false }, { text: "dort", blank: true }, { text: ".", blank: false }],
      answers: ["chat", "dort"],
    };
    return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(story) }] }));
  }),
}));
vi.mock("../tts.js", async original => ({ ...(await original()), speak: vi.fn(), stop: vi.fn(), isSpeaking: () => false, isSpeakingText: () => false }));

import HistoriediktatScreen from "./HistoriediktatScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container, onBack;
const button = text => [...container.querySelectorAll("button")].find(b => b.textContent.includes(text));
const click = text => act(async () => { button(text).click(); });
const back = () => act(async () => { handleBackPress(); });
const type = (input, value) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const dialog = () => container.querySelector("[role=alertdialog]");

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = () => {};
  onBack = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<HistoriediktatScreen words={[{ fr: "le chat", no: "katten" }]} onBack={onBack} isOnline onNav={() => {}} />));
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe.each([["Enkel"], ["Avansert"]])("story dictation, %s", mode => {
  it("checks answers, marks them with icons and can try again", async () => {
    await click(mode);
    await click("Klar til å fylle inn");
    const [first, second] = container.querySelectorAll("input");
    await type(first, "Chat");
    await type(second, "dor");
    await click("Sjekk svar");
    expect(container.querySelector('[data-result="correct"] [aria-label="Riktig!"] svg')).not.toBeNull();
    expect(container.querySelector('[data-result="wrong"]').textContent).toContain("dort");
    expect(container.querySelector('[data-result="wrong"]').textContent).toContain("Du svarte: dor");
    expect(button("Ny historie")).toBeTruthy();
    await click("Prøv igjen");
    expect([...container.querySelectorAll("input")].map(i => i.value)).toEqual(["", ""]);
  });

  it("asks before leaving once something is typed", async () => {
    await click(mode);
    await click("Klar til å fylle inn");
    await type(container.querySelector("input"), "ch");
    await back();
    expect(dialog()).toBeNull();
    await back();
    expect(dialog().textContent).toContain("Runden blir ikke lagret.");
    await back();
    expect(dialog()).toBeNull();
    await click("← Tilbake");
    await click("Avslutt");
    expect(button("Avansert")).toBeTruthy();
    expect(onBack).not.toHaveBeenCalled();
  });
});

describe("story dictation, counting", () => {
  const today = () => JSON.parse(localStorage.getItem("fransk-activity-log") || "[]").at(-1);
  const fill = async (a, b) => {
    const [first, second] = container.querySelectorAll("input");
    await type(first, a);
    await type(second, b);
    await click("Sjekk svar");
  };

  it("counts a story and each of its words once, also after «Prøv igjen»", async () => {
    await click("Enkel");
    await click("Klar til å fylle inn");
    await fill("chat", "dor");
    expect(today()).toMatchObject({ games: 2, answers: 1, vocab: 1, sentences: 1 });
    await click("Prøv igjen");
    await fill("chat", "dor");
    expect(today()).toMatchObject({ games: 2, answers: 1, vocab: 1, sentences: 1 });
    await click("Prøv igjen");
    await fill("chat", "dort"); // the word that was wrong before counts when it is right
    expect(today()).toMatchObject({ games: 2, answers: 2, vocab: 2, sentences: 2 });
  });

  it("counts a new story again", async () => {
    await click("Enkel");
    await click("Klar til å fylle inn");
    await fill("chat", "dort");
    await click("Ny historie");
    await click("Klar til å fylle inn");
    await fill("chat", "dort");
    expect(today()).toMatchObject({ games: 4, answers: 4 });
  });
});

describe("story dictation, leaving early", () => {
  it("goes straight back when nothing is typed", async () => {
    await click("Enkel");
    await back();
    expect(dialog()).toBeNull();
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
