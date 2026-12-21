// Regression tests for the round 2 review fixes.
import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  getQuizOptions, loadWords, didWordsLoadFail, loadUserProfile, logWordAnswer, loadWorstWords, clearWordError,
} from "./utils.jsx";
import { streakGoalMet } from "./habit/streak.js";
import { parseBackup, restoreBackup, MAX_BACKUP_BYTES } from "./backup.js";
import { WORDS_KEY } from "./constants.js";
import { shouldReloadForPreloadError, PRELOAD_RELOAD_KEY } from "./preload-guard.js";
import { fitProxyMessages, PROXY_LIMITS } from "./api.js";
import { startRecording } from "./pronunciation/recorder.js";

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe("getQuizOptions", () => {
  it("never offers an empty option and still gives four distinct ones", () => {
    const bank = [
      ...Array.from({ length: 6 }, (_, i) => ({ fr: `mot${i}`, no: `ord${i}` })),
      { fr: "vide", no: "" }, { fr: "vide2", no: "   " }, { fr: "dup", no: "ord1" },
    ];
    for (let n = 0; n < 50; n++) {
      const opts = getQuizOptions({ fr: "chat", no: "katt" }, bank);
      expect(opts).toHaveLength(4);
      expect(new Set(opts).size).toBe(4);
      expect(opts.every(o => o.trim() !== "")).toBe(true);
    }
  });
  it("copes with a bank entry that has no translation field at all", () => {
    const bank = [{ fr: "a" }, { fr: "b", no: "bb" }, { fr: "c", no: "cc" }, { fr: "d", no: "dd" }];
    expect(getQuizOptions({ fr: "chat", no: "katt" }, bank)).toHaveLength(4);
  });
});

describe("loadWords", () => {
  const stashKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(k => k.includes("corrupt-backup"));

  it("stashes and flags an unparseable bank", () => {
    localStorage.setItem(WORDS_KEY, "{oops");
    expect(loadWords()).toEqual([]);
    expect(didWordsLoadFail()).toBe(true);
    expect(stashKeys()).toHaveLength(1);
  });

  it("does not write the bank back when nothing was migrated", () => {
    const fresh = [{ id: 1, fr: "chat", no: "katt", phonetic: "sja", forms: ["chat"], level: 0, points: 0, goal: "core" }];
    localStorage.setItem(WORDS_KEY, JSON.stringify(fresh));
    loadWords(); // first load may migrate and write
    const stored = localStorage.getItem(WORDS_KEY);
    const set = vi.spyOn(Object.getPrototypeOf(localStorage), "setItem");
    loadWords();
    expect(set.mock.calls.filter(([k]) => k === WORDS_KEY)).toEqual([]);
    expect(localStorage.getItem(WORDS_KEY)).toBe(stored);
    set.mockRestore();
  });

  it("a storage error during migration is not treated as corruption", () => {
    const words = [{ id: 1, fr: "chat", no: "katt", phonetic: "sja", forms: ["chat"], level: 0, points: 0 }];
    localStorage.setItem(WORDS_KEY, JSON.stringify(words));
    const set = vi.spyOn(Object.getPrototypeOf(localStorage), "setItem").mockImplementation(() => { throw new Error("QuotaExceededError"); });
    let loaded;
    expect(() => { loaded = loadWords(); }).not.toThrow();
    set.mockRestore();
    expect(loaded.map(w => w.fr)).toContain("chat");
    expect(stashKeys()).toEqual([]);
  });
});

describe("daily goal", () => {
  it("lets 150 be chosen: the old default is migrated once, then 150 stays", () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ dailyGoal: 150 }));
    expect(loadUserProfile().dailyGoal).toBe(40);
    localStorage.setItem("fransk-user-profile", JSON.stringify({ dailyGoal: 150 })); // chosen in the picker
    expect(loadUserProfile().dailyGoal).toBe(150);
    expect(loadUserProfile().dailyGoal).toBe(150);
  });
  it("keeps every other value, and replaces a null/0 goal from a hand-edited profile", () => {
    localStorage.setItem("fransk-user-profile", JSON.stringify({ dailyGoal: 60 }));
    expect(loadUserProfile().dailyGoal).toBe(60);
    for (const bad of [null, 0, -3, "x"]) {
      localStorage.setItem("fransk-user-profile", JSON.stringify({ dailyGoal: bad }));
      expect(loadUserProfile().dailyGoal).toBe(40);
    }
  });
  it("streakGoalMet never counts an empty day as met for a null/0 goal", () => {
    expect(streakGoalMet({ answers: 0, goal: null })).toBe(false);
    expect(streakGoalMet({ answers: 0, goal: 0 })).toBe(false);
    expect(streakGoalMet({ answers: 40, goal: null })).toBe(true);
    expect(streakGoalMet({ answers: 5, goal: 5 })).toBe(true);
  });
});

