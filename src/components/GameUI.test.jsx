import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, afterEach } from "vitest";
import { OptionButton, PromptLabel } from "./GameUI.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Roots are unmounted after each test so React never commits once the test
// environment is gone (slow CI runs otherwise throw "window is not defined").
const roots = [];
afterEach(() => { act(() => roots.splice(0).forEach((r) => r.unmount())); });

function render(node) {
  const container = document.createElement("div");
  const root = createRoot(container);
  roots.push(root);
  act(() => root.render(node));
  return container;
}

describe("shared game pieces", () => {
  it("marks right and wrong options with an icon, not only colour", () => {
    for (const state of ["correct", "reveal", "wrong"]) {
      expect(render(<OptionButton state={state}>le chat</OptionButton>).querySelector("svg"), state).not.toBeNull();
    }
    expect(render(<OptionButton>le chat</OptionButton>).querySelector("svg")).toBeNull();
  });

  it("does not put labels in capital letters", () => {
    expect(render(<PromptLabel>Si det</PromptLabel>).firstChild.style.textTransform).toBe("");
  });
});
