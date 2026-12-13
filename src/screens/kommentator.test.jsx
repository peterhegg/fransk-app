import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import KommentatorScreen from "./KommentatorScreen.jsx";
import fr from "../languages/fr.js";
import { tokenize } from "./commentatorLogic.js";
import { loadActivityLog } from "../utils.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = fr.commentatorTemplates.slice(0, 6).map((t, i) => ({ id: i + 1, fr: t.key, no: "x", forms: [], points: 4, level: 1, goal: "tdf" }));

let root, container, spoken;
const buttons = (scope = "") => [...container.querySelectorAll(`${scope} button`)];
const button = label => buttons().find(b => b.textContent.includes(label));
const click = el => act(async () => { el.click(); });
const render = (bank) => act(async () => {
  root.render(<KommentatorScreen words={bank} grammarWords={[]} speak={t => spoken.push(t)} onBack={() => {}} onNav={() => {}} />);
});
const current = () => {
  const facts = [...container.querySelectorAll("[data-facts] dd")].map(d => d.textContent).join("|");
  return fr.commentatorTemplates.find(t => [t.who, t.what, t.where].join("|") === facts);
};
const tileText = w => w.toLowerCase();
// Taps the tiles of `sentence` in order. On level 2 the gap tile stands in for the gap word.
const place = async (sentence, gap) => {
  for (const word of tokenize(sentence)) {
    const isGap = gap && word.toLowerCase() === gap.toLowerCase();
    const tile = buttons("[data-tile-bank]").find(b => b.style.visibility !== "hidden"
      && (isGap ? /ditt ord/.test(b.textContent) || tileText(b.textContent) === container.querySelector("input").value.toLowerCase() : tileText(b.textContent) === tileText(word)));
    expect(tile, `tile «${word}»`).toBeTruthy();
    await click(tile);
  }
};
const type = value => act(async () => {
  const input = container.querySelector("input");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const feedback = () => container.querySelector("[data-feedback]")?.dataset.feedback;

beforeEach(() => {
  localStorage.clear();
  spoken = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("Du er kommentatoren", () => {
  it("says how many fitting words are needed", async () => {
    await render(words.slice(0, 2));
    expect(container.textContent).toContain("Du trenger minst 6 ord som passer i meldingene. Nå har du 2.");
  });

  it("level 1: a right line is correct, spoken and logged without touching the bank", async () => {
    const bank = JSON.stringify(words);
    await render(words);
    await click(button("Nivå 1"));
    const template = current();
    await place(template.answer);
    await click(button("Sjekk svar"));
    expect(feedback()).toBe("correct");
    expect(spoken).toEqual([template.answer]);
    expect(loadActivityLog()[0].sentences).toBe(1);
    expect(JSON.stringify(words)).toBe(bank);
  });

  it("level 1: a wrong line shows the answer at once, without a second try", async () => {
    await render(words);
    await click(button("Nivå 1"));
    const template = current();
    await click(buttons("[data-tile-bank]")[0]);
    await click(button("Sjekk svar"));
    expect(feedback()).toBe("wrong");
    expect(container.textContent).toContain(template.answer);
    expect(button("Neste")).toBeTruthy();
    spoken = [];
    for (const speaker of buttons("[data-feedback]")) await click(speaker);
    expect(spoken).toHaveLength(2); // the learner's line and the correct line
    expect(spoken[1]).toBe(template.answer);
  });

  it("level 2: a wrong typed word gets one more try", async () => {
    await render(words);
    await click(button("Nivå 2"));
    const template = current();
    expect(container.querySelector("input").getAttribute("autocorrect")).toBe("off");
    await type("zzzz");
    await place(template.answer, template.gap);
    await click(button("Sjekk svar"));
    expect(feedback()).toBe("retry");
    expect(spoken).toEqual([]);
    expect(container.querySelector("input").value).toBe("");
    await type(template.gap);
    await click(button("Sjekk svar"));
    expect(feedback()).toBe("correct");
    expect(container.textContent).toContain("Riktig nå!");
    expect(container.textContent).toContain("0/6");
    expect(spoken).toEqual([template.answer]);
  });

  it("level 2: giving up skips the second try", async () => {
    await render(words);
    await click(button("Nivå 2"));
    await click(button("Gi opp"));
    expect(feedback()).toBe("wrong");
    expect(button("Neste")).toBeTruthy();
  });

  it("logs one game session when the round is finished", async () => {
    await render(words);
    await click(button("Nivå 1"));
    for (let i = 0; i < 6; i++) {
      await click(button("Gi opp"));
      await click(button(i === 5 ? "Se resultat" : "Neste"));
    }
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(loadActivityLog()[0].games).toBe(6);
  });
});
