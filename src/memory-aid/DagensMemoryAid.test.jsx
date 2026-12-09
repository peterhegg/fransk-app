import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import DagensExerciseScreen from "../components/DagensExerciseScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
const words = [{ fr: "pain", no: "brødet", phonetic: "pæ" }];
const mount = async () => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<DagensExerciseScreen title="Dagens" icon="◆" phase={0} topic={null} dailyWords={words}
      queue={[]} card={null} input="" setInput={() => {}} checked={false} result="" stats={{ correct: 0, wrong: 0 }}
      onStartExercise={() => {}} onSubmit={() => {}} onNext={() => {}} onBack={() => {}} speak={() => {}}
      screen="home" showWords={false} onNav={() => {}} exerciseRounds={1} autoPlay={false} onToggleAutoPlay={() => {}} />);
  });
};

beforeEach(() => localStorage.clear());
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("Dagens phase 0 card", () => {
  it("OFF: renders the card exactly without memory-aid elements", async () => {
    await mount();
    expect(container.querySelector("[class^='ma-'], [class*=' ma-']")).toBeNull();
    expect(container.textContent).toContain("pain");
    expect(container.textContent).not.toContain("Huskehjelp");
    expect(container.querySelectorAll("input")).toHaveLength(2);
  });
  it("ON: adds picture, hook and gendered article, keeps both inputs", async () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ memoryAid: true }));
    await mount();
    expect(container.querySelector(".ma-picture").textContent).toBe("🥖");
    expect(container.querySelector(".ma-gender-m .ma-article").textContent.trim()).toBe("le");
    expect(container.textContent).toContain("Huskehjelp");
    expect(container.querySelectorAll("input")).toHaveLength(2);
  });
});
