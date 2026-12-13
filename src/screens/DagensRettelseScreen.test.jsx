import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import DagensRettelseScreen from "./DagensRettelseScreen.jsx";

globalThis.React = React; // vitest.config has no React plugin; components rely on the automatic runtime
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); });

describe("DagensRettelseScreen", () => {
  it("speaks the word from the button on the prompt card", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99); // keeps the to-Norwegian card first
    const speak = vi.fn();
    act(() => {
      root.render(<DagensRettelseScreen words={[]} setWords={() => {}} worstWords={[{ fr: "la maison", no: "huset" }]} onBack={() => {}} speak={speak} onNav={() => {}} />);
    });
    const button = container.querySelector('button[aria-label="Hør: la maison"]');
    act(() => { button.click(); });
    expect(speak).toHaveBeenCalledWith("la maison", 0.85);
  });

  it("gives one more try, and both tries count for the word", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    let words = [{ id: 1, fr: "la maison", no: "huset", points: 3, phonetic: "" }];
    const setWords = vi.fn(fn => { words = fn(words); });
    const render = () => act(() => {
      root.render(<DagensRettelseScreen words={words} setWords={setWords} worstWords={[{ fr: "la maison", no: "huset" }]} onBack={() => {}} speak={() => {}} onNav={() => {}} />);
    });
    const type = (value) => {
      const input = container.querySelector("input");
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
      render();
    };
    render();
    type("zzzzzzzz");
    expect(container.querySelector("[data-feedback]").getAttribute("data-feedback")).toBe("retry");
    type("huset");
    expect(container.textContent).toContain("Riktig nå!");
    expect(setWords).toHaveBeenCalledTimes(2);
  });
});
