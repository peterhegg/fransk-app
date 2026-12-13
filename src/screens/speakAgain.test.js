import { describe, it, expect, vi, beforeEach } from "vitest";

const tts = vi.hoisted(() => ({ playing: null, stop: null }));
vi.mock("../tts.js", () => ({
  stop: (tts.stop = vi.fn(() => { tts.playing = null; })),
  isSpeakingText: (t) => tts.playing === t,
}));

const { restartable } = await import("./speakAgain.js");

beforeEach(() => { tts.playing = null; tts.stop.mockClear(); });

// The app's speak() is an on/off switch: the same text while it plays stops it.
const appSpeak = () => vi.fn((text) => { tts.playing = tts.playing === text ? null : text; });

describe("restartable speak", () => {
  it("plays a word that is not playing, without stopping anything first", () => {
    const speak = appSpeak();
    restartable(speak)("chat", 0.8);
    expect(tts.stop).not.toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith("chat", 0.8);
    expect(tts.playing).toBe("chat");
  });

  it("plays the same word again from the start when it is playing now (the plain speak would stop it)", () => {
    const speak = appSpeak();
    tts.playing = "chat";
    restartable(speak)("chat", 1);
    expect(tts.stop).toHaveBeenCalledTimes(1);
    expect(tts.playing).toBe("chat");
  });

  it("a different word that is playing needs no stop: the plain speak replaces it", () => {
    const speak = appSpeak();
    tts.playing = "chien";
    restartable(speak)("chat");
    expect(tts.stop).not.toHaveBeenCalled();
    expect(tts.playing).toBe("chat");
  });

  it("wrapping twice gives the same function, and a missing speak stays missing", () => {
    const wrapped = restartable(appSpeak());
    expect(restartable(wrapped)).toBe(wrapped);
    expect(restartable(undefined)).toBeUndefined();
  });
});
