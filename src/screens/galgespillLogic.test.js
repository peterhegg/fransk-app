import { describe, it, expect } from "vitest";
import { LANGUAGES } from "../languages/index.js";
import {
  guessKey, keyboardLetters, bareText, lettersOf, isGalgeWord, galgespillPool, canPlayGalgespill, wordOrder, newGame, guess,
  statusOf, livesLeft, canHear, visibleSlots, keyState, inWord, isGuessed, galgespillScore, cyclistStage, keyRows,
  GALGESPILL_MIN_WORDS, LIVES, HELP_AFTER, MIN_LETTERS, MAX_LETTERS,
} from "./galgespillLogic.js";

const FR = LANGUAGES.fr;
const DE = LANGUAGES["de-CH"];

const FR_BANK = [
  ["le chat", "katten / hannkatten"], ["la chambre", "rommet"], ["l'été", "sommeren"], ["le café", "kaffen"], ["merci", "takk"],
  ["à droite", "til høyre"], ["grand-père", "bestefar"], ["aujourd'hui", "i dag"], ["il", "han"], ["très bien", "veldig bra"],
  ["ami / amie", "venn"], ["le garçon", "gutten"], ["l'œuf", "egget"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));

const DE_BANK = [
  ["der Mann", "mannen"], ["die Frau", "kvinnen"], ["das Haus", "huset"], ["gehen", "å gå"], ["schön", "pen"],
  ["die Strasse", "gata"], ["der Fuss", "foten"], ["das Mädchen", "jenta"], ["über", "over"], ["Grüezi", "hei"], ["die Straße", "gata (ß)"],
].map(([fr, no], i) => ({ id: i + 1, fr, no, points: 0 }));

const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const play = (game, keys) => keys.reduce((g, k) => guess(g, k), game);
const entryOf = (text, lang = FR) => galgespillPool([{ id: 1, fr: text, no: "x" }], lang)[0];

describe("Galgespill: keyboard from the language file", () => {
  it("French: a-z only, accents fold into the base letter", () => {
    const keys = keyboardLetters(FR);
    expect(keys).toHaveLength(26);
    expect(keys.join("")).toBe("abcdefghijklmnopqrstuvwxyz");
    expect(guessKey("é", FR)).toBe("e");
    expect(guessKey("É", FR)).toBe("e");
    expect(guessKey("ç", FR)).toBe("c");
    expect(guessKey("û", FR)).toBe("u");
  });

  it("de-CH: a-z plus ä ö ü as their own keys, never ß", () => {
    const keys = keyboardLetters(DE);
    expect(keys).toHaveLength(29);
    expect(keys.slice(0, 26).join("")).toBe("abcdefghijklmnopqrstuvwxyz");
    expect(keys.slice(26)).toEqual(["ä", "ö", "ü"]);
    expect(keys).not.toContain("ß");
    expect(guessKey("ä", DE)).toBe("ä");
    expect(guessKey("Ü", DE)).toBe("ü");
    expect(guessKey("a", DE)).toBe("a");
  });

  it("lays out 7 keys per row (6 when there are 29) with a shorter last row", () => {
    expect(keyRows(keyboardLetters(FR)).perRow).toBe(7);
    expect(keyRows(keyboardLetters(FR)).rows.map(r => r.length)).toEqual([7, 7, 7, 5]);
    expect(keyRows(keyboardLetters(DE)).perRow).toBe(6);
    expect(keyRows(keyboardLetters(DE)).rows.map(r => r.length)).toEqual([6, 6, 6, 6, 5]);
  });
});

