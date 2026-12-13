import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.SpeechRecognition = class {};
Element.prototype.scrollIntoView = () => {};

const speak = vi.fn();
vi.mock("../tts.js", () => ({ speak, stop: vi.fn(), isSpeakingText: () => false }));
const conversation = {
  history: [{ role: "user", content: "Je suis bien" }, { role: "assistant", content: "Salut" }],
  status: "idle",
  currentCorrection: { original: "Je suis bien", corrected: "Je vais bien", explanation: "Bruk aller." },
  estimatedLevel: "A2",
  startListening: vi.fn(), stopListening: vi.fn(), interruptSpeaking: vi.fn(), stopAll: vi.fn(), reset: vi.fn(),
};
vi.mock("../hooks/useConversation.jsx", () => ({ useConversation: () => conversation }));

const { default: VoiceScreen } = await import("./VoiceScreen.jsx");

let root, container;
const render = async () => {
  container = document.createElement("div");
  root = createRoot(container);
  await act(async () => root.render(<VoiceScreen onBack={() => {}} onNav={() => {}} screen="voice" />));
};
const button = (label) => container.querySelector(`button[aria-label="${label}"]`);
afterEach(async () => { await act(async () => root.unmount()); conversation.status = "idle"; });

describe("VoiceScreen", () => {
  it("shows the correction after the reply, with a Norwegian title and replay", async () => {
    await render();
    expect(container.textContent).toContain("Liten rettelse");
    await act(async () => button("Hør rettet setning").click());
    expect(speak).toHaveBeenCalledWith("Je vais bien", { rate: 0.75 });
    expect(conversation.startListening).not.toHaveBeenCalled();
  });

  it("disables replay while listening", async () => {
    conversation.status = "listening";
    await render();
    expect(button("Hør svaret igjen").disabled).toBe(true);
  });
});
