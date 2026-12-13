import { describe, it, expect, vi, afterEach } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";

const startRec = vi.fn();
vi.mock("./useVoiceRecognition.jsx", () => ({
  micErrorText: (code) => (code ? `mic:${code}` : ""),
  useVoiceRecognition: () => ({ startListening: startRec, stopListening: vi.fn() }),
}));
vi.mock("./useSpeechSynthesis.jsx", () => ({
  useSpeechSynthesis: () => ({ speak: (_text, { onEnd }) => onEnd(), stop: vi.fn(), isSpeaking: false }),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { useConversation } = await import("./useConversation.jsx");

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("useConversation", () => {
  it("does not restart the microphone after the reply has been spoken", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ reply: "Salut", correction: null }) })));
    startRec.mockImplementation(cb => cb("Bonjour"));

    const result = {};
    const Probe = () => { result.current = useConversation(); return null; };
    const root = createRoot(document.createElement("div"));
    await act(async () => { root.render(<Probe />); });
    await act(async () => { result.current.startListening(); });
    await act(async () => { await vi.runAllTimersAsync(); });

    expect(result.current.history).toHaveLength(2);
    expect(result.current.status).toBe("idle");
    expect(startRec).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
  });

  it("names the daily limit and keeps the message until the next try", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 429, json: async () => ({ error: "Daily budget reached. Try again tomorrow." }) })));
    startRec.mockReset().mockImplementationOnce(cb => cb("Bonjour"));

    const result = {};
    const Probe = () => { result.current = useConversation(); return null; };
    const root = createRoot(document.createElement("div"));
    await act(async () => { root.render(<Probe />); });
    await act(async () => { result.current.startListening(); });
    await act(async () => { await vi.runAllTimersAsync(); });

    expect(result.current.errorMessage).toContain("Daglig grense");
    expect(result.current.status).toBe("idle");
    await act(async () => { result.current.startListening(); });
    expect(result.current.errorMessage).toBe("");
    await act(async () => root.unmount());
  });
});
