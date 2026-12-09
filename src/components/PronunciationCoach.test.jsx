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
const usage = { fetch: vi.fn(async () => null), note: vi.fn(), invalidate: vi.fn() };
vi.mock("../pronunciation/usage.js", async (orig) => ({
  ...(await orig()),
  fetchAzureUsage: (...a) => usage.fetch(...a),
  noteAzureAttempt: (...a) => usage.note(...a),
  invalidateAzureUsage: (...a) => usage.invalidate(...a),
}));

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
  usage.fetch.mockReset().mockResolvedValue(null);
  usage.note.mockReset();
  usage.invalidate.mockReset();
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

  it("records, scores and gives one honest line when Azure has word scores only", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    const onResult = vi.fn();
    await mount({ onResult, onNext: vi.fn() });
    await click("Si det");
    expect(container.textContent).toContain("Stopp");
    await click("Stopp");
    expect(api.assess).toHaveBeenCalledWith(expect.objectContaining({ referenceText: "la rue" }));
    expect(container.textContent).toContain("Nesten!");
    expect(container.textContent).toContain("62 av 100");
    expect(container.textContent).not.toContain("/100");
    const chips = [...container.querySelectorAll("button[aria-pressed]")];
    expect(chips.map(c => c.getAttribute("aria-label"))).toEqual(["la, bra", "rue, øv mer"]);
    expect(container.textContent).toContain("Hør «rue» sakte, og si det etter.");
    expect(api.coach).not.toHaveBeenCalled(); // no phoneme data → nothing for Claude to say
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ passed: false, pron: 62 }));
    expect(JSON.parse(localStorage.getItem("fransk-pronunciation-log")).attempts).toHaveLength(1);
    expect(usage.note).toHaveBeenCalledWith(1); // the usage meter follows the attempt
    // Failed attempt: retry is primary, next is secondary.
    const labels = [...container.querySelectorAll("button:not([aria-pressed])")].map(b => b.textContent);
    expect(labels.indexOf("🎙 Prøv igjen")).toBeLessThan(labels.indexOf("Neste →"));
    await click("rue");
    expect(container.textContent).toContain("Fasit");
    // Extra hints are closed by default.
    const more = [...container.querySelectorAll("button")].find(b => b.textContent === "Vis mer");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("Vanlig for nordmenn");
    await click("Vis mer");
    expect(container.textContent).toContain("Vanlig for nordmenn i «rue»");
  });

  it("asks Claude only when Azure measured sounds, with the level and nothing else from the profile", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    localStorage.setItem("fransk-user-profile", JSON.stringify({ level: "A2", name: "Testnavn", readingMode: true }));
    const withSounds = { ...RESULT, words: [RESULT.words[0], { ...RESULT.words[1], phonemes: [{ ph: "ʁ", accuracy: 30 }, { ph: "y", accuracy: 60 }] }] };
    api.assess.mockResolvedValueOnce(withSounds);
    api.coach.mockResolvedValueOnce({ tips: [{ word: "rue", tip: "Si r-en bak i halsen, som en lett gurgling. Ikke rull den med tungen, og hold leppene stille." }] });
    await mount();
    await click("Si det");
    await click("Stopp");
    const sent = api.coach.mock.calls[0][0];
    expect(sent.level).toBe("A2");
    expect(JSON.stringify(sent)).not.toContain("Testnavn");
    expect(container.textContent).toContain("Si r-en bak i halsen, som en lett gurgling.");
    expect(container.textContent).not.toContain("Ikke rull den");
  });

  it("praises a score of 85 or more without tips", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    api.assess.mockResolvedValueOnce({ ...RESULT, scores: { pron: 91 }, words: [{ word: "la", accuracy: 93, error: "None" }, { word: "rue", accuracy: 88, error: "None" }] });
    await mount({ onNext: vi.fn() });
    await click("Si det");
    await click("Stopp");
    expect(container.textContent).toContain("✓ Bra!");
    expect(container.textContent).toContain("91 av 100");
    expect(container.textContent).not.toContain("Hør «");
    expect(container.textContent).not.toContain("Vis mer");
    expect(api.coach).not.toHaveBeenCalled();
    const buttons = [...container.querySelectorAll("button:not([aria-pressed])")].map(b => b.textContent);
    expect(buttons.indexOf("Neste →")).toBeLessThan(buttons.indexOf("🎙 Prøv igjen")); // next is primary
  });

  it("shows progress on the same text and keeps 'Prøv igjen' first under 85", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    api.assess.mockResolvedValueOnce({ ...RESULT, scores: { pron: 66 } }).mockResolvedValueOnce({ ...RESULT, scores: { pron: 80 } });
    await mount({ onNext: vi.fn() });
    await click("Si det");
    await click("Stopp");
    expect(container.textContent).not.toContain("Bedre enn sist");
    let buttons = [...container.querySelectorAll("button:not([aria-pressed])")].map(b => b.textContent);
    expect(buttons.indexOf("🎙 Prøv igjen")).toBeLessThan(buttons.indexOf("Neste →"));
    await click("Prøv igjen");
    await click("Stopp");
    expect(container.textContent).toContain("Bedre enn sist: 66 → 80");
    // Second try passed (≥ 70): next becomes the main button.
    buttons = [...container.querySelectorAll("button:not([aria-pressed])")].map(b => b.textContent);
    expect(buttons.indexOf("Neste →")).toBeLessThan(buttons.indexOf("🎙 Prøv igjen"));
  });

  it("adds 'listen slowly and try again' under 60", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    api.assess.mockResolvedValueOnce({ ...RESULT, scores: { pron: 45 } });
    await mount();
    await click("Si det");
    await click("Stopp");
    expect(container.textContent).toContain("✗ Øv mer");
    expect(container.textContent).toContain("Hør sakte, og prøv igjen.");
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
    expect(usage.invalidate).toHaveBeenCalledTimes(1);
    expect(usage.note).not.toHaveBeenCalled();

    onUnavailable.mockClear();
    api.assess.mockRejectedValueOnce(new PronounceError("rate_limited", 429));
    expect(container.textContent).toContain("Dagens grense for uttalemåling er nådd");
    await click("Prøv igjen");
    await click("Stopp");
    expect(onUnavailable).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Vent et minutt");
  });

  it("says the monthly Azure quota is used and hands over to the fallback", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    const onUnavailable = vi.fn();
    api.assess.mockRejectedValueOnce(new PronounceError("azure_monthly_limit", 429));
    await mount({ onUnavailable });
    await click("Si det");
    await click("Stopp");
    expect(onUnavailable).toHaveBeenCalledWith("azure_monthly_limit");
    expect(container.textContent).toContain("Azure-kvoten for måneden er brukt");
  });

  it("shows the usage meter in the idle view only when a limit is close", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    const of = (monthSeconds) => ({ today: { calls: 1, seconds: 60, callsLimit: 400, secondsLimit: 1800 }, month: { calls: 5, seconds: monthSeconds, secondsLimit: 16200 } });
    usage.fetch.mockResolvedValue(of(3600));
    await mount();
    await flush();
    expect(container.textContent).not.toContain("Azure denne måneden");
    await act(async () => { root.unmount(); });
    root = createRoot(container);
    usage.fetch.mockResolvedValue(of(15000));
    await mount();
    await flush();
    expect(container.textContent).toContain("Azure denne måneden: 4,2 av 4,5 t");
    expect(container.textContent).toContain("Snart brukt opp");
  });

  it("says Azure could not find the word, not 'too quiet', on NoMatch", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    api.assess.mockRejectedValueOnce(Object.assign(new PronounceError("no_speech", 422), { recognitionStatus: "NoMatch" }));
    await mount();
    await click("Si det");
    await click("Stopp");
    expect(container.textContent).toContain("Uttalemåleren fant ikke ordet");
  });

  it("falls back when the microphone is blocked", async () => {
    localStorage.setItem("fransk-pronunciation-consent", "1");
    rec.startRecording.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "not-allowed" }));
    const onUnavailable = vi.fn();
    await mount({ onUnavailable });
    await click("Si det");
    expect(onUnavailable).toHaveBeenCalledWith("mic-blocked");
  });

  describe("hidden diagnostics panel", () => {
    const DIAG = {
      client: { outcome: "ok", httpStatus: 200, code: null, ms: 900 },
      audio: { wavBytes: 32044, seconds: 1, base64Chars: 42728 },
      worker: { workerMs: 600, azure: { status: 200, ms: 550, attempts: 1 }, probes: [], accepted: { phonemeGranularity: true, enableMiscue: true },
        found: { recognitionStatus: "Success", scoresAt: "NBest[0]", words: 2, wordsWithPhonemes: 0, phonemes: 0, phonemesWithName: 0, phonemesWithScore: 0, wordsWithSyllables: 0, wordsWithOffsets: 2, errorTypes: ["None"] },
        raw: { RecognitionStatus: "Success" } },
      result: { scores: { pron: 62 }, words: 2, hasPhonemes: false },
    };
    const settle = async () => { for (let i = 0; i < 4; i++) await flush(); };
    // The panel is a lazy chunk: wait for it instead of guessing how long the import takes.
    const waitForText = async (text) => {
      for (let i = 0; i < 200 && !container.textContent.includes(text); i++) await act(async () => { await new Promise(r => setTimeout(r, 5)); });
      expect(container.textContent).toContain(text);
    };
    beforeEach(async () => {
      (await import("../pronunciation/debug.js")).clearDiagnostics();
      localStorage.setItem("fransk-pronunciation-consent", "1");
    });

    it("stays hidden and sends no debug callback by default", async () => {
      await mount();
      await click("Si det");
      await click("Stopp");
      await settle();
      expect(api.assess.mock.calls[0][0].onDiagnostics).toBeUndefined();
      expect(container.textContent).not.toContain("Diagnostikk");
    });

    it("shows what the Worker and Azure answered and copies it", async () => {
      localStorage.setItem("fransk-debug-pronunciation", "1");
      const writeText = vi.fn(async () => {});
      vi.stubGlobal("navigator", { ...navigator, userAgent: "test", clipboard: { writeText } });
      api.assess.mockImplementationOnce(async ({ onDiagnostics }) => {
        onDiagnostics(DIAG);
        return { ...RESULT, words: [RESULT.words[0], { ...RESULT.words[1], phonemes: [{ ph: "y", accuracy: 40 }] }] };
      });
      api.coach.mockImplementationOnce(async ({ onDiagnostics }) => { onDiagnostics({ httpStatus: 200, ms: 1100, tips: 1 }); return { tips: [{ word: "rue", tip: "Rund leppene." }] }; });
      await mount();
      await waitForText("Ta opp et ord");
      await click("Si det");
      await click("Stopp");
      await waitForText("Coach (Claude)");
      const text = container.textContent;
      expect(text).toContain("Azure HTTP");
      expect(text).toContain("200 · 1 forsøk");
      expect(text).toContain("tomt · 2 ord");
      expect(text).toContain("klient 900 ms · Worker 600 ms · Azure 550 ms");
      expect(text).toContain("200 · 1100 ms · 1 tips");
      await click("Kopier diagnostikk");
      await waitForText("Kopiert");
      const copied = JSON.parse(writeText.mock.calls[0][0]);
      expect(copied.attempts[0]).toMatchObject({ referenceText: "la rue", kind: "sentence", coach: { tips: 1 } });
      expect(copied.attempts[0].worker.raw.RecognitionStatus).toBe("Success");
      expect(container.textContent).toContain("Kopiert");
      vi.unstubAllGlobals();
    });

    it("keeps the failure on screen instead of handing over to the fallback", async () => {
      localStorage.setItem("fransk-debug-pronunciation", "1");
      const onUnavailable = vi.fn();
      api.assess.mockImplementationOnce(async ({ onDiagnostics }) => {
        onDiagnostics({ client: { outcome: "error", httpStatus: 502, code: "azure_error", ms: 300 }, audio: { wavBytes: 32044, seconds: 1 }, worker: null, result: null });
        throw new PronounceError("azure_error", 502);
      });
      await mount({ onUnavailable });
      await click("Si det");
      await click("Stopp");
      await waitForText("502 · azure_error");
      expect(onUnavailable).not.toHaveBeenCalled();
      expect(container.textContent).toContain("Workeren må deployes på nytt");
    });

    it("is switched on by a long press on the privacy line and off from the panel", async () => {
      await mount();
      const line = [...container.querySelectorAll("div")].find(d => d.children.length === 0 && d.textContent.includes("Opptaket sendes til Microsoft Azure"));
      vi.useFakeTimers();
      await act(async () => { line.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })); });
      await act(async () => { vi.advanceTimersByTime(500); line.dispatchEvent(new MouseEvent("pointerup", { bubbles: true })); vi.advanceTimersByTime(2000); });
      expect(localStorage.getItem("fransk-debug-pronunciation")).toBeNull(); // short press does nothing
      await act(async () => { line.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })); });
      await act(async () => { vi.advanceTimersByTime(1600); });
      vi.useRealTimers();
      expect(localStorage.getItem("fransk-debug-pronunciation")).toBe("1");
      await waitForText("Diagnostikk");
      await click("Slå av");
      expect(localStorage.getItem("fransk-debug-pronunciation")).toBeNull();
      expect(container.textContent).not.toContain("Diagnostikk");
    });
  });
});
