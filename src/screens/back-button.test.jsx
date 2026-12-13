// The phone's back button goes one step up, like the back button on screen.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../tts.js", async original => ({ ...(await original()), speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false }));
vi.mock("../components/Tutor/Tutor.jsx", () => ({ TutorAnimated: () => null }));
vi.mock("../pronunciation/support.js", () => ({ recordingSupported: () => false }));

import GrammatikkTeoriScreen from "./GrammatikkTeoriScreen.jsx";
import InterviewScreen from "./InterviewScreen.jsx";
import { handleBackPress } from "../components/frame/backGuard.js";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container, onBack;
beforeEach(() => {
  localStorage.clear();
  onBack = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const render = (element) => act(async () => { root.render(element); });
const byText = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (label) => act(async () => { byText(label).click(); });
const back = () => act(async () => { expect(handleBackPress()).toBe(true); });
const shows = (text) => vi.waitFor(() => expect(container.textContent).toContain(text));

const MENU = "Øv på intervju på fransk";
const LIST = "Klar = ";

describe("Intervju and Spørsmålstrening", () => {
  const open = (initialView) => render(<InterviewScreen onBack={onBack} initialView={initialView} />);

  it("leaves the menu one step", async () => {
    await open();
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("goes from a question to the list, to the menu, then out", async () => {
    await open();
    await click("Spørsmålstrening");
    await shows(LIST);
    await click("Start");
    await shows("Si spørsmålet høyt");
    await back();
    await shows(LIST);
    await back();
    await shows(MENU);
    expect(onBack).not.toHaveBeenCalled();
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("goes from the question Dagens økt opened to the list, then out", async () => {
    await open("practice");
    await shows("Si spørsmålet høyt");
    await back();
    await shows(LIST);
    expect(onBack).not.toHaveBeenCalled();
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe("Grammatikkteori", () => {
  it("goes from a lesson to the list, then out", async () => {
    await render(<GrammatikkTeoriScreen onBack={onBack} isOnline onNav={() => {}} />);
    await click("Maskulin og feminin");
    await back();
    expect(byText("Maskulin og feminin")).toBeTruthy();
    expect(container.querySelector('[aria-label="Hør: le livre"]')).toBeNull();
    expect(onBack).not.toHaveBeenCalled();
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
