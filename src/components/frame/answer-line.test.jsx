import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("../../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
}));

const { speak } = await import("../../tts.js");
const { AnswerLine } = await import("./FeedbackBox.jsx");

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

describe("AnswerLine", () => {
  it("lets a French answer be tapped to hear it, without playing it by itself", () => {
    const c = render(<AnswerLine label="Riktig svar:" strong lang="fr">le chat</AnswerLine>);
    expect(speak).not.toHaveBeenCalled();
    act(() => c.querySelector("button").click());
    expect(speak).toHaveBeenCalledWith("le chat", expect.anything());
  });

  it("keeps a typed (possibly misspelled) answer silent unless asked", () => {
    expect(render(<AnswerLine label="Du svarte:" lang="fr">le chatt</AnswerLine>).querySelector("button")).toBeNull();
    expect(render(<AnswerLine label="Du svarte:" lang="fr" speak>le chien</AnswerLine>).querySelector("button")).not.toBeNull();
  });

  it("keeps Norwegian answers as plain text", () => {
    const c = render(<AnswerLine label="Riktig svar:" strong lang="no">katten</AnswerLine>);
    expect(c.querySelector("button")).toBeNull();
  });
});
