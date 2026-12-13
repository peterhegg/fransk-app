import { describe, it, expect } from "vitest";
import {
  firstMeaning, memoryPool, canPlayMemory, buildMemoryCards, memoryRound, tidspressPool, canPlayTidspress,
  tidspressPoints, tidspressOptions, recordSubtitle, memoryTokens, memoryColumns, MEMORY_MAX_PAIRS,
} from "./spillALogic.js";
import { submitScore, loadRecord } from "../components/frame/gameRecord.js";

const word = (fr, no, extra = {}) => ({ fr, no, ...extra });
const bank = (n) => Array.from({ length: n }, (_, i) => word(`mot${i}`, `ord${i}`));

describe("firstMeaning", () => {
  it("keeps the text before the slash", () => {
    expect(firstMeaning("å bære / å ha på seg")).toBe("å bære");
    expect(firstMeaning("  massøren/medisinsk personell ")).toBe("massøren");
    expect(firstMeaning("hus")).toBe("hus");
    expect(firstMeaning(undefined)).toBe("");
  });
});

describe("Memory words", () => {
  it("needs 4 pairs", () => {
    expect(canPlayMemory(bank(3))).toBe(false);
    expect(canPlayMemory(bank(4))).toBe(true);
    expect(canPlayMemory([])).toBe(false);
    expect(canPlayMemory(undefined)).toBe(false);
  });

  it("never lets two cards look the same", () => {
    const pool = memoryPool([
      word("la maison", "huset"),
      word("la maison", "hjemmet"),          // same French text
      word("le toit", "huset"),              // same Norwegian text
      word("le chat", "katt / katten"),
      word("Le Chat", "kisen"),              // same French text, other case
      word("taxi", "Taxi"),                  // both sides look the same
      word("", "tom"),
      word("vide", ""),
    ]);
    expect(pool.map(w => w.fr)).toEqual(["la maison", "le chat"]);
  });

  it("compares the shown first meaning, not the whole text", () => {
    const pool = memoryPool([word("porter", "å bære / å ha på seg"), word("mettre", "å bære")]);
    expect(pool).toHaveLength(1);
  });

  it("builds two cards per word with the first meaning as text", () => {
    const cards = buildMemoryCards([word("porter", "å bære / å ha på seg"), word("le chat", "katten")], c => c);
    expect(cards).toHaveLength(4);
    expect(cards.map(c => c.text)).toEqual(["porter", "å bære", "le chat", "katten"]);
    expect(cards.filter(c => c.pairId === 0).map(c => c.side).sort()).toEqual(["fr", "no"]);
    expect(new Set(cards.map(c => c.id)).size).toBe(4);
  });

  it("makes a board of 4 to 8 pairs, or says there are too few words", () => {
    const small = memoryRound(bank(3));
    expect(small).toMatchObject({ enough: false, available: 3, cards: [] });
    const five = memoryRound(bank(5));
    expect(five.cards).toHaveLength(10);
    const many = memoryRound(bank(40));
    expect(many.cards).toHaveLength(MEMORY_MAX_PAIRS * 2);
    expect(new Set(many.cards.map(c => c.text)).size).toBe(many.cards.length);
  });

  it("counts only usable words when the bank has duplicates", () => {
    const dup = [...bank(3), word("mot0", "annet")];
    expect(memoryRound(dup).enough).toBe(false);
  });
});

describe("Memory card size for long words", () => {
  const cards = (...texts) => texts.map(text => ({ text }));

  it("splits the board text into the pieces that cannot be broken", () => {
    expect(memoryTokens(cards("sykkeldatamaskinen", "å ha lyst på", "vingt-et-un", "l'eau")).sort()).toEqual(
      ["sykkeldatamaskinen", "å", "ha", "lyst", "på", "vingt-", "et-", "un", "l'eau"].sort());
    expect(memoryTokens(cards("katten", "katten"))).toEqual(["katten"]);
    expect(memoryTokens(undefined)).toEqual([]);
  });

  it("keeps 4 columns while the widest word fits a card", () => {
    // 351 px board, 8 px gaps: 4 columns of 81.75 px, 3 of 111.7 px, 2 of 171.5 px
    expect(memoryColumns(351, 70)).toBe(4);
    expect(memoryColumns(351, 81.75)).toBe(4);
  });

  it("uses fewer, wider columns for longer words, never fewer than 2", () => {
    expect(memoryColumns(351, 82)).toBe(3);
    expect(memoryColumns(351, 111)).toBe(3);
    expect(memoryColumns(351, 112)).toBe(2);
    expect(memoryColumns(351, 171)).toBe(2);
    expect(memoryColumns(351, 400)).toBe(2);
  });

  it("keeps 4 columns until the board has been laid out", () => {
    expect(memoryColumns(0, 150)).toBe(4);
    expect(memoryColumns(undefined, 150)).toBe(4);
  });
});

