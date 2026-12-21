// Regression tests for the round 1 code review fixes.
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getQuizOptions, checkQuizAnswer, shuffle, loadStreak, loadAnswerCount, loadActivityLog,
  loadWords, didWordsLoadFail, logDailyAnswer,
} from "./utils.jsx";
import { drawBags } from "./screens/horTalletLogic.js";
import { parseBackup, restoreBackup, MAX_BACKUP_BYTES } from "./backup.js";
import { sanitizeImportedWord, clampPoints } from "./wordbank/import.js";
import { WORDS_KEY, ANSWER_COUNT_KEY, STREAK_KEY } from "./constants.js";
import { markAidShown, recordAidAnswer, getMemoryAid, saveCustomHook, LOG_KEY } from "./memory-aid/index.js";

beforeEach(() => localStorage.clear());

describe("getQuizOptions", () => {
  it("terminates when candidates collapse to fewer than three distinct options", () => {
    const bank = [
      { fr: "petit", no: "" }, { fr: "petite", no: "" }, { fr: "petits", no: "" }, { fr: "grande", no: "" },
    ];
    const opts = getQuizOptions({ fr: "grand", no: "" }, bank, false);
    expect(opts).toEqual([""]);
  });
  it("terminates in reverse mode when slash variants repeat the correct answer", () => {
    const bank = [{ fr: "grand / grande", no: "a" }, { fr: "petit", no: "b" }, { fr: "petit / petite", no: "c" }];
    const opts = getQuizOptions({ fr: "grand", no: "x" }, bank, true);
    expect(opts).toContain("grand");
    expect(new Set(opts).size).toBe(opts.length);
  });
  it("returns four distinct options when the bank is large enough", () => {
    const bank = Array.from({ length: 8 }, (_, i) => ({ fr: `mot${i}`, no: `ord${i}` }));
    const opts = getQuizOptions({ fr: "chat", no: "katt" }, bank);
    expect(opts).toHaveLength(4);
    expect(opts).toContain("katt");
  });
});

describe("checkQuizAnswer on very short words", () => {
  const en = { fr: "en", no: "i" };
  it("does not call a complete rewrite of a 2-letter word close", () => {
    expect(checkQuizAnswer("ne", { fr: "en", no: "i" }, true)).toBe("wrong");
    expect(checkQuizAnswer("xx", { fr: "ou", no: "eller" }, true)).toBe("wrong");
    expect(checkQuizAnswer("", { fr: "et", no: "og" }, true)).toBe("wrong");
  });
  it("keeps correct and one-letter slips as before", () => {
    expect(checkQuizAnswer("en", en, true)).toBe("correct");
    expect(checkQuizAnswer("eb", en, true)).toBe("close");
  });
  it("keeps typo tolerance on longer words", () => {
    expect(checkQuizAnswer("bonjuor", { fr: "bonjour", no: "hei" }, true)).toBe("close");
  });
});

describe("drawBags", () => {
  it("returns an empty list for an empty item list instead of looping forever", () => {
    expect(drawBags([], 5)).toEqual([]);
  });
  it("still fills the requested count", () => {
    expect(drawBags([1, 2, 3], 7)).toHaveLength(7);
  });
});

