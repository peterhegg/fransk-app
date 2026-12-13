import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import LydbiterScreen from "./LydbiterScreen.jsx";
import fr from "../languages/fr.js";
import { splitChunks } from "./soundChunkLogic.js";
import { loadActivityLog } from "../utils.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const WORDS = ["beaucoup", "oiseau", "champion", "fille", "montagne", "équipe", "voiture", "maison"];
const bank = WORDS.map((w, i) => ({ id: i + 1, fr: `la ${w}`, no: `ord ${i}`, points: 4, level: 1 }));

let root, container, spoken;
const buttons = (scope = "") => [...container.querySelectorAll(`${scope} button`)];
const button = label => buttons().find(b => b.textContent.includes(label));
const click = el => act(async () => { el.click(); });
const render = (words) => act(async () => {
  root.render(<LydbiterScreen words={words} grammarWords={[]} speak={t => spoken.push(t)} onBack={() => {}} onNav={() => {}} />);
});
const current = () => WORDS[Number(container.querySelector("[data-meaning]").textContent.split(" ")[1])];
const place = async (word) => {
  for (const chunk of splitChunks(word, fr.soundChunks)) {
    const tile = buttons("[data-tile-bank]").find(b => b.style.visibility !== "hidden" && b.textContent === chunk);
    expect(tile, `tile «${chunk}»`).toBeTruthy();
    await click(tile);
  }
};
const feedback = () => container.querySelector("[data-feedback]")?.dataset.feedback;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  spoken = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

describe("Lydbiter", () => {
  it("shows the real number when too few words fit", async () => {
    await render(bank.slice(0, 3));
    expect(container.textContent).toContain("Du trenger minst 8 ord som kan deles i lydbiter. Nå har du 3.");
  });

  it("reads the word, accepts it built right and logs without touching the bank", async () => {
    const before = JSON.stringify(bank);
    await render(bank);
    await act(async () => { vi.advanceTimersByTime(400); });
    const word = current();
    expect(spoken).toEqual([word]);
    expect(button("Sjekk svar").disabled).toBe(true);
    await place(word);
    await click(button("Sjekk svar"));
    expect(feedback()).toBe("correct");
    expect(spoken).toEqual([word, `la ${word}`]);
    expect(loadActivityLog()[0].sentences).toBe(1);
    expect(JSON.stringify(bank)).toBe(before);
  });

  it("removes a tile, empties the line and keeps the slots", async () => {
    await render(bank);
    const count = buttons("[data-tile-bank]").length;
    await click(buttons("[data-tile-bank]")[0]);
    await click(buttons("[data-tile-bank]")[1]);
    await click(buttons("[data-answer-zone]")[0]);
    expect(buttons("[data-answer-zone]")).toHaveLength(1);
    await click(button("Tøm"));
    expect(buttons("[data-answer-zone]")).toHaveLength(0);
    expect(buttons("[data-tile-bank]")).toHaveLength(count);
  });

  it("gives no second try on a wrong answer", async () => {
    await render(bank);
    const word = current();
    await click(buttons("[data-tile-bank]")[0]);
    await click(button("Sjekk svar"));
    expect(feedback()).toBe("wrong");
    expect(container.textContent).toContain(`la ${word}`);
    expect(button("Neste")).toBeTruthy();
  });

  it("logs one game session when the round is finished", async () => {
    await render(bank);
    for (let i = 0; i < 8; i++) {
      await click(button("Gi opp"));
      await click(button(i === 7 ? "Se resultat" : "Neste"));
    }
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(loadActivityLog()[0].games).toBe(8);
  });
});
