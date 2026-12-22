import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { exportBackup, parseBackup, restoreBackup } from "./backup.js";
import { loadWords, loadGrammarWords } from "./utils.jsx";

const APP_DATA = {
  "fransk-laering-ord-v2": "[1]",
  "fransk-laering-ord-v2-corrupt-backup": "{x",
  "fransk-game-record-sudoku-lett": "{}",
  "fransk-user-profile": "{}",
  "sprakappen-lang": "de-CH",
  "theme": "dark",
  "sudoku-save": "{}",
  "ordmester-custom-goals": "[]",
  "vocab-goals-order": "[]",
  "de-CH:fransk-laering-ord-v2": "[2]",
  "de-CH:sudoku-save": "{}",
  "de-CH:ordmester-custom-goals": "[]",
  "de-CH:vocab-goals-order": "[]",
};
const FOREIGN = {
  "vinkjeller-token": "secret",
  "sb-project-auth-token": "secret",
  "de-CH:vinkjeller-token": "secret",
  "other:fransk-streak": "x",
  "themes": "x",
};
const DEVICE_KEYS = {
  "fransk-widget-uuid": "abc",
  "fransk-push-enabled": "true",
  "sprakappen-error-log": "[]",
  "de-CH:sprakappen-error-log": "[]",
  "sprakappen-device-key": "k".repeat(43),
  "de-CH:sprakappen-device-key": "k".repeat(43),
};

const fill = (entries) => Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, v));
const dump = () => Object.fromEntries(
  Array.from({ length: localStorage.length }, (_, i) => [localStorage.key(i), localStorage.getItem(localStorage.key(i))]),
);
const file = (data) => JSON.stringify({ app: "sprakappen", version: 1, data });

async function exported(run = exportBackup) {
  let blob;
  URL.createObjectURL = vi.fn((b) => { blob = b; return "blob:x"; });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  run();
  const text = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(blob);
  });
  return { text, data: JSON.parse(text).data };
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("backup", () => {
  it("exports the app's keys for both languages and nothing else", async () => {
    fill({ ...APP_DATA, ...FOREIGN, ...DEVICE_KEYS });
    expect((await exported()).data).toEqual(APP_DATA);
  });

  it("exports both languages while German is active", async () => {
    fill({ ...APP_DATA, ...FOREIGN });
    const original = Object.getOwnPropertyDescriptor(window, "localStorage");
    let data;
    try {
      vi.resetModules();
      const german = await import("./backup.js");
      data = (await exported(german.exportBackup)).data;
      german.restoreBackup({ "fransk-streak": "fr", "de-CH:fransk-streak": "de" });
    } finally {
      Object.defineProperty(window, "localStorage", original);
      vi.resetModules();
    }
    expect(data).toEqual(APP_DATA);
    expect(localStorage.getItem("fransk-streak")).toBe("fr");
    expect(localStorage.getItem("de-CH:fransk-streak")).toBe("de");
    expect(localStorage.getItem("de-CH:de-CH:fransk-streak")).toBeNull();
  });

  it("restores only the app's keys from an old backup and removes nothing", () => {
    const existing = { "vinkjeller-token": "mine", "fransk-mastery-log": "[]", "fransk-widget-uuid": "here" };
    fill(existing);
    restoreBackup(parseBackup(file({ ...APP_DATA, ...FOREIGN, ...DEVICE_KEYS })));
    expect(dump()).toEqual({ ...existing, ...APP_DATA });
  });

  it("ignores foreign and device keys passed straight to restore", () => {
    expect(restoreBackup({ ...FOREIGN, ...DEVICE_KEYS, theme: "light" })).toBe(1);
    expect(dump()).toEqual({ theme: "light" });
  });

  it.each([
    ["not JSON", "{nope"],
    ["null", "null"],
    ["an array", "[]"],
    ["another app's file", JSON.stringify({ app: "other", data: APP_DATA })],
    ["no data", JSON.stringify({ app: "sprakappen" })],
    ["array data", file(["x"])],
    ["string data", file("x")],
    ["a non-string value after a valid one", file({ theme: "light", "fransk-streak": 1 })],
    ["empty data", file({})],
    ["only foreign keys", file({ ...FOREIGN, ...DEVICE_KEYS })],
  ])("writes nothing for %s", (_, text) => {
    fill({ theme: "dark" });
    const set = vi.spyOn(localStorage, "setItem");
    expect(() => restoreBackup(parseBackup(text))).toThrow();
    expect(set).not.toHaveBeenCalled();
    expect(dump()).toEqual({ theme: "dark" });
  });

  it("writes nothing when restore gets a non-string value", () => {
    expect(() => restoreBackup({ theme: "light", "fransk-streak": 1 })).toThrow();
    expect(dump()).toEqual({});
  });
});

