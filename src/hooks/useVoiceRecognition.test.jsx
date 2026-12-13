import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("./useSpeechSynthesis.jsx", () => ({
  useSpeechSynthesis: () => ({ speak: () => {}, stop: () => {}, isSpeaking: false }),
}));

const { useVoiceRecognition, micErrorText, START_TIMEOUT_MS, END_TIMEOUT_MS, ERROR_END_TIMEOUT_MS } = await import("./useVoiceRecognition.jsx");
const { useConversation } = await import("./useConversation.jsx");

let instances = [];
// Silent by default: nothing happens until the test fires an event.
class FakeRecognition {
  constructor() { instances.push(this); }
  start() {}
  stop() {}
  abort() { this.aborted = true; }
}
const last = () => instances[instances.length - 1];
const stubRecognition = (cls = FakeRecognition) => vi.stubGlobal("SpeechRecognition", cls);
const finalResult = (text) => ({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] });

let root;
const result = {};
async function mount(useHook) {
  const Probe = () => { result.current = useHook(); return null; };
  root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Probe />));
}
const run = (fn) => act(async () => { fn(); });
const advance = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  instances = [];
  vi.stubGlobal("SpeechRecognition", undefined);
  vi.stubGlobal("webkitSpeechRecognition", undefined);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const failures = {
  "start() throws": {
    code: "start-failed",
    setup: () => stubRecognition(class extends FakeRecognition { start() { throw new Error("InvalidStateError"); } }),
    trigger: async () => {},
  },
  "the constructor throws": {
    code: "start-failed",
    setup: () => stubRecognition(class { constructor() { throw new Error("nope"); } }),
    trigger: async () => {},
  },
  "recognition is unsupported": { code: "unsupported", setup: () => {}, trigger: async () => {} },
  "the browser stays silent": { code: "start-failed", setup: stubRecognition, trigger: () => advance(START_TIMEOUT_MS) },
  "onerror comes without onend": {
    code: "not-allowed",
    setup: stubRecognition,
    trigger: async () => { await run(() => last().onerror({ error: "not-allowed" })); await advance(ERROR_END_TIMEOUT_MS); },
  },
  "onend comes without onstart": { code: "start-failed", setup: stubRecognition, trigger: () => run(() => last().onend()) },
  "onend never follows stop": {
    code: "no-speech",
    setup: stubRecognition,
    trigger: async () => { await run(() => last().onstart()); await advance(7000 + END_TIMEOUT_MS); },
  },
};

describe.each(Object.entries(failures))("when %s", (_name, { code, setup, trigger }) => {
  it("resets the hook and answers the caller once", async () => {
    setup();
    await mount(useVoiceRecognition);
    const onResult = vi.fn();
    await run(() => result.current.startListening(onResult));
    await trigger();
    await advance(60000);
    expect(onResult.mock.calls).toEqual([["", { error: code }]]);
    expect(result.current.status).not.toBe("listening");
    expect(result.current.error).toBe(code);
    expect(micErrorText(code)).toBeTruthy();
  });

  it("takes Snakk out of the listening state with a message", async () => {
    setup();
    await mount(useConversation);
    await run(() => result.current.startListening());
    await trigger();
    expect(result.current.status).not.toBe("listening");
    expect(result.current.errorMessage).toBe(micErrorText(code));
    await advance(60000);
    expect(result.current.status).toBe("idle");
  });
});

describe("useVoiceRecognition", () => {
  it("delivers a normal result once and leaves no timers behind", async () => {
    stubRecognition();
    await mount(useVoiceRecognition);
    const onResult = vi.fn();
    await run(() => result.current.startListening(onResult));
    await run(() => last().onstart());
    expect(result.current.status).toBe("listening");
    await run(() => last().onresult(finalResult("bonjour")));
    await run(() => last().onend());
    await advance(60000);
    expect(onResult.mock.calls).toEqual([["bonjour", { error: null }]]);
    expect(result.current.status).toBe("idle");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps what was heard when onend never comes", async () => {
    stubRecognition();
    await mount(useVoiceRecognition);
    const onResult = vi.fn();
    await run(() => result.current.startListening(onResult));
    await run(() => last().onstart());
    await run(() => last().onresult(finalResult("salut")));
    await advance(END_TIMEOUT_MS);
    expect(onResult.mock.calls).toEqual([["salut", { error: null }]]);
    expect(last().aborted).toBe(true);
  });

  it("finishes at once when stop() throws", async () => {
    stubRecognition(class extends FakeRecognition { stop() { throw new Error("nope"); } });
    await mount(useVoiceRecognition);
    const onResult = vi.fn();
    await run(() => result.current.startListening(onResult));
    await run(() => result.current.stopListening());
    expect(onResult).toHaveBeenCalledTimes(1);
  });

  it("never calls back after unmount", async () => {
    stubRecognition();
    await mount(useVoiceRecognition);
    const onResult = vi.fn();
    await run(() => result.current.startListening(onResult));
    const { stopListening } = result.current;
    await act(async () => root.unmount());
    stopListening();
    await advance(60000);
    expect(onResult).not.toHaveBeenCalled();
    expect(last().aborted).toBe(true);
  });
});
