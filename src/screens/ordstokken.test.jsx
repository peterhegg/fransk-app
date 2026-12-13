import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import OrdstokkenScreen from "./OrdstokkenScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = ["maison", "chien", "table", "livre"]
  .map((fr, i) => ({ id: i + 1, fr, no: `ord ${i + 1}`, forms: [] }));

let root, container, speak, onBack;
const button = label => [...container.querySelectorAll("button")].find(b => b.textContent.trim() === label);
const click = el => act(async () => { el.click(); });
const bank = () => [...container.querySelectorAll("[data-bank-letter]")];
const target = () => words[Number(container.textContent.match(/ord (\d)/)[1]) - 1].fr;
const spell = async (word) => {
  for (const ch of word) await click(bank().find(b => !b.disabled && b.textContent.toLowerCase() === ch));
};

beforeEach(async () => {
  speak = vi.fn();
  onBack = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<OrdstokkenScreen words={words} grammarWords={[]} speak={speak} onBack={onBack} onNav={() => {}} />);
  });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("word scramble check button", () => {
  it("does not check before Sjekk is pressed", async () => {
    expect(button("Sjekk svar").disabled).toBe(true);
    await spell(target());
    expect(container.textContent).not.toContain("Riktig");
    expect(speak).not.toHaveBeenCalled();
    expect(button("Sjekk svar").disabled).toBe(false);

    await click(button("Sjekk svar"));
    expect(container.textContent).toContain("Riktig!");
    expect(container.textContent).toContain("1/4");
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("marks a wrong spelling only after Sjekk", async () => {
    await spell([...target()].reverse().join(""));
    expect(container.textContent).not.toContain("Riktig svar:");
    await click(button("Sjekk svar"));
    expect(container.textContent).toContain("Riktig svar:");
  });

  it("empties the answer with Tøm", async () => {
    const letters = bank().length;
    await spell(target().slice(0, 2));
    expect(bank().filter(b => b.disabled)).toHaveLength(2);
    await click(button("Tøm"));
    expect(bank().filter(b => b.disabled)).toHaveLength(0);
    expect(bank()).toHaveLength(letters);
    expect(container.textContent).toContain("Trykk bokstaver nedenfor");
  });
});

describe("leaving the word scramble", () => {
  it("leaves at once before an answer and asks after one", async () => {
    await click(button("← Tilbake"));
    expect(onBack).toHaveBeenCalledTimes(1);
    await click(button("Gi opp"));
    await click(button("← Tilbake"));
    expect(container.textContent).toContain("Vil du avslutte øvelsen?");
    expect(onBack).toHaveBeenCalledTimes(1);
    await click(button("Avslutt"));
    expect(onBack).toHaveBeenCalledTimes(2);
  });
});

describe("word scramble with too few words", () => {
  it("says how many usable words are needed and how many there are", async () => {
    await act(async () => {
      root.render(<OrdstokkenScreen key="few" words={words.slice(0, 2)} grammarWords={[]} speak={speak} onBack={() => {}} onNav={() => {}} />);
    });
    expect(container.textContent).toContain("Du trenger minst 3 enkeltord. Nå har du 2.");
  });
});
