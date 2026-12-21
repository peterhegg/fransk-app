import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useConversation } from "./hooks/useConversation.jsx";
import { proxyFetch } from "./api.js";
import { loadActivityLog } from "./utils.jsx";

vi.mock("./api.js", () => ({ proxyFetch: vi.fn(), apiErrorText: () => "error", SERVICE_UNREACHABLE_MSG: "unreachable" }));
let heard;
const speak = vi.fn();
vi.mock("./hooks/useVoiceRecognition.jsx", () => ({
  useVoiceRecognition: () => ({ startListening: (onResult) => { heard = onResult; }, stopListening: () => {} }),
  micErrorText: () => "mic",
}));
vi.mock("./hooks/useSpeechSynthesis.jsx", () => ({
  useSpeechSynthesis: () => ({ speak: (...a) => speak(...a), stop: () => {}, speaking: false }),
}));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let api, root;
function Probe() { api = useConversation(); return null; }

beforeEach(() => {
  localStorage.clear();
  proxyFetch.mockReset();
  speak.mockReset();
  root = createRoot(document.createElement("div"));
  act(() => root.render(<Probe />));
});
afterEach(() => act(() => root.unmount()));

// A request that stays open until the test settles it.
const pending = () => {
  let settle;
  proxyFetch.mockImplementation(() => new Promise((resolve) => { settle = () => resolve({ ok: true, json: async () => ({ reply: "Bonjour !" }) }); }));
  return () => settle();
};

const say = async (text) => {
  act(() => api.startListening());
  await act(async () => { heard(text); });
};

describe("a reply that arrives after the conversation was left", () => {
  it("is not spoken, counted or added to history after reset()", async () => {
    const settle = pending();
    await say("salut");
    expect(proxyFetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    act(() => api.reset());
    await act(async () => { settle(); });
    expect(speak).not.toHaveBeenCalled();
    expect(api.history).toEqual([]);
    expect(loadActivityLog()).toEqual([]);
  });
  it("is dropped after stopAll() (screen left) and the request is aborted", async () => {
    const settle = pending();
    await say("salut");
    const signal = proxyFetch.mock.calls[0][1].signal;
    act(() => api.stopAll());
    expect(signal.aborted).toBe(true);
    await act(async () => { settle(); });
    expect(speak).not.toHaveBeenCalled();
    expect(loadActivityLog()).toEqual([]);
  });
  it("still speaks the reply of the current conversation", async () => {
    const settle = pending();
    await say("salut");
    await act(async () => { settle(); });
    expect(speak).toHaveBeenCalledWith("Bonjour !", expect.anything());
  });
});
