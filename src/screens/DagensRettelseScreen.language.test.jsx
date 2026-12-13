import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";

// content.js resolves the language at import time, so pick it before any import.
const bodies = vi.hoisted(() => {
  localStorage.setItem("sprakappen-lang", "de-CH");
  return [];
});

vi.mock("../api.js", () => ({
  proxyFetch: vi.fn(async (body) => {
    bodies.push(body);
    return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ forklaring: "Forklaring.", huskeregel: "Regel." }) }] }));
  }),
}));
vi.mock("../constants.js", async (original) => ({ ...(await original()), PROXY_URL: "http://proxy.test" }));

import DagensRettelseScreen from "./DagensRettelseScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView = () => {};

let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); bodies.length = 0; });

async function hintPrompt(answers) {
  vi.spyOn(Math, "random").mockReturnValue(0.99); // keeps the to-Norwegian card first
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => { root.render(<DagensRettelseScreen words={[]} setWords={() => {}} worstWords={[{ fr: "das Haus", no: "huset" }]} onBack={() => {}} speak={() => {}} onNav={() => {}} />); });
  for (const value of answers) {
    const input = container.querySelector("input");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
  }
  const button = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Få tilbakemelding"));
  await act(async () => { button.click(); });
  return JSON.stringify(bodies);
}

describe("DagensRettelseScreen AI prompt in German", () => {
  it.each([
    ["a wrong answer", ["zzzzzzzz", "zzzzzzzz"]],
    ["a right answer", ["huset"]],
  ])("names only German after %s", async (_, answers) => {
    const prompt = await hintPrompt(answers);
    expect(prompt).toContain("tysk");
    expect(prompt).not.toMatch(/fransk|french|français/i);
  });
});