describe("word error history", () => {
  it("records words that are named like Object.prototype members", () => {
    logWordAnswer("constructor", "konstruktør", "", 0, 0, "wrong");
    logWordAnswer("__proto__", "x", "", 0, 0, "wrong");
    expect(loadWorstWords().map(e => e.fr)).toContain("constructor");
    clearWordError("constructor");
    expect(loadWorstWords().map(e => e.fr)).not.toContain("constructor");
  });
});

describe("backup", () => {
  const wrap = (data, extra = {}) => JSON.stringify({ app: "sprakappen", version: 1, data, ...extra });
  it("measures the size on the raw text and reports it as its own error", () => {
    expect(MAX_BACKUP_BYTES).toBeGreaterThanOrEqual(5 * 1024 * 1024);
    expect(() => parseBackup("x".repeat(MAX_BACKUP_BYTES + 1))).toThrow("too-large");
    // A backup of 4.5 MB of data is larger as text (JSON inside JSON) and must still load.
    const big = JSON.stringify([{ fr: "a".repeat(4_500_000) }]);
    expect(parseBackup(wrap({ [WORDS_KEY]: big }))[WORDS_KEY]).toBe(big);
  });
  it("tells a failed rollback apart from a clean one", () => {
    localStorage.setItem("fransk-a", "old-a");
    const proto = Object.getPrototypeOf(localStorage);
    const real = proto.setItem;
    // Clean rollback: only the new write fails.
    let spy = vi.spyOn(proto, "setItem").mockImplementation(function (k, v) { if (k === "fransk-c") throw new Error("quota"); return real.call(this, k, v); });
    expect(() => restoreBackup({ "fransk-a": "new-a", "fransk-c": "c" })).toThrow("restore-failed");
    spy.mockRestore();
    expect(localStorage.getItem("fransk-a")).toBe("old-a");
    // The rollback write fails too.
    let writes = 0;
    spy = vi.spyOn(proto, "setItem").mockImplementation(function (k, v) { writes++; if (writes > 1) throw new Error("quota"); return real.call(this, k, v); });
    expect(() => restoreBackup({ "fransk-a": "new-a", "fransk-c": "c" })).toThrow("restore-partial");
    spy.mockRestore();
  });
});

describe("preload error guard", () => {
  it("allows one reload per build, however much time passes", () => {
    expect(shouldReloadForPreloadError("build-1")).toBe(true);
    expect(shouldReloadForPreloadError("build-1")).toBe(false);
    vi.useFakeTimers();
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(shouldReloadForPreloadError("build-1")).toBe(false);
    vi.useRealTimers();
    expect(sessionStorage.getItem(PRELOAD_RELOAD_KEY)).toBe("build-1");
  });
  it("a new build gets its own single reload", () => {
    expect(shouldReloadForPreloadError("build-1")).toBe(true);
    expect(shouldReloadForPreloadError("build-2")).toBe(true);
    expect(shouldReloadForPreloadError("build-2")).toBe(false);
  });
  it("does not reload when sessionStorage is unavailable", () => {
    const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
    expect(shouldReloadForPreloadError("b", broken)).toBe(false);
  });
});

describe("request size", () => {
  it("keeps the last messages and clips long ones to the Worker's limits", () => {
    const messages = Array.from({ length: 50 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i}`.padEnd(PROXY_LIMITS.content + 100, "x") }));
    const out = fitProxyMessages({ system: "s", messages });
    expect(out.messages).toHaveLength(PROXY_LIMITS.messages);
    expect(out.messages.at(-1).content.startsWith("m49")).toBe(true);
    expect(out.messages.every(m => m.content.length === PROXY_LIMITS.content)).toBe(true);
    expect(fitProxyMessages({ referenceText: "x" })).toEqual({ referenceText: "x" });
  });
});

describe("recorder errors", () => {
  const savedMD = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  afterEach(() => {
    if (savedMD) Object.defineProperty(navigator, "mediaDevices", savedMD); else delete navigator.mediaDevices;
    delete window.MediaRecorder;
  });
  const setup = ({ gum, recorder }) => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: gum } });
    window.MediaRecorder = recorder;
  };
  const named = (name) => Object.assign(new Error(name), { name });
  it("keeps the real cause instead of reporting every failure as a missing microphone", async () => {
    setup({ gum: async () => { throw named("NotFoundError"); }, recorder: function () {} });
    await expect(startRecording()).rejects.toMatchObject({ code: "audio-capture" });
    setup({ gum: async () => { throw named("NotAllowedError"); }, recorder: function () {} });
    await expect(startRecording()).rejects.toMatchObject({ code: "not-allowed" });
    setup({ gum: async () => { throw named("NotReadableError"); }, recorder: function () {} });
    await expect(startRecording()).rejects.toMatchObject({ code: "start-failed" });
    const track = { stop: vi.fn() };
    const stream = { getTracks: () => [track] };
    setup({ gum: async () => stream, recorder: function () { throw named("NotSupportedError"); } });
    const err = await startRecording().catch(e => e);
    expect(err.code).toBe("unsupported");
    expect(err.cause.name).toBe("NotSupportedError");
    expect(track.stop).toHaveBeenCalled();
  });
});
