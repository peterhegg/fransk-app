import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useConversation } from "./hooks/useConversation.jsx";
import { proxyFetch } from "./api.js";
import { loadActivityLog, logSpeakingAnswer, logGameSession, activityAmount } from "./utils.jsx";

vi.mock("./api.js", () => ({ proxyFetch: vi.fn(), apiErrorText: () => "error", SERVICE_UNREACHABLE_MSG: "unreachable", VOICE_PATH: "/voice" }));
let heard;
vi.mock("./hooks/useVoiceRecognition.jsx", () => ({
  useVoiceRecognition: () => ({ startListening: (onResult) => { heard = onResult; }, stopListening: () => {} }),
  micErrorText: () => "mic",
}));
vi.mock("./hooks/useSpeechSynthesis.jsx", () => ({
  useSpeechSynthesis: () => ({ speak: () => {}, stop: () => {}, speaking: false }),
}));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let api, root;
function Probe() { api = useConversation(); return null; }
const today = () => loadActivityLog().at(-1);

beforeEach(() => {
  localStorage.clear();
  proxyFetch.mockReset();
  root = createRoot(document.createElement("div"));
  act(() => root.render(<Probe />));
});
afterEach(() => act(() => root.unmount()));

const say = async (text) => {
  act(() => api.startListening());
  await act(async () => { heard(text); });
};

describe("speaking activity", () => {
  it("counts a free conversation turn as soon as the tutor answers, without pressing Ny", async () => {
    proxyFetch.mockResolvedValue({ ok: true, json: async () => ({ reply: "Bonjour !" }) });
    await say("salut");
    await say("ça va");
    expect(today()).toMatchObject({ voice: 2, answers: 2 });
    act(() => api.reset());
    expect(today()).toMatchObject({ voice: 2, answers: 2 });
  });

  it("does not count a turn the tutor never answered", async () => {
    proxyFetch.mockRejectedValue(new Error("offline"));
    await say("salut");
    expect(loadActivityLog()).toEqual([]);
  });

  it("gives a day with only games or old voice sessions a bar", () => {
    expect(activityAmount({ answers: 0, games: 3, voice: 1 })).toBe(4);
    expect(activityAmount({ answers: 5, games: 3 })).toBe(5);
    logGameSession(2);
    expect(activityAmount(today())).toBe(2);
    logSpeakingAnswer();
    expect(activityAmount(today())).toBe(1);
  });
});
