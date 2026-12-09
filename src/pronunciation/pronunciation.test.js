import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { encodeWav, resample, mixToMono, wavDurationSec, bytesToBase64 } from "./wav.js";
import { soundsOfWord, hasLiaison, soundOfPhoneme, collectSoundSamples } from "./sounds.js";
import { levelOf, wordLevel, summarize } from "./scoring.js";
import { applyAttempt, weakSounds, weakWords, loadLog, logAttempt, LOG_KEY } from "./log.js";
import { shouldFallBack, assessPronunciation } from "./client.js";
import { padSilence } from "./wav.js";
import { parseUsage, usageView, fetchAzureUsage, noteAzureAttempt, invalidateAzureUsage, resetAzureUsageForTests, STATE_LABEL } from "./usage.js";
import { DEBUG_KEY, debugEnabled, setDebugEnabled, recordDiagnostics, latestDiagnostics, clearDiagnostics, diagnosticRows, diagnosticsJson, copyText } from "./debug.js";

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

describe("diagnostics (hidden debug mode)", () => {
  const wav = new Uint8Array(44 + 32000);
  const WORKER_DEBUG = {
    version: 1, workerMs: 640, azure: { status: 200, ms: 590, attempts: 1 }, probes: [],
    accepted: { phonemeGranularity: true, enableMiscue: true },
    found: { recognitionStatus: "Success", scoresAt: "NBest[0]", words: 2, wordsWithPhonemes: 2, phonemes: 5, phonemesWithName: 0, phonemesWithScore: 5, wordsWithSyllables: 0, wordsWithOffsets: 2, errorTypes: ["None"] },
    raw: { RecognitionStatus: "Success", NBest: [{ PronScore: 80 }] },
  };
  const okReply = (extra = {}) => new Response(JSON.stringify({ ok: true, recognized: "la rue", scores: { pron: 80 }, words: [{ word: "la", accuracy: 90 }], hasPhonemes: false, ...extra }), { status: 200 });
  beforeEach(() => clearDiagnostics());
  afterEach(() => vi.unstubAllGlobals());

  it("is off by default and toggled by the localStorage flag", () => {
    expect(debugEnabled()).toBe(false);
    setDebugEnabled(true);
    expect(localStorage.getItem(DEBUG_KEY)).toBe("1");
    expect(debugEnabled()).toBe(true);
    setDebugEnabled(false);
    expect(localStorage.getItem(DEBUG_KEY)).toBeNull();
  });

  it("asks the Worker for debug only when a diagnostics callback is given", async () => {
    const fetchMock = vi.fn(async () => okReply({ debug: WORKER_DEBUG }));
    vi.stubGlobal("fetch", fetchMock);
    await assessPronunciation({ wav, referenceText: "la rue" });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).debug).toBeUndefined();

    const seen = [];
    const data = await assessPronunciation({ wav, referenceText: "la rue", onDiagnostics: (d) => seen.push(d) });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).debug).toBe(true);
    expect(data.debug).toBeUndefined(); // result shape unchanged
    expect(seen).toHaveLength(1);
    expect(seen[0].client).toMatchObject({ outcome: "ok", httpStatus: 200, code: null });
    expect(seen[0].audio).toMatchObject({ wavBytes: 32044, seconds: 1 });
    expect(seen[0].worker.azure.status).toBe(200);
    expect(seen[0].result).toMatchObject({ words: 1, hasPhonemes: false });
  });

  it("still works against a Worker without debug mode, and reports failures", async () => {
    const seen = [];
    vi.stubGlobal("fetch", vi.fn(async () => okReply()));
    await assessPronunciation({ wav, referenceText: "la rue", onDiagnostics: (d) => seen.push(d) });
    expect(seen[0].worker).toBeNull();
    expect(diagnosticRows({ ...seen[0], referenceText: "la rue" }).find(r => r.label === "Worker debug").value).toContain("deployes");

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "x", code: "azure_error", debug: { ...WORKER_DEBUG, azure: { status: 400, ms: 80, attempts: 1, errorBody: "bad header" }, accepted: null, found: undefined, raw: undefined } }), { status: 502 })));
    await assessPronunciation({ wav, referenceText: "la rue", onDiagnostics: (d) => seen.push(d) }).catch(() => {});
    expect(seen[1].client).toMatchObject({ outcome: "error", httpStatus: 502, code: "azure_error" });
    const rows = diagnosticRows(seen[1]);
    expect(rows.find(r => r.label === "Azure HTTP")).toMatchObject({ state: "bad" });
    expect(rows.find(r => r.label === "Azure-feil").value).toBe("bad header");

    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    await assessPronunciation({ wav, referenceText: "la rue", onDiagnostics: (d) => seen.push(d) }).catch(() => {});
    expect(seen[2].client).toMatchObject({ httpStatus: 0, code: "network" });
  });

  it("turns one attempt into readable rows", () => {
    const rows = diagnosticRows({
      referenceText: "la rue", client: { outcome: "ok", httpStatus: 200, code: null, ms: 910 },
      audio: { wavBytes: 57644, seconds: 1.8, base64Chars: 76860 }, worker: WORKER_DEBUG,
      recorder: { mimeType: "audio/mp4", blobBytes: 20480, meterWorked: true, heardSpeech: true },
      result: { scores: { pron: 80 }, words: 2, hasPhonemes: false }, coach: { httpStatus: 200, ms: 1200, tips: 2 },
    });
    const get = (label) => rows.find(r => r.label === label);
    expect(get("Worker HTTP")).toMatchObject({ value: "200", state: "ok" });
    expect(get("Azure HTTP").value).toBe("200 · 1 forsøk");
    expect(get("Phoneme-granularitet godtatt").value).toBe("ja");
    expect(get("Words[].Phonemes")).toMatchObject({ value: "fylt · 2/2 ord · 0/5 med navn · 5/5 med score", state: "info" });
    expect(get("EnableMiscue godtatt").value).toBe("ja · ErrorType: None");
    expect(get("Forsinkelse").value).toBe("klient 910 ms · Worker 640 ms · Azure 590 ms");
    expect(get("Lyd").value).toBe("1.8 s · 56 kB WAV · 75 kB base64");
    expect(get("Opptak").value).toContain("audio/mp4");
    expect(get("Coach (Claude)").value).toBe("200 · 1200 ms · 2 tips");
    expect(diagnosticRows({ client: { outcome: "skipped", reason: "hørte ingen tale lokalt" }, audio: {} })[0]).toMatchObject({ label: "Sendt til Worker", state: "bad" });
  });

  it("builds compact JSON with raw fields only for the latest of the last three attempts", () => {
    for (let i = 0; i < 4; i++) recordDiagnostics({ referenceText: `t${i}`, client: { httpStatus: 200 }, worker: { ...WORKER_DEBUG } });
    const out = JSON.parse(diagnosticsJson());
    expect(out.kind).toBe("pronunciation-diagnostics");
    expect(out.attempts.map(a => a.referenceText)).toEqual(["t1", "t2", "t3"]);
    expect(out.attempts.map(a => !!a.worker.raw)).toEqual([false, false, true]);
    expect(latestDiagnostics().referenceText).toBe("t3");
    expect(diagnosticsJson()).not.toContain("\n");
  });

  it("copies with the Clipboard API and reports failure when nothing works", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText }, userAgent: "test" });
    expect(await copyText("abc")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("abc");
    vi.stubGlobal("navigator", { clipboard: { writeText: async () => { throw new Error("denied"); } }, userAgent: "test" });
    document.execCommand = vi.fn(() => false);
    expect(await copyText("abc")).toBe(false);
    document.execCommand = vi.fn(() => true);
    expect(await copyText("abc")).toBe(true);
  });
});

