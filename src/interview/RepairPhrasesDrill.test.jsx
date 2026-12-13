import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import RepairPhrasesDrill from "./RepairPhrasesDrill.jsx";
import { handleBackPress } from "../components/frame/backGuard.js";

vi.mock("../tts.js", () => ({ speak: vi.fn(), stop: vi.fn() }));
vi.mock("../pronunciation/support.js", () => ({ recordingSupported: () => false }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container, onBack;
beforeEach(async () => {
  localStorage.clear();
  onBack = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<RepairPhrasesDrill onBack={onBack} />); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const buttons = () => [...container.querySelectorAll("button")];
const click = async (b) => { await act(async () => { b.click(); }); };
const byText = (label) => buttons().find(b => b.textContent.includes(label));
// The answer options follow the header's back button.
const answer = () => click(buttons()[1]);
const back = () => act(async () => { expect(handleBackPress()).toBe(true); });
const dialog = () => container.querySelector('[role="alertdialog"]');

describe("RepairPhrasesDrill back button", () => {
  it("leaves directly before the first answer", async () => {
    await back();
    expect(dialog()).toBeNull();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("asks after an answer, from the phone and on screen alike", async () => {
    await answer();
    await back();
    expect(dialog().textContent).toContain("Vil du avslutte øvelsen?");
    await back();
    expect(dialog()).toBeNull();
    await click(byText("← Avslutt"));
    expect(dialog()).not.toBeNull();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("leaves directly from the result", async () => {
    while (!byText("Én runde til")) {
      await answer();
      await click(byText("Neste") || byText("Se resultat"));
    }
    await back();
    expect(dialog()).toBeNull();
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
