import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  dateStr, todayStr, touchStreak, loadStreak, checkQuizAnswer,
  applyAnswerToWord, selectExerciseWords, loadWords, saveWords, saveUserProfile, DEFAULT_PROFILE,
} from "./utils.jsx";
import { parseBackup } from "./backup.js";
import { WORDS_KEY } from "./constants.js";

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

describe("dateStr", () => {
  it("steps whole calendar days across the spring DST changeover", () => {
    // Europe/Oslo DST starts 2026-03-29; the local calendar must still advance by 1.
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 30, 0, 30)); // 30 Mar, 00:30 local
    expect(dateStr(-1)).toBe("2026-03-29");
    expect(dateStr(-2)).toBe("2026-03-28");
  });
  it("todayStr matches local date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5, 23, 59));
    expect(todayStr()).toBe("2026-01-05");
  });
});

describe("touchStreak", () => {
  it("continues on consecutive days and resets after a gap", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 1, 12));
    expect(touchStreak()).toBe(1);
    vi.setSystemTime(new Date(2026, 5, 2, 12));
    expect(touchStreak()).toBe(2);
    vi.setSystemTime(new Date(2026, 5, 5, 12));
    expect(touchStreak()).toBe(1);
    expect(loadStreak().current).toBe(1);
  });
});

describe("checkQuizAnswer", () => {
  const card = { fr: "café", no: "kaffe" };
  it("accepts diacritic-free French by default", () => {
    expect(checkQuizAnswer("cafe", card, true)).toBe("correct");
  });
  it("marks accent slips as close when strictAccents is on", () => {
    saveUserProfile({ ...DEFAULT_PROFILE, strictAccents: true });
    expect(checkQuizAnswer("cafe", card, true)).toBe("close");
    expect(checkQuizAnswer("café", card, true)).toBe("correct");
  });
  it("does not apply accent strictness to Norwegian answers", () => {
    saveUserProfile({ ...DEFAULT_PROFILE, strictAccents: true });
    expect(checkQuizAnswer("kaffe", card, false)).toBe("correct");
  });
  it("rejects unrelated answers", () => {
    expect(checkQuizAnswer("banan", card, true)).toBe("wrong");
  });
});

describe("applyAnswerToWord", () => {
  it("schedules the next review after a correct answer", () => {
    const w = { id: 1, fr: "chat", no: "katt", points: 0, level: 0, nextReview: 0 };
    const out = applyAnswerToWord(w, "correct", 10);
    expect(out.points).toBe(1);
    expect(out.level).toBe(1);
    expect(out.nextReview).toBeGreaterThan(Date.now());
  });
  it("leaves the word untouched on a close answer", () => {
    const w = { id: 1, fr: "chat", no: "katt", points: 3, level: 2, nextReview: 5 };
    expect(applyAnswerToWord(w, "close", 10)).toEqual(w);
  });
});

