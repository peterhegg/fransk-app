import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../api.js", () => ({
  proxyFetch: vi.fn(async () => {
    const reply = JSON.stringify([
      { no: "Hunden er her.", fr: "Le chien est ici.", distractors: ["la"] },
      { no: "Huset er stort.", fr: "La maison est grande.", distractors: ["le"] },
    ]);
    return new Response(JSON.stringify({ content: [{ type: "text", text: reply }] }));
  }),
}));

import ByggSetningenScreen from "./ByggSetningenScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = [{ id: 1, fr: "chien", no: "hund", forms: [] }];

let root, container;
const button = label => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = el => act(async () => { el.click(); });
const bank = () => [...container.querySelectorAll("[data-tile-bank] button")];
const used = () => bank().filter(b => b.style.visibility === "hidden");

beforeEach(async () => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<ByggSetningenScreen words={words} grammarWords={[]} isOnline speak={() => {}} onBack={() => {}} onNav={() => {}} />);
  });
  await click(button("Fra norsk"));
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("build the sentence tiles", () => {
  it("empties the answer with Tøm and keeps every tile slot", async () => {
    const tiles = bank().length;
    await click(bank()[0]);
    await click(bank()[1]);
    expect(used()).toHaveLength(2);
    expect(bank()).toHaveLength(tiles);
    expect(container.querySelectorAll("[data-placed-idx]")).toHaveLength(2);

    await click(button("Tøm"));
    expect(used()).toHaveLength(0);
    expect(container.querySelectorAll("[data-placed-idx]")).toHaveLength(0);
    expect(button("Sjekk").disabled).toBe(true);
  });
});
