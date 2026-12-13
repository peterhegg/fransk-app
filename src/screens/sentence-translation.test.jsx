import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const bodies = [];
vi.mock("../api.js", () => ({
  proxyFetch: vi.fn(async (body) => {
    bodies.push(body);
    const reply = JSON.stringify([{
      no: "I dag går jeg hjem.",
      fr: "Aujourd'hui je rentre.",
      alt: ["Je rentre aujourd'hui.", 7, ""],
    }]);
    return new Response(JSON.stringify({ content: [{ type: "text", text: reply }] }));
  }),
}));

import SentenceTranslationScreen from "./SentenceTranslationScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = [{ id: 1, fr: "rentrer", no: "gå hjem", forms: [] }];

let root, container;
const answer = async (value, key = "Enter") => {
  const field = container.querySelector("textarea");
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  await act(async () => { field.dispatchEvent(event); });
  return event;
};

beforeEach(async () => {
  bodies.length = 0;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<SentenceTranslationScreen words={words} grammarWords={[]} isOnline onBack={() => {}} speak={() => {}} onNav={() => {}} />);
  });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("translate the sentence", () => {
  it("asks for alternatives in the same call", () => {
    expect(bodies).toHaveLength(1);
    expect(bodies[0].messages[0].content).toContain('"alt"');
  });

  it("sends with Enter and accepts an alternative from the AI", async () => {
    const event = await answer("Je rentre aujourd'hui");
    expect(event.defaultPrevented).toBe(true);
    expect(container.textContent).toContain("✓ Riktig!");
    expect(bodies).toHaveLength(1);
  });

  it("shows the main key when the answer is wrong", async () => {
    await answer("Bonjour");
    expect(container.textContent).toContain("Fasit: Aujourd'hui je rentre.");
  });
});
