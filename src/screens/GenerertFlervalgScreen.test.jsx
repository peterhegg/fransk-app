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
    const answer = (option) => { click(option); click("Bekreft svar"); };
    answer("galt a1");
    click("Neste →");
    answer("riktig 2");
    click("Neste →");
    expect(container.textContent).toContain("spørsmål 1");
    answer("galt a1");
    click("Se resultat");
    expect(container.textContent).toContain("Runden er ferdig!");
  });
});