describe("Galgespill: which words are asked", () => {
  it("takes the first alternative and drops the article from the language file", () => {
    expect(bareText("le chat", FR)).toBe("chat");
    expect(bareText("l'été", FR)).toBe("été");
    expect(bareText("ami / amie", FR)).toBe("ami");
    expect(bareText("der Mann", DE)).toBe("Mann");
    expect(bareText("aujourd’hui", FR)).toBe("aujourd'hui");
    expect(bareText("à  droite", FR)).toBe("à droite");
  });

  it("counts letters without spaces, hyphens and apostrophes", () => {
    expect(lettersOf("aujourd'hui")).toHaveLength(10);
    expect(lettersOf("grand-père")).toHaveLength(9);
    expect(lettersOf("à droite")).toHaveLength(7);
  });

  it("accepts 3-10 letters with separators and rejects the rest", () => {
    expect([MIN_LETTERS, MAX_LETTERS]).toEqual([3, 10]);
    for (const ok of ["chat", "été", "à droite", "grand-père", "aujourd'hui", "très bien", "garçon"]) expect(isGalgeWord(ok, FR), ok).toBe(true);
    for (const bad of ["il", "ab", "chambres-fortes", "", "20 ans", "œuf", "quoi ?", "-chat", "chat ", "a b c d"]) expect(isGalgeWord(bad, FR), bad).toBe(false);
    for (const ok of ["Mann", "Mädchen", "über", "Strasse"]) expect(isGalgeWord(ok, DE), ok).toBe(true);
    for (const bad of ["Straße", "Fuß", "je"]) expect(isGalgeWord(bad, DE), bad).toBe(false);
  });

  it("builds the French pool: shown spelling, first meaning as the hint, bank fields kept", () => {
    const pool = galgespillPool(FR_BANK, FR);
    const texts = pool.map(w => w.text);
    expect(texts).toEqual(["chat", "chambre", "été", "café", "merci", "à droite", "grand-père", "aujourd'hui", "très bien", "ami", "garçon"]);
    expect(pool.find(w => w.text === "chat").hint).toBe("katten");
    expect(pool.find(w => w.text === "ami").hint).toBe("venn");
    const w = galgespillPool([{ id: 9, fr: "le chat", no: "katten", points: 4, nextReview: 77 }], FR)[0];
    expect([w.id, w.points, w.nextReview, w.fr]).toEqual([9, 4, 77, "le chat"]);
  });

  it("builds the German pool: nouns with a capital, no ß, no article", () => {
    const pool = galgespillPool(DE_BANK, DE);
    expect(pool.map(w => w.shown)).toEqual(["Mann", "Frau", "Haus", "gehen", "schön", "Strasse", "Fuss", "Mädchen", "über", "Grüezi"]);
    expect(pool.every(w => !w.shown.includes("ß"))).toBe(true);
  });

  it("drops duplicates, empty and meaningless entries", () => {
    const pool = galgespillPool([
      { id: 1, fr: "le chat", no: "katten" }, { id: 2, fr: "Chat", no: "katt" }, { id: 3, fr: "", no: "x" },
      { id: 4, fr: "le chien", no: "" }, { id: 5, fr: "la maison", no: "huset" }, null,
    ], FR);
    expect(pool.map(w => w.text)).toEqual(["chat", "maison"]);
  });

  it("needs 5 usable words", () => {
    expect(GALGESPILL_MIN_WORDS).toBe(5);
    expect(canPlayGalgespill(FR_BANK.slice(0, 4), FR)).toBe(false);
    expect(canPlayGalgespill(FR_BANK.slice(0, 5), FR)).toBe(true);
    expect(canPlayGalgespill([], FR)).toBe(false);
    expect(canPlayGalgespill(null, FR)).toBe(false);
  });
});

describe("Galgespill: order of a row", () => {
  const big = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, fr: `mot${"abcdefghij"[i % 10]}${"klmnopqrst"[Math.floor(i / 10)]}x`, no: "ord", points: i < 3 ? 0 : 30 }));

  it("has every word once, so none comes twice in a row", () => {
    const pool = galgespillPool(big, FR);
    const order = wordOrder(pool, seeded(3));
    expect(order).toHaveLength(pool.length);
    expect(new Set(order.map(w => w.key)).size).toBe(pool.length);
  });

  it("puts weak words among the first ones", () => {
    const pool = galgespillPool(big, FR);
    for (let seed = 1; seed < 6; seed++) {
      const order = wordOrder(pool, seeded(seed));
      const weakAt = pool.filter(w => w.points === 0).map(w => order.findIndex(o => o.key === w.key));
      weakAt.forEach(i => expect(i).toBeLessThan(20));
    }
  });

  it("works with the smallest bank", () => {
    const pool = galgespillPool(FR_BANK.slice(0, 5), FR);
    expect(wordOrder(pool)).toHaveLength(pool.length);
  });
});

