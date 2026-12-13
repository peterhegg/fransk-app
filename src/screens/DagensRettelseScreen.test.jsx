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
    const button = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Les opp"));
    act(() => { button.click(); });
    expect(speak).toHaveBeenCalledWith("la maison");
  });
});
