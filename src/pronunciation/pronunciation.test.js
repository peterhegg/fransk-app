import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { encodeWav, resample, mixToMono, wavDurationSec, bytesToBase64 } from "./wav.js";
import { soundsOfWord, hasLiaison, soundOfPhoneme, collectSoundSamples } from "./sounds.js";
import { levelOf, wordLevel, summarize } from "./scoring.js";
import { applyAttempt, weakSounds, weakWords, loadLog, logAttempt, LOG_KEY } from "./log.js";
import { shouldFallBack, assessPronunciation } from "./client.js";

describe("wav", () => {
  it("encodes a 16 kHz mono 16-bit PCM header and clamps samples", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2]), 16000);
    const v = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe("WAVE");
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint16(34, true)).toBe(16);
    expect(v.getUint32(40, true)).toBe(8);
    expect(wav.length).toBe(44 + 8);
    expect(v.getInt16(46, true)).toBe(0x7fff);
    expect(v.getInt16(48, true)).toBe(-0x8000);
    expect(v.getInt16(50, true)).toBe(0x7fff); // 2 clamped to 1
  });
  it("computes duration from byte length", () => {
    expect(wavDurationSec(encodeWav(new Float32Array(16000)))).toBeCloseTo(1, 5);
  });
  it("resamples by the right ratio and mixes to mono", () => {
    expect(resample(new Float32Array(48000), 48000, 16000).length).toBe(16000);
    expect(resample(new Float32Array(10), 16000, 16000).length).toBe(10);
    expect(Array.from(mixToMono([new Float32Array([1, 0]), new Float32Array([0, 1])]))).toEqual([0.5, 0.5]);
  });
  it("base64-encodes large buffers without overflowing the stack", () => {
    const big = new Uint8Array(500_000).fill(65);
    expect(bytesToBase64(big).length).toBe(Math.ceil(500_000 / 3) * 4);
  });
});

describe("sounds", () => {
  it("detects French sound categories from spelling", () => {
    expect(soundsOfWord("tu")).toContain("u");
    expect(soundsOfWord("tu")).not.toContain("ou");
    expect(soundsOfWord("rouge")).toEqual(expect.arrayContaining(["r", "ou", "zhsh"]));
    expect(soundsOfWord("rouge")).not.toContain("u");
    expect(soundsOfWord("bonjour")).toEqual(expect.arrayContaining(["nasal", "ou", "zhsh"]));
    expect(soundsOfWord("bonne")).not.toContain("nasal");
    expect(soundsOfWord("ami")).not.toContain("nasal");
    expect(soundsOfWord("peu")).toContain("eu");
    expect(soundsOfWord("petit")).toContain("silent");
    expect(soundsOfWord("que")).not.toContain("u");
    expect(soundsOfWord("voiture")).toEqual(expect.arrayContaining(["oi", "u"]));
    expect(soundsOfWord("montagne")).toEqual(expect.arrayContaining(["gn", "nasal"]));
    expect(soundsOfWord("«Bonjour,»")).toContain("nasal");
  });
  it("finds liaison candidates", () => {
    expect(hasLiaison("les", "amis")).toBe(true);
    expect(hasLiaison("les", "chats")).toBe(false);
    expect(hasLiaison("vous", "habitez")).toBe(true);
    expect(hasLiaison("chat", undefined)).toBe(false);
  });
  it("maps IPA phonemes and ignores unknown ones", () => {
    expect(soundOfPhoneme("ʁ")).toBe("r");
    expect(soundOfPhoneme("ɑ̃")).toBe("nasal");
    expect(soundOfPhoneme("y")).toBe("u");
    expect(soundOfPhoneme("u")).toBe("ou");
    expect(soundOfPhoneme("ø")).toBe("eu");
    expect(soundOfPhoneme("k")).toBeNull();
  });
  it("prefers phoneme data over spelling when present and attributes liaison to the weaker word", () => {
    const withPh = collectSoundSamples([{ word: "rue", accuracy: 80, phonemes: [{ ph: "ʁ", accuracy: 30 }, { ph: "y", accuracy: 90 }] }]);
    expect(withPh).toEqual([{ sound: "r", score: 30 }, { sound: "u", score: 90 }]);
    const liaison = collectSoundSamples([{ word: "les", accuracy: 90, phonemes: null }, { word: "amis", accuracy: 55, phonemes: null }]);
    expect(liaison).toContainEqual({ sound: "liaison", score: 55 });
  });
});

describe("scoring", () => {
  it("levels scores and treats omissions as bad", () => {
    expect([levelOf(95), levelOf(70), levelOf(40), levelOf(undefined)]).toEqual(["good", "ok", "bad", "bad"]);
    expect(wordLevel({ accuracy: 99, error: "Omission" })).toBe("bad");
    expect(wordLevel({ accuracy: 99, error: "Insertion" })).toBe("ok");
  });
  it("does not pass an attempt with a skipped word even with a high overall score", () => {
    const base = { scores: { pron: 90 }, words: [{ word: "a", accuracy: 95, error: "None" }, { word: "b", accuracy: 0, error: "Omission" }] };
    expect(summarize(base).passed).toBe(false);
    expect(summarize({ ...base, words: [base.words[0]] }).passed).toBe(true);
    expect(summarize({ scores: { pron: 65 }, words: [] }).passed).toBe(false);
  });
});