describe("restoring a backup made before the word migrations", () => {
  const WORDS = "fransk-laering-ord-v2";
  const base = { level: 2, nextReview: 5, added: 1, points: 7.5, goal: "core", cat: "Mine ord", catLocked: true, forms: [["x", "n", "y"]] };
  const stored = [
    { ...base, id: 1, fr: "porte", no: "døren", phonetic: "gammel" },
    { ...base, id: 2, fr: "connaître", no: "å kjenne", phonetic: "konætr" },
  ];
  const grammar = [{ ...base, id: 3, fr: "je suis", no: "jeg er", phonetic: "sjø swi" }];
  const flags = {
    "fransk-wb-migration": "6",
    "fransk-phonetic-migration": "4",
    "fransk-grammar-fix-migration": "1",
    "fransk-paren-repair": "1",
  };
  const restore = (data) => restoreBackup(parseBackup(file(data)));

  it("migrates the restored words and keeps points, goals, ids and categories", () => {
    fill({ ...flags, "fransk-streak": "kept" });
    restore({ [WORDS]: JSON.stringify(stored), "fransk-grammar-words": JSON.stringify(grammar) });
    const words = loadWords();
    expect(words[0]).toEqual({ ...stored[0], no: "døren / gaten (på flyplass)", phonetic: "port" });
    expect(words[1]).toEqual({ ...stored[1], no: "å kjenne (noen/noe)" });
    expect(loadGrammarWords()).toEqual([{ ...grammar[0], phonetic: "sjə swi" }]);
    expect(localStorage.getItem("fransk-wb-migration")).toBe("6");
    expect(localStorage.getItem("fransk-streak")).toBe("kept");
  });

  it.each([
    ["from before the migrations", {}],
    ["already on version 3", { "fransk-phonetic-migration": "3" }],
  ])("applies the version 4 category fix to a backup %s", (_, own) => {
    fill(flags);
    const eat = { ...base, id: 4, fr: "manger", no: "å spise", phonetic: "mɑ̃sje", cat: "Kropp og helse" };
    restore({ ...own, [WORDS]: JSON.stringify([eat]) });
    expect(loadWords()[0]).toMatchObject({ cat: "Mat og drikke", points: eat.points, goal: eat.goal, id: eat.id });
  });

  it("keeps the migration state a backup brings, so later edits survive", () => {
    fill(flags);
    restore({ ...flags, [WORDS]: JSON.stringify(stored), "fransk-grammar-words": JSON.stringify(grammar) });
    expect(loadWords()).toEqual(stored);
    expect(loadGrammarWords()).toEqual(grammar);
  });

  it("only reopens the migrations for the word lists in the backup", () => {
    const current = { ...flags, "de-CH:fransk-de-form-fix-migration": "2", "de-CH:fransk-paren-repair": "1" };
    fill(current);
    restore({ "fransk-grammar-words": "[]" });
    const { "fransk-grammar-fix-migration": _, ...rest } = current;
    expect(dump()).toEqual({ ...rest, "fransk-grammar-words": "[]" });
  });

  it("reopens the German migrations for restored German words", () => {
    const current = { ...flags, "de-CH:fransk-de-form-fix-migration": "2", "de-CH:fransk-paren-repair": "1" };
    fill(current);
    restore({ ["de-CH:" + WORDS]: "[]" });
    expect(dump()).toEqual({ ...flags, ["de-CH:" + WORDS]: "[]" });
  });
});