describe("Galgespill: guessing letters", () => {
  it("shows a right letter everywhere it occurs", () => {
    let g = newGame(entryOf("banane"), FR);
    expect(visibleSlots(g).every(s => !s.shown)).toBe(true);
    g = guess(g, "a");
    expect(visibleSlots(g).map(s => (s.shown ? s.ch : "_")).join("")).toBe("_a_a__");
    expect(g.wrong).toBe(0);
    expect(keyState(g, "a")).toBe("hit");
    expect(keyState(g, "z")).toBe("idle");
  });

  it("French: «e» opens e, é, è, ê and ë, and the true spelling shows", () => {
    let g = newGame(entryOf("élève"), FR);
    g = guess(g, "e");
    expect(visibleSlots(g).map(s => (s.shown ? s.ch : "_")).join("")).toBe("é_è_e");
    expect(g.wrong).toBe(0);
    g = guess(g, "l");
    g = guess(g, "v");
    expect(statusOf(g)).toBe("won");
    expect(visibleSlots(g).map(s => s.ch).join("")).toBe("élève");
  });

  it("French: ç is found with c, ô with o, ï with i", () => {
    expect(visibleSlots(guess(newGame(entryOf("garçon"), FR), "c")).map(s => (s.shown ? s.ch : "_")).join("")).toBe("___ç__");
    expect(visibleSlots(guess(newGame(entryOf("hôtel"), FR), "o")).map(s => (s.shown ? s.ch : "_")).join("")).toBe("_ô___");
    expect(visibleSlots(guess(newGame(entryOf("naïf"), FR), "i")).map(s => (s.shown ? s.ch : "_")).join("")).toBe("__ï_");
  });

  it("German: ä ö ü are their own keys, a does not open ä", () => {
    let g = newGame(entryOf("Mädchen", DE), DE);
    g = guess(g, "a");
    expect(visibleSlots(g).map(s => (s.shown ? s.ch : "_")).join("")).toBe("_______");
    expect(g.wrong).toBe(1);
    expect(keyState(g, "a")).toBe("miss");
    g = guess(g, "ä");
    expect(visibleSlots(g).map(s => (s.shown ? s.ch : "_")).join("")).toBe("_ä_____");
    expect(g.wrong).toBe(1);
    expect(keyState(g, "ä")).toBe("hit");
  });

  it("German: a capital in the true spelling is found with the small key", () => {
    const g = guess(newGame(entryOf("der Mann", DE), DE), "m");
    expect(visibleSlots(g).map(s => (s.shown ? s.ch : "_")).join("")).toBe("M___");
  });

  it("spaces, hyphens and apostrophes show from the start and need no key", () => {
    const g = newGame(entryOf("aujourd'hui"), FR);
    expect(visibleSlots(g).filter(s => s.sep).map(s => s.ch)).toEqual(["'"]);
    expect(visibleSlots(g).find(s => s.sep).shown).toBe(true);
    const h = newGame(entryOf("grand-père"), FR);
    expect(visibleSlots(h).filter(s => s.sep).map(s => s.ch)).toEqual(["-"]);
    const won = play(newGame(entryOf("à droite"), FR), [..."adroite"]);
    expect(statusOf(won)).toBe("won");
  });

  it("a wrong letter costs a life, the same letter twice costs nothing more", () => {
    let g = newGame(entryOf("chat"), FR);
    g = guess(g, "z");
    expect(g.wrong).toBe(1);
    expect(livesLeft(g)).toBe(LIVES - 1);
    const again = guess(g, "z");
    expect(again).toBe(g);
    expect(isGuessed(g, "z")).toBe(true);
    expect(inWord(g, "z")).toBe(false);
    expect(keyState(g, "z")).toBe("miss");
  });

  it("is won when every letter is found, lost on the 7th wrong letter", () => {
    expect(LIVES).toBe(7);
    let g = newGame(entryOf("chat"), FR);
    expect(statusOf(play(g, [..."chat"]))).toBe("won");
    g = play(g, [..."bdefgijklm"]);
    expect(g.wrong).toBe(7);
    expect(statusOf(g)).toBe("lost");
    expect(livesLeft(g)).toBe(0);
    // no more keys count after the end
    expect(guess(g, "c")).toBe(g);
    expect(statusOf(play(newGame(entryOf("chat"), FR), [..."bdefgi"]))).toBe("playing");
  });

  it("shows the whole word at the end and marks the letters that were never found", () => {
    const lost = play(newGame(entryOf("garçon"), FR), [..."gzxqwvk", "b", "d"]);
    expect(statusOf(lost)).toBe("lost");
    const slots = visibleSlots(lost);
    expect(slots.every(s => s.shown)).toBe(true);
    expect(slots.map(s => s.ch).join("")).toBe("garçon");
    expect(slots.filter(s => s.missed).map(s => s.ch).join("")).toBe("arçon");
    const won = play(newGame(entryOf("chat"), FR), [..."chat"]);
    expect(visibleSlots(won).some(s => s.missed)).toBe(false);
  });

  it("offers «Hør ordet» after 3 wrong letters while playing, never before and never after the end", () => {
    expect(HELP_AFTER).toBe(3);
    let g = newGame(entryOf("chat"), FR);
    expect(canHear(g)).toBe(false);
    g = play(g, [..."zx"]);
    expect(canHear(g)).toBe(false);
    g = guess(g, "q");
    expect(canHear(g)).toBe(true);
    expect(g.wrong).toBe(3);
    expect(canHear(play(g, [..."bdef"]))).toBe(false); // lost: the word is shown anyway
    expect(canHear(play(g, [..."chat"]))).toBe(false); // won
  });

  it("the cyclist loses one step of energy per wrong letter", () => {
    let g = newGame(entryOf("chat"), FR);
    expect(cyclistStage(g)).toBe(0);
    g = play(g, [..."zxq"]);
    expect(cyclistStage(g)).toBe(3);
    expect(cyclistStage(play(g, [..."bdefgi"]))).toBe(LIVES);
  });

  it("a row is scored by the words solved before the first lost one", () => {
    expect(galgespillScore(0)).toBe(0);
    expect(galgespillScore(6)).toBe(6);
  });
});
