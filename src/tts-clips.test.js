import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("./api.js", () => ({ proxyFetch: vi.fn() }));
import { proxyFetch } from "./api.js";
import { getClip, voiceFor, prefetchClips, resetClipState, NEURAL_VOICES, CLIP_CACHE } from "./tts-clips.js";
import { speak, stop, isSpeaking, prefetchSpeech } from "./tts.js";

const VOICES = NEURAL_VOICES["fr-FR"];

function fakeCaches() {
  const stores = new Map();
  return {
    _stores: stores,
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        match: async (k) => m.get(k)?.clone(),
        put: async (k, r) => { m.set(k, r); },
        keys: async () => [...m.keys()],
        delete: async (k) => m.delete(k),
      };
    },
  };
}

const audioOk = () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
const jsonErr = (status, code) => new Response(JSON.stringify({ error: "x", code }), { status, headers: { "Content-Type": "application/json" } });

let players;
class FakeAudio {
  constructor(url) { this.url = url; this.paused = true; this.playbackRate = 1; players.push(this); }
  play() { this.paused = false; return this.playResult ?? Promise.resolve(); }
  pause() { this.paused = true; }
}
// Blob and Response reads settle on real I/O turns, not just microtasks.
const flush = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
const fakeTimers = () => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });

beforeEach(() => {
  players = [];
  resetClipState();
  proxyFetch.mockReset();
  vi.stubGlobal("caches", fakeCaches());
  vi.stubGlobal("Audio", FakeAudio);
  URL.createObjectURL = vi.fn(() => "blob:clip");
  URL.revokeObjectURL = vi.fn();
  Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
});
afterEach(() => { stop(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("voiceFor", () => {
  it("gives one text the same listed voice every time, and another with a shift", () => {
    const v = voiceFor("Le peloton roule vite.");
    expect(VOICES).toContain(v);
    expect(voiceFor("Le peloton roule vite.")).toBe(v);
    expect(voiceFor("Le peloton roule vite.", 1)).not.toBe(v);
  });
  it("spreads lines over several voices", () => {
    const used = new Set(["a", "bb", "ccc", "dddd", "eeeee", "ffffff", "ggggggg", "hhhhhhhh"].map(t => voiceFor(t)));
    expect(used.size).toBeGreaterThan(1);
  });
});

describe("getClip", () => {
  it("asks the Worker once, then plays from the device cache", async () => {
    proxyFetch.mockResolvedValue(audioOk());
    const first = await getClip("Il y a une chute !", VOICES[1]);
    expect(first.size).toBe(3);
    expect(proxyFetch).toHaveBeenCalledWith({ text: "Il y a une chute !", voice: VOICES[1], language: "fr-FR" }, expect.objectContaining({ path: "/tts" }));
    const again = await getClip("Il y a une chute !", VOICES[1]);
    expect(again.size).toBe(3);
    expect(proxyFetch).toHaveBeenCalledTimes(1);
    expect(caches._stores.get(CLIP_CACHE).size).toBe(1);
  });

  it("keeps a clip per voice", async () => {
    proxyFetch.mockImplementation(async () => audioOk());
    await getClip("Bonjour", VOICES[0]);
    await getClip("Bonjour", VOICES[2]);
    expect(proxyFetch).toHaveBeenCalledTimes(2);
  });

  it("shares one request between callers that ask at the same time", async () => {
    proxyFetch.mockImplementation(async () => audioOk());
    const [a, b] = await Promise.all([getClip("Allez !", VOICES[0]), getClip("Allez !", VOICES[0])]);
    expect(a.size).toBe(3);
    expect(b.size).toBe(3);
    expect(proxyFetch).toHaveBeenCalledTimes(1);
  });

  it("returns null and leaves the Worker alone after a quota answer", async () => {
    proxyFetch.mockResolvedValue(jsonErr(429, "tts_daily_limit"));
    expect(await getClip("Un", VOICES[0])).toBeNull();
    expect(await getClip("Deux", VOICES[0])).toBeNull();
    expect(proxyFetch).toHaveBeenCalledTimes(1);
  });

  it("returns null without a request when offline, and on a network error", async () => {
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    expect(await getClip("Trois", VOICES[0])).toBeNull();
    expect(proxyFetch).not.toHaveBeenCalled();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    proxyFetch.mockRejectedValueOnce(new Error("offline"));
    expect(await getClip("Trois", VOICES[0])).toBeNull();
    proxyFetch.mockResolvedValueOnce(audioOk()); // a network error does not pause the next try
    expect((await getClip("Trois", VOICES[0])).size).toBe(3);
  });

  it("returns null where the browser has no cache storage", async () => {
    vi.stubGlobal("caches", undefined);
    expect(await getClip("Quatre", VOICES[0])).toBeNull();
    expect(proxyFetch).not.toHaveBeenCalled();
  });

  it("prefetches lines one after another", async () => {
    proxyFetch.mockImplementation(async () => audioOk());
    await prefetchClips(["Un", { text: "Deux", voice: VOICES[3] }, null]);
    expect(proxyFetch).toHaveBeenCalledTimes(2);
    expect(proxyFetch.mock.calls[1][0].voice).toBe(VOICES[3]);
  });
});

describe("speak with a neural voice", () => {
  const synth = () => window.speechSynthesis;
  beforeEach(() => {
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(t) { this.text = t; } });
    window.speechSynthesis = { speak: vi.fn(), cancel: vi.fn(), resume: vi.fn(), paused: false, getVoices: () => [], addEventListener: vi.fn() };
  });

  it("plays the clip at the asked rate and reports the end", async () => {
    proxyFetch.mockResolvedValue(audioOk());
    const onEnd = vi.fn();
    speak("Le maillot jaune attaque !", { rate: 1.15, neural: true, onEnd });
    expect(isSpeaking()).toBe(true);
    await flush();
    expect(players).toHaveLength(1);
    expect(players[0].playbackRate).toBe(1.15);
    expect(players[0].paused).toBe(false);
    expect(synth().speak).not.toHaveBeenCalled();
    players[0].onended();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(isSpeaking()).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:clip");
  });

  it("uses the named voice", async () => {
    proxyFetch.mockResolvedValue(audioOk());
    speak("Bonjour", { neural: VOICES[2] });
    await flush();
    expect(proxyFetch.mock.calls[0][0].voice).toBe(VOICES[2]);
  });

  it("falls back to the device voice when there is no clip", async () => {
    fakeTimers();
    proxyFetch.mockResolvedValue(jsonErr(503, "tts_unconfigured"));
    speak("Bonjour", { neural: true });
    await flush();
    vi.advanceTimersByTime(60);
    expect(players).toHaveLength(0);
    expect(synth().speak).toHaveBeenCalledTimes(1);
    expect(synth().speak.mock.calls[0][0].text).toBe("Bonjour");
  });

  it("falls back to the device voice when the browser refuses to play", async () => {
    fakeTimers();
    proxyFetch.mockResolvedValue(audioOk());
    const refusal = Promise.reject(new Error("NotAllowedError"));
    refusal.catch(() => {});
    const play = FakeAudio.prototype.play;
    FakeAudio.prototype.play = function () { return refusal; };
    speak("Bonjour", { neural: true });
    await flush();
    FakeAudio.prototype.play = play;
    vi.advanceTimersByTime(60);
    expect(synth().speak).toHaveBeenCalledTimes(1);
  });

  it("stop() silences the clip and a late clip never starts", async () => {
    let release;
    proxyFetch.mockReturnValue(new Promise(r => { release = r; }));
    const onEnd = vi.fn();
    speak("Bonjour", { neural: true, onEnd });
    await flush();
    stop();
    release(audioOk());
    await flush();
    expect(players).toHaveLength(0);
    expect(isSpeaking()).toBe(false);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("speaks with the device voice when neural is not asked for", () => {
    fakeTimers();
    speak("Bonjour");
    vi.advanceTimersByTime(60);
    expect(proxyFetch).not.toHaveBeenCalled();
    expect(synth().speak).toHaveBeenCalledTimes(1);
  });

  it("prefetchSpeech warms the cache", async () => {
    proxyFetch.mockImplementation(async () => audioOk());
    prefetchSpeech(["Un", "Deux"]);
    await flush(); await flush();
    expect(proxyFetch).toHaveBeenCalledTimes(2);
  });
});
