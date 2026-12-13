import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect } from "vitest";
import { OptionButton, PromptLabel } from "./GameUI.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function render(node) {
  const container = document.createElement("div");
  act(() => createRoot(container).render(node));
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