describe("Azure usage meter", () => {
  const reply = (today, month) => new Response(JSON.stringify({
    today: { calls: 3, seconds: 0, callsLimit: 400, secondsLimit: 1800, ...today },
    month: { calls: 3, seconds: 0, secondsLimit: 16200, ...month },
  }), { status: 200 });
  const usage = (today, month) => parseUsage({ today: { calls: 3, seconds: 0, callsLimit: 400, secondsLimit: 1800, ...today }, month: { calls: 3, seconds: 0, secondsLimit: 16200, ...month } });
  beforeEach(() => resetAzureUsageForTests());
  afterEach(() => vi.unstubAllGlobals());

  it("writes the month in hours and today in minutes, in Norwegian", () => {
    const v = usageView(usage({ seconds: 170 }, { seconds: 4320 }));
    expect(v.month).toMatchObject({ text: "Azure denne måneden: 1,2 av 4,5 t", state: "ok" });
    expect(v.today).toMatchObject({ text: "I dag: 3 av 30 min", state: "ok" });
    expect(v.warning).toBeNull();
    expect(usageView(usage({}, { seconds: 700 })).month.text).toBe("Azure denne måneden: 12 min av 4,5 t");
    expect(usageView(usage({ seconds: 20 }, { seconds: 20 })).today.text).toBe("I dag: 1 av 30 min");
    expect(usageView(usage({}, {})).month.text).toBe("Azure denne måneden: 0 min av 4,5 t");
  });

  it("says in words when a limit is close or reached", () => {
    const near = usageView(usage({ seconds: 1500 }, { seconds: 13000 }));
    expect([near.month.state, near.today.state, near.warning]).toEqual(["near", "near", null]);
    expect(STATE_LABEL.near).toContain("Snart");
    const monthFull = usageView(usage({}, { seconds: 16198 }));
    expect(monthFull.month.state).toBe("full");
    expect(monthFull.warning).toContain("måneden er brukt");
    const dayFull = usageView(usage({ calls: 400 }, {}));
    expect(dayFull.today).toMatchObject({ state: "full", fraction: 1 });
    expect(dayFull.warning).toContain("i morgen");
    expect(usageView(usage({ seconds: 99999 }, { seconds: 99999 })).month.fraction).toBe(1);
  });

  it("fetches from the Worker, caches briefly and follows local attempts", async () => {
    const fetchMock = vi.fn(async () => reply({ seconds: 60 }, { seconds: 600 }));
    vi.stubGlobal("fetch", fetchMock);
    const [first, same] = await Promise.all([fetchAzureUsage(), fetchAzureUsage()]); // one request for both
    expect(same).toBe(first);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/pronounce\/usage$/);
    expect(first.month.seconds).toBe(600);
    noteAzureAttempt(12);
    const second = await fetchAzureUsage();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect([second.month.seconds, second.today.seconds, second.today.calls]).toEqual([612, 72, 4]);
    invalidateAzureUsage();
    await fetchAzureUsage();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("hides itself against a Worker without the route and stops asking", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: { message: "messages: field required" } }), { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchAzureUsage()).toBeNull();
    expect(await fetchAzureUsage()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns nothing when offline or rate limited, but asks again later", async () => {
    const fetchMock = vi.fn(async () => { throw new TypeError("offline"); });
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchAzureUsage()).toBeNull();
    fetchMock.mockImplementationOnce(async () => new Response(JSON.stringify({ error: "Too Many Requests", code: "rate_limited" }), { status: 429 }));
    expect(await fetchAzureUsage()).toBeNull();
    fetchMock.mockImplementationOnce(async () => reply({}, {}));
    expect(await fetchAzureUsage()).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("rejects replies that are not usage", () => {
    expect(parseUsage(null)).toBeNull();
    expect(parseUsage({ today: { seconds: 1, secondsLimit: 1800 } })).toBeNull();
    expect(parseUsage({ today: { seconds: 1, secondsLimit: 1800 }, month: { seconds: "x", secondsLimit: 16200 } })).toBeNull();
    expect(parseUsage({ today: { seconds: 1, secondsLimit: 1800 }, month: { seconds: 2, secondsLimit: 0 } })).toBeNull();
  });

  it("treats the monthly limit as a reason to fall back", () => {
    expect(shouldFallBack("azure_monthly_limit")).toBe(true);
  });
});

describe("short words", () => {
  it("pads the clip with silence so a word at the very start or end is not cut", () => {
    const out = padSilence(new Float32Array([0.5, -0.5]), 16000);
    expect(out.length).toBe(Math.round(0.3 * 16000) + 2 + Math.round(0.5 * 16000));
    expect(out[Math.round(0.3 * 16000)]).toBe(0.5);
    expect(out[0]).toBe(0);
  });
  it("passes Azure's recognition status on with no_speech", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "x", code: "no_speech", recognitionStatus: "NoMatch" }), { status: 422 })));
    const err = await assessPronunciation({ wav: new Uint8Array(44 + 3200), referenceText: "train" }).catch(e => e);
    expect([err.code, err.recognitionStatus]).toEqual(["no_speech", "NoMatch"]);
    vi.unstubAllGlobals();
  });
});

describe("client error routing", () => {
  it("falls back for service problems but not for no-speech or rate limits", () => {
    for (const c of ["azure_unconfigured", "azure_daily_limit", "azure_error", "network"]) expect(shouldFallBack(c)).toBe(true);
    for (const c of ["no_speech", "rate_limited", "audio_too_short"]) expect(shouldFallBack(c)).toBe(false);
  });
});