const attempt = (word, accuracy) => ({ referenceText: word, kind: "word", result: { scores: { pron: accuracy }, words: [{ word, accuracy, error: "None", phonemes: null }] } });

describe("log", () => {
  beforeEach(() => localStorage.clear());

  it("ranks weak sounds by deficit and needs several samples", () => {
    let log = loadLog();
    log = applyAttempt(log, attempt("rue", 40));
    expect(weakSounds(log)).toEqual([]); // 1 sample is not enough
    for (const [w, s] of [["rue", 35], ["rouge", 45], ["tu", 90], ["salut", 95], ["lune", 92], ["sur", 90]]) log = applyAttempt(log, attempt(w, s));
    const top = weakSounds(log);
    expect(top[0].id).toBe("r");
    expect(top.map(t => t.id)).not.toContain("liaison");
    expect(top.every(t => t.avg < 85)).toBe(true);
  });
  it("uses only recent scores so improvement removes a sound from the list", () => {
    let log = loadLog();
    for (let i = 0; i < 4; i++) log = applyAttempt(log, attempt("rue", 30));
    expect(weakSounds(log).map(s => s.id)).toContain("r");
    for (let i = 0; i < 12; i++) log = applyAttempt(log, attempt("rue", 98));
    expect(weakSounds(log).map(s => s.id)).not.toContain("r");
  });
  it("caps attempts and words, and lists weak words", () => {
    let log = loadLog();
    for (let i = 0; i < 130; i++) log = applyAttempt(log, attempt(`mot${i}`, 50), i);
    expect(log.attempts.length).toBe(100);
    expect(Object.keys(log.words).length).toBe(130);
    for (let i = 0; i < 320; i++) log = applyAttempt(log, attempt(`w${i}`, 50), 1000 + i);
    expect(Object.keys(log.words).length).toBe(300);
    log = applyAttempt(applyAttempt(log, attempt("vraiment", 20)), attempt("vraiment", 30));
    expect(weakWords(log)[0].word).toBe("vraiment");
  });
  it("persists via localStorage and survives corrupt data", () => {
    logAttempt(attempt("rue", 50));
    expect(JSON.parse(localStorage.getItem(LOG_KEY)).sounds.r.n).toBe(1);
    localStorage.setItem(LOG_KEY, "{not json");
    expect(loadLog().attempts).toEqual([]);
    // Structurally wrong data (e.g. a hand-edited backup) must not throw either.
    localStorage.setItem(LOG_KEY, JSON.stringify({ v: 1, attempts: "x", words: { rue: 5 }, sounds: { r: { n: 9 } } }));
    expect(() => logAttempt(attempt("rue", 50))).not.toThrow();
    expect(weakSounds(loadLog())).toEqual(expect.any(Array));
    expect(applyAttempt(loadLog(), attempt("constructor", 50)).words.constructor.n).toBe(1);
  });
});

describe("assessPronunciation", () => {
  const wav = new Uint8Array(44 + 3200);
  afterEach(() => vi.unstubAllGlobals());

  it("falls back when the Worker has no /pronounce route yet (reply without a code)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "Bad Request" }), { status: 400 })));
    const err = await assessPronunciation({ wav, referenceText: "rue" }).catch(e => e);
    expect(err.code).toBe("azure_error");
    expect(shouldFallBack(err.code)).toBe(true);
  });
  it("reports a timeout as a network failure, but passes on the caller's own abort", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw Object.assign(new Error("aborted"), { name: "AbortError" }); }));
    const timeout = await assessPronunciation({ wav, referenceText: "rue" }).catch(e => e);
    expect(timeout.code).toBe("network");
    const controller = new AbortController();
    controller.abort();
    const own = await assessPronunciation({ wav, referenceText: "rue", signal: controller.signal }).catch(e => e);
    expect(own.name).toBe("AbortError");
  });
  it("keeps explicit codes and rejects a success reply without words", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "x", code: "no_speech" }), { status: 422 })));
    expect((await assessPronunciation({ wav, referenceText: "rue" }).catch(e => e)).code).toBe("no_speech");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, scores: {} }), { status: 200 })));
    expect((await assessPronunciation({ wav, referenceText: "rue" }).catch(e => e)).code).toBe("azure_error");
  });
});

describe("client error routing", () => {
  it("falls back for service problems but not for no-speech or rate limits", () => {
    for (const c of ["azure_unconfigured", "azure_daily_limit", "azure_error", "network"]) expect(shouldFallBack(c)).toBe(true);
    for (const c of ["no_speech", "rate_limited", "audio_too_short"]) expect(shouldFallBack(c)).toBe(false);
  });
});