describe("selectExerciseWords", () => {
  it("returns due words first within the same tier", () => {
    const past = Date.now() - 1000;
    const future = Date.now() + 86400000;
    const words = Array.from({ length: 30 }, (_, i) => ({
      id: i, fr: `w${i}`, no: `n${i}`, points: 0, nextReview: i < 5 ? past : future,
    }));
    const picked = selectExerciseWords(words, 5).map(w => w.id).sort((a, b) => a - b);
    expect(picked).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("corrupt word bank", () => {
  it("stashes the raw value instead of losing it", () => {
    localStorage.setItem("fransk-laering-ord-v2", "{not json");
    expect(loadWords()).toEqual([]);
    expect(localStorage.getItem("fransk-laering-ord-v2-corrupt-backup")).toBe("{not json");
  });
});

describe("parseBackup", () => {
  it("accepts a valid backup and drops device-level keys", () => {
    const text = JSON.stringify({ app: "sprakappen", version: 1, data: { "fransk-streak": "{}", "fransk-widget-uuid": "abc" } });
    expect(parseBackup(text)).toEqual({ "fransk-streak": "{}" });
  });
  it("rejects foreign or malformed files", () => {
    expect(() => parseBackup("nope")).toThrow();
    expect(() => parseBackup(JSON.stringify({ app: "other", data: {} }))).toThrow();
    expect(() => parseBackup(JSON.stringify({ app: "sprakappen", data: { a: 1 } }))).toThrow();
  });
});

describe("word bank migrations", () => {
  it("never remaps a category the user picked (catLocked)", () => {
    // empty migration version = new device after import
    const base = { level: 0, nextReview: 0, added: 0, points: 0 };
    localStorage.setItem(WORDS_KEY, JSON.stringify([
      { ...base, id: 1, fr: "acheter", no: "å kjøpe", cat: "Min egen", catLocked: true },
      { ...base, id: 2, fr: "manger", no: "å spise", cat: "Min egen" },
    ]));
    const loaded = loadWords();
    expect(loaded.find(w => w.fr === "acheter").cat).toBe("Min egen");
  });
  it("puts back a parenthesis an older load cut off, once, and saves it", () => {
    localStorage.setItem("fransk-wb-migration", "6");
    localStorage.setItem("fransk-phonetic-migration", "3");
    const base = { level: 1, nextReview: 0, added: 0, points: 9, goal: "tdf", cat: "Min egen", catLocked: true };
    const stored = [
      { ...base, id: 1, fr: "connaître", no: "å kjenne", phonetic: "konætr" },
      { ...base, id: 2, fr: "mon mot", no: "mitt ord", phonetic: "" },
    ];
    localStorage.setItem(WORDS_KEY, JSON.stringify(stored));
    const loaded = loadWords();
    expect(loaded[0]).toMatchObject({ ...stored[0], no: "å kjenne (noen/noe)" });
    expect(loaded[1]).toMatchObject(stored[1]);
    expect(JSON.parse(localStorage.getItem(WORDS_KEY))[0].no).toBe("å kjenne (noen/noe)");
    expect(localStorage.getItem(WORDS_KEY + "-paren-repair-backup")).toBe(JSON.stringify(stored));
  });

  it("keeps a trailing parenthesis in the translation on every load", () => {
    const base = { level: 0, nextReview: 0, added: 0, points: 3 };
    localStorage.setItem(WORDS_KEY, JSON.stringify([
      { ...base, id: 1, fr: "connaître", no: "å kjenne (noen/noe)", phonetic: "konætr" },
      { ...base, id: 2, fr: "mon mot", no: "mitt ord (eget)", phonetic: "" },
    ]));
    loadWords();
    const loaded = loadWords();
    expect(loaded.find(w => w.id === 1).no).toBe("å kjenne (noen/noe)");
    expect(loaded.find(w => w.id === 2)).toMatchObject({ no: "mitt ord (eget)", phonetic: "" });
  });
});

describe("duplicate word ids in stored banks", () => {
  const base = { level: 0, nextReview: 0, added: 0 };
  it("repairs shared ids once, keeps every word and its points, and stores a backup", () => {
    const stored = [
      { ...base, id: 42, fr: "chat", no: "katt", points: 12 },
      { ...base, id: 42, fr: "chien", no: "hund", points: 3 },
      { ...base, id: 43, fr: "oiseau", no: "fugl", points: 0 },
    ];
    localStorage.setItem("fransk-wb-migration", "99"); // skip the old vocab migrations
    localStorage.setItem(WORDS_KEY, JSON.stringify(stored));
    const loaded = loadWords();
    expect(new Set(loaded.map(w => w.id)).size).toBe(3);
    expect(loaded.map(w => [w.fr, w.points])).toEqual([["chat", 12], ["chien", 3], ["oiseau", 0]]);
    expect(localStorage.getItem(WORDS_KEY + "-id-repair-backup")).toBe(JSON.stringify(stored));
    const again = loadWords();
    expect(again.map(w => w.id)).toEqual(loaded.map(w => w.id)); // stable on the second load
  });
});

describe("checkQuizAnswer strictParticles", () => {
  const strict = { strictParticles: true };
  it("is off by default: article and person mistakes behave as before", () => {
    expect(checkQuizAnswer("la chat", { fr: "le chat", no: "katten" }, true)).not.toBe("wrong");
  });
  it("rejects the wrong article, a missing article and the wrong person", () => {
    expect(checkQuizAnswer("la chat", { fr: "le chat", no: "katten" }, true, strict)).toBe("wrong");
    expect(checkQuizAnswer("chat", { fr: "le chat", no: "katten" }, true, strict)).toBe("wrong");
    expect(checkQuizAnswer("il parle", { fr: "je parle", no: "jeg snakker" }, true, strict)).toBe("wrong");
  });
  it("accepts the right article or person, also with an elided j'", () => {
    expect(checkQuizAnswer("le chat", { fr: "le chat", no: "katten" }, true, strict)).toBe("correct");
    expect(checkQuizAnswer("je parle", { fr: "je parle", no: "jeg snakker" }, true, strict)).toBe("correct");
    expect(checkQuizAnswer("j'ai", { fr: "j'ai", no: "jeg har" }, true, strict)).toBe("correct");
  });
  it("keeps a spelling slip with the right person as close, and German articles work", () => {
    expect(checkQuizAnswer("tu parle", { fr: "tu parles", no: "du snakker" }, true, strict)).toBe("close");
    expect(checkQuizAnswer("der hund", { fr: "der Hund", no: "hunden" }, true, strict)).toBe("correct");
    expect(checkQuizAnswer("die hund", { fr: "der Hund", no: "hunden" }, true, strict)).toBe("wrong");
  });
  it("only applies to target-language answers", () => {
    expect(checkQuizAnswer("katten", { fr: "le chat", no: "katten" }, false, strict)).toBe("correct");
  });
});

describe("loadWords on a new device", () => {
  it("keeps words saved after the first empty load (no old migrations on new data)", () => {
    expect(loadWords()).toEqual([]);
    saveWords([
      { id: 1, fr: "Je suis fatigué ce soir", no: "jeg er trøtt i kveld", points: 30 },
      { id: 2, fr: "vélo", no: "sykkel", points: 10, cat: "Mine ord" },
    ]);
    const after = loadWords();
    expect(after.map(w => w.fr)).toEqual(["Je suis fatigué ce soir", "vélo"]);
    expect(after[1].cat).toBe("Mine ord");
  });
});