describe("Tidspress words and points", () => {
  it("needs 8 different foreign words", () => {
    expect(canPlayTidspress(bank(7))).toBe(false);
    expect(canPlayTidspress(bank(8))).toBe(true);
    expect(canPlayTidspress([...bank(7), word("mot1", "noe annet")])).toBe(false);
    expect(canPlayTidspress([])).toBe(false);
  });

  it("asks one question per foreign word and skips empty words", () => {
    const pool = tidspressPool([word("le chat", "katten"), word("Le Chat", "hankatten"), word("", "tom"), word("vide", ""), word("la rue", "gata")]);
    expect(pool.map(w => w.fr)).toEqual(["le chat", "la rue"]);
  });

  it("gives 10 points, and 15 from the fifth right answer in a row", () => {
    expect([1, 2, 3, 4].map(tidspressPoints)).toEqual([10, 10, 10, 10]);
    expect([5, 6, 12].map(tidspressPoints)).toEqual([15, 15, 15]);
  });

  it("makes four options with the right one, and no second right answer", () => {
    const words = [
      word("conduire", "å kjøre"), word("rouler", "å kjøre / å rulle"), word("manger", "å spise"),
      word("boire", "å drikke"), word("dormir", "å sove"), word("courir", "å løpe"), word("lire", "å lese"), word("écrire", "å skrive"),
    ];
    for (let i = 0; i < 30; i++) {
      const opts = tidspressOptions(words[0], words);
      expect(opts).toHaveLength(4);
      expect(opts).toContain("conduire");
      expect(opts).not.toContain("rouler");
      expect(new Set(opts).size).toBe(4);
    }
  });
});

describe("recordSubtitle", () => {
  it("shows old → new only for a real new record that beat an old one", () => {
    expect(recordSubtitle({ score: 420, previous: 350, isRecord: true })).toBe("Forrige rekord: 350 → 420");
    expect(recordSubtitle({ score: 350, previous: 350, isRecord: false })).toBeUndefined();
    expect(recordSubtitle({ score: 90, previous: null, isRecord: true })).toBeUndefined();
    expect(recordSubtitle(null)).toBeUndefined();
  });

  it("formats time records as m:ss", () => {
    expect(recordSubtitle({ score: 58, previous: 65, isRecord: true }, "seconds")).toBe("Forrige rekord: 1:05 → 0:58");
  });

  it("never reads «350 → 350» from the saved record", () => {
    localStorage.clear();
    localStorage.setItem("fransk-tidspress-highscore", "350");
    const same = submitScore("tidspress", null, 350);
    expect(same.isRecord).toBe(false);
    expect(recordSubtitle(same)).toBeUndefined();
    const better = submitScore("tidspress", null, 420);
    expect(recordSubtitle(better)).toBe("Forrige rekord: 350 → 420");
    expect(loadRecord("tidspress").score).toBe(420);
    expect(localStorage.getItem("fransk-tidspress-highscore")).toBe("350");
  });

  it("keeps Memory times lower-is-better with an old record in seconds", () => {
    localStorage.clear();
    expect(submitScore("memory", null, 70, "lower").isRecord).toBe(true);
    expect(submitScore("memory", null, 80, "lower")).toMatchObject({ isRecord: false, previous: 70 });
    const r = submitScore("memory", null, 61, "lower");
    expect(recordSubtitle(r, "seconds")).toBe("Forrige rekord: 1:10 → 1:01");
  });
});
