import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React; // vitest.config has no React plugin; components rely on the automatic runtime
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const rec = { startRecording: vi.fn(), result: { wav: new Uint8Array(44 + 32000), durationSec: 1, heardSpeech: true } };
const api = { assess: vi.fn(), coach: vi.fn() };

vi.mock("../pronunciation/recorder.js", () => ({ startRecording: (...a) => rec.startRecording(...a) }));
vi.mock("../pronunciation/client.js", async (orig) => ({
  ...(await orig()),
  assessPronunciation: (...a) => api.assess(...a),
  fetchCoaching: (...a) => api.coach(...a),
}));
vi.mock("../tts.js", () => ({ speak: vi.fn(), stop: vi.fn() }));

const { default: PronunciationCoach } = await import("./PronunciationCoach.jsx");
const { PronounceError } = await import("../pronunciation/client.js");

const RESULT = {
  ok: true, recognized: "la rue", durationSec: 1,
  scores: { pron: 62, accuracy: 60, fluency: 90, completeness: 100 },
  words: [{ word: "la", accuracy: 95, error: "None", phonemes: null }, { word: "rue", accuracy: 41, error: "Mispronunciation", phonemes: null }],
  hasPhonemes: false,
};

let root, container;
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
const click = async (label) => {
  const el = [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
  expect(el, `button "${label}"`).toBeTruthy();
  await act(async () => { el.click(); });
  await flush();
};
const mount = async (props = {}) => {
  await act(async () => { root.render(<PronunciationCoach referenceText="la rue" kind="sentence" {...props} />); });
};

beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  rec.startRecording.mockReset().mockResolvedValue({ stop: async () => rec.result, cancel: vi.fn() });
  api.assess.mockReset().mockResolvedValue(RESULT);
  api.coach.mockReset().mockResolvedValue({ summary: "Nesten!", tips: [{ focus: "rue", tip: "Rund leppene." }] });
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("PronunciationCoach", () => {
  it("tells the user audio goes to Azure and needs a first-use OK before recording", async () => {
    await mount();
    expect(container.textContent).toContain("Microsoft Azure");
    expect(rec.startRecording).not.toHaveBeenCalled();
    await click("OK – start opptak");
    expect(rec.startRecording).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("fransk-pronunciation-consent")).toBe("1");
  });

  it("records, scores, colour-codes words with icons and shows coaching", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    const onResult = vi.fn();
    await mount({ onResult, onNext: vi.fn() });
    await click("Si det");
    expect(container.textContent).toContain("Stopp");
    await click("Stopp");
    expect(api.assess).toHaveBeenCalledWith(expect.objectContaining({ referenceText: "la rue" }));
    expect(container.textContent).toContain("Nesten! 62/100");
    const chips = [...container.querySelectorAll("button[aria-pressed]")];
    expect(chips.map(c => c.getAttribute("aria-label"))).toEqual(["la, 95 av 100, bra", "rue, 41 av 100, øv mer"]);
    expect(container.textContent).toContain("Rund leppene.");
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ passed: false, pron: 62 }));
    expect(JSON.parse(localStorage.getItem("fransk-pronunciation-log")).attempts).toHaveLength(1);
    // Failed attempt: retry is primary, next is secondary.
    const labels = [...container.querySelectorAll("button:not([aria-pressed])")].map(b => b.textContent);
    expect(labels.indexOf("🎙 Prøv igjen")).toBeLessThan(labels.indexOf("Neste →"));
    await click("rue");
    expect(container.textContent).toContain("Fasit");
  });

  it("does not call Azure or log when nothing was heard", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    rec.result = { ...rec.result, heardSpeech: false };
    await mount();
    await click("Si det");
    await click("Stopp");
    rec.result = { ...rec.result, heardSpeech: true };
    expect(api.assess).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Hørte ikke noe");
    expect(localStorage.getItem("fransk-pronunciation-log")).toBeNull();
  });

  it("hands over to the fallback when Azure is over budget, but not for a rate limit", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    const onUnavailable = vi.fn();
    api.assess.mockRejectedValueOnce(new PronounceError("azure_daily_limit", 429));
    await mount({ onUnavailable });
    await click("Si det");
    await click("Stopp");
    expect(onUnavailable).toHaveBeenCalledWith("azure_daily_limit");

    onUnavailable.mockClear();
    api.assess.mockRejectedValueOnce(new PronounceError("rate_limited", 429));
    expect(container.textContent).toContain("ikke tilgjengelig");
    await click("Prøv igjen");
    await click("Stopp");
    expect(onUnavailable).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Vent et minutt");
  });

  it("falls back when the microphone is blocked", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    rec.startRecording.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "not-allowed" }));
    const onUnavailable = vi.fn();
    await mount({ onUnavailable });
    await click("Si det");
    expect(onUnavailable).toHaveBeenCalledWith("mic-blocked");
  });
});