describe("shuffle", () => {
  it("keeps every element and does not mutate the input", () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it("reaches every position for every element (roughly uniform)", () => {
    const counts = Array.from({ length: 3 }, () => [0, 0, 0]);
    for (let n = 0; n < 6000; n++) shuffle([0, 1, 2]).forEach((v, pos) => counts[v][pos]++);
    for (const row of counts) for (const c of row) expect(c).toBeGreaterThan(1700);
  });
});

describe("tolerant storage loaders", () => {
  it("loadStreak survives a stored null", () => {
    localStorage.setItem(STREAK_KEY, "null");
    expect(loadStreak().current).toBe(0);
  });
  it("loadAnswerCount never returns NaN", () => {
    localStorage.setItem(ANSWER_COUNT_KEY, "abc");
    expect(loadAnswerCount()).toBe(0);
  });
  it("activity log drops entries without a date and logging keeps working", () => {
    localStorage.setItem("fransk-activity-log", JSON.stringify([{ answers: 3 }, null, { date: "2026-01-01", answers: 1 }]));
    expect(loadActivityLog()).toEqual([{ date: "2026-01-01", answers: 1 }]);
    expect(() => logDailyAnswer("vocab")).not.toThrow();
    expect(loadActivityLog().length).toBe(2);
  });
});

describe("loadWords failure", () => {
  it("flags a stored bank that cannot be loaded and stashes it, keeping earlier stashes", () => {
    localStorage.setItem(WORDS_KEY, "{\"not\":\"an array\"}");
    expect(loadWords()).toEqual([]);
    expect(didWordsLoadFail()).toBe(true);
    expect(localStorage.getItem(`${WORDS_KEY}-corrupt-backup`)).toBe("{\"not\":\"an array\"}");
    localStorage.setItem(WORDS_KEY, "{\"other\":1}");
    loadWords();
    expect(localStorage.getItem(`${WORDS_KEY}-corrupt-backup`)).toBe("{\"not\":\"an array\"}");
    const rotated = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
      .filter(k => k.startsWith(`${WORDS_KEY}-corrupt-backup-`));
    expect(rotated).toHaveLength(1);
  });
});

describe("backup validation and restore", () => {
  const wrap = (data, extra = {}) => JSON.stringify({ app: "sprakappen", version: 1, data, ...extra });
  it("rejects a word bank value that is not a JSON array", () => {
    expect(() => parseBackup(wrap({ [WORDS_KEY]: "{oops" }))).toThrow("not-a-backup");
    expect(() => parseBackup(wrap({ [WORDS_KEY]: "{}" }))).toThrow("not-a-backup");
    expect(() => parseBackup(wrap({ "fransk-user-profile": "[]" }))).toThrow("not-a-backup");
  });
  it("rejects a newer backup version and oversized text", () => {
    expect(() => parseBackup(wrap({ [WORDS_KEY]: "[]" }, { version: 2 }))).toThrow("unsupported-version");
    expect(() => parseBackup("x".repeat(MAX_BACKUP_BYTES + 1))).toThrow("too-large");
  });
  it("accepts a valid file", () => {
    expect(parseBackup(wrap({ [WORDS_KEY]: "[]" }))).toEqual({ [WORDS_KEY]: "[]" });
  });
  it("rolls every key back when a write fails midway", () => {
    localStorage.setItem("fransk-a", "old-a");
    localStorage.setItem("fransk-b", "old-b");
    const real = localStorage.setItem.bind(localStorage);
    let writes = 0;
    const spy = vi.spyOn(Object.getPrototypeOf(localStorage), "setItem").mockImplementation((k, v) => {
      writes++;
      if (k === "fransk-c") throw new Error("QuotaExceededError");
      return real(k, v);
    });
    try {
      expect(() => restoreBackup({ "fransk-a": "new-a", "fransk-b": "new-b", "fransk-c": "new-c" })).toThrow("restore-failed");
    } finally { spy.mockRestore(); }
    expect(writes).toBeGreaterThan(0);
    expect(localStorage.getItem("fransk-a")).toBe("old-a");
    expect(localStorage.getItem("fransk-b")).toBe("old-b");
    expect(localStorage.getItem("fransk-c")).toBeNull();
  });
});

describe("import range checks", () => {
  it("clamps level and points of imported words", () => {
    const w = sanitizeImportedWord({ fr: "chat", level: 99, points: -4 });
    expect(w.level).toBe(5);
    expect(w.points).toBe(0);
    expect(sanitizeImportedWord({ fr: "chat", level: 2.7, points: 500 })).toMatchObject({ level: 2, points: 20 });
    expect(clampPoints(Infinity)).toBeUndefined();
  });
});

describe("memory aid lookups", () => {
  beforeEach(() => localStorage.setItem("fransk-user-profile", JSON.stringify({ memoryAid: true })));
  it("treats prototype names as ordinary words", () => {
    for (const fr of ["constructor", "toString", "__proto__"]) {
      expect(() => { markAidShown(fr); recordAidAnswer(fr, "correct"); saveCustomHook(fr, "hook"); getMemoryAid({ fr }); }).not.toThrow();
    }
    expect(Object.prototype.aidShown).toBeUndefined();
    expect(JSON.parse(localStorage.getItem(LOG_KEY)).constructor.aided.total).toBe(1);
  });
});
