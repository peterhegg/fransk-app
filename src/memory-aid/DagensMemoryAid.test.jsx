import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import DagensExerciseScreen from "../components/DagensExerciseScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
let words = [{ fr: "pain", no: "brødet", phonetic: "pæ" }];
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
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); words = [{ fr: "pain", no: "brødet", phonetic: "pæ" }]; });

const aidReply = () => new Response(JSON.stringify({ content: [{ type: "text", text: '{"keyword":"en plass","scene":"Du tar en plass i køen.","emoji":"","gender":""}' }] }), { status: 200 });
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });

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

  it("ON, German: cached aid shows without le/la", async () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ memoryAid: true }));
    localStorage.setItem("sprakappen-lang", "de-CH");
    localStorage.setItem("fransk-memory-aid-cache", JSON.stringify({ Hund: { keyword: "hund", scene: "En hund bjeffer.", emoji: "", gender: "m" } }));
    words = [{ fr: "Hund", no: "hunden", phonetic: "hunt" }];
    await mount();
    expect(container.textContent).toContain("En hund bjeffer.");
    expect(container.querySelector(".ma-article")).toBeNull();
  });

  it("ON: avansert 2 (core3) word gets its aid generated automatically, once", async () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ memoryAid: true }));
    const fetchMock = vi.fn(async () => aidReply());
    vi.stubGlobal("fetch", fetchMock);
    words = [{ fr: "en lice", no: "i konkurransen", phonetic: "å lis", goal: "core3" }];
    await mount();
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("Du tar en plass i køen.");
  });
  it("ON: words from other goals are not auto-generated", async () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ memoryAid: true }));
    const fetchMock = vi.fn(async () => aidReply());
    vi.stubGlobal("fetch", fetchMock);
    words = [{ fr: "boulangerie", no: "bakeriet", phonetic: "bulåsjri", goal: "everyday" }];
    await mount();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Lag huskehjelp");
  });
  it("OFF: core3 word triggers no request", async () => {
    const fetchMock = vi.fn(async () => aidReply());
    vi.stubGlobal("fetch", fetchMock);
    words = [{ fr: "en lice", no: "i konkurransen", phonetic: "å lis", goal: "core3" }];
    await mount();
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
