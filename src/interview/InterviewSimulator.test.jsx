import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import InterviewSimulator from "./InterviewSimulator.jsx";
import { handleBackPress } from "../components/frame/backGuard.js";

vi.mock("../hooks/useVoiceRecognition.jsx", () => ({
  useVoiceRecognition: () => ({ status: "unsupported", error: null, startListening: vi.fn(), stopListening: vi.fn() }),
  micErrorText: () => "",
}));
vi.mock("../tts.js", () => ({ speak: vi.fn(), stop: vi.fn() }));
vi.mock("./simulator.js", async (importOriginal) => ({
  ...(await importOriginal()),
  requestTurn: vi.fn(async () => ({ fr: "Oui.", no: "Ja." })),
}));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container, onBack;
beforeEach(async () => {
  localStorage.clear();
  onBack = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<InterviewSimulator onBack={onBack} />); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const click = async (label) => {
  const b = [...container.querySelectorAll("button")].find(x => x.textContent.includes(label));
  await act(async () => { b.click(); });
};
const back = () => act(async () => { expect(handleBackPress()).toBe(true); });
const dialog = (name) => container.querySelector(`[role="dialog"][aria-label="${name}"]`);

describe("InterviewSimulator phone back", () => {
  it("leaves directly from the intro and from an empty chat", async () => {
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
    await click("Start intervjuet");
    await back();
    expect(dialog("Avslutte intervjuet?")).toBeNull();
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  it("opens the screen's own confirm after a question and closes it again", async () => {
    await click("Start intervjuet");
    await click("Pourriez-vous répéter ?");
    await back();
    expect(dialog("Avslutte intervjuet?")).not.toBeNull();
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    await back();
    expect(dialog("Avslutte intervjuet?")).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
  });

  it("closes the question picker first", async () => {
    await click("Start intervjuet");
    await click("Spørsmål");
    expect(dialog("Velg spørsmål")).not.toBeNull();
    await back();
    expect(dialog("Velg spørsmål")).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
  });
});
