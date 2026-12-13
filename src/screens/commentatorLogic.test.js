import { describe, it, expect } from "vitest";
import fr from "../languages/fr.js";
import {
  MIN_WORDS, ROUND_SIZE, bankKeys, eligibleTemplates, pickRound, tokenize, buildTiles, matchOrder, checkTypedWord,
} from "./commentatorLogic.js";

const pattern = fr.articlePattern;
const templates = fr.commentatorTemplates;
const entry = (word, extra = {}) => ({ id: word, fr: word, no: "x", forms: [], ...extra });
const allWords = templates.map(t => entry(t.key));
const byId = id => templates.find(t => t.id === id);
const sorted = sentence => tokenize(sentence).map(w => w.toLowerCase()).sort();

describe("French commentator templates", () => {
  it("has at least 14 lines with unique ids and all facts", () => {
    expect(templates.length).toBeGreaterThanOrEqual(14);
    expect(new Set(templates.map(t => t.id)).size).toBe(templates.length);
    for (const t of templates) {
      expect(t.who && t.what && t.where, t.id).toBeTruthy();
      expect(["verb", "noun"], t.id).toContain(t.pos);
    }
  });
  it("has exactly one gap word, and no wrong tile that is part of the line", () => {
    for (const t of templates) {
      const words = sorted(t.answer);
      expect(words.filter(w => w === t.gap.toLowerCase()), t.id).toHaveLength(1);
      for (const w of [...t.wrong, t.wrongWord]) expect(words, `${t.id}: ${w}`).not.toContain(w.toLowerCase());
    }
  });
  it("uses the same words in every accepted order", () => {
    for (const t of templates) for (const alt of t.alt) expect(sorted(alt), t.id).toEqual(sorted(t.answer));
  });
});

describe("matching words from the bank", () => {
  it("ignores articles, slash pairs and typographic apostrophes, and reads noun forms", () => {
    expect(bankKeys(entry("Le maillot"), pattern)).toEqual(["maillot"]);
    expect(bankKeys(entry("l’échappée"), pattern)).toEqual(["échappée"]);
    expect(bankKeys(entry("ami / amie"), pattern)).toEqual(["ami", "amie"]);
    expect(bankKeys(entry("les coureurs", { forms: [["le coureur", "n"], ["attaque", "pr"]] }), pattern)).toEqual(["coureurs", "coureur"]);
  });
  it("counts each key word once and keeps verb and noun apart", () => {
    const eligible = eligibleTemplates(templates, [entry("attaquer"), entry("attaquer"), entry("la chute")], pattern);
    expect(eligible.map(e => e.key).sort()).toEqual(["attaquer", "chute"]);
    expect(eligibleTemplates(templates, [entry("attaque")], pattern)).toEqual([]);
  });
  it("puts Tour de France words first and caps the round", () => {
    const words = templates.map((t, i) => entry(t.key, { goal: i < 3 ? "tdf" : "core" }));
    const round = pickRound(eligibleTemplates(templates, words, pattern));
    expect(round).toHaveLength(ROUND_SIZE);
    expect(round.slice(0, 3).map(t => t.key).sort()).toEqual(templates.slice(0, 3).map(t => t.key).sort());
    expect(new Set(round.map(t => t.key)).size).toBe(ROUND_SIZE);
    expect(MIN_WORDS).toBe(6);
  });
});

describe("tiles and checking", () => {
  const attack = byId("f01");
  const eligible = eligibleTemplates(templates, allWords, pattern);

  it("adds a wrong number, a wrong verb and one from another bank line on level 1", () => {
    const tiles = buildTiles(attack, 1, eligible);
    const words = tiles.map(t => t.word);
    expect(words).toEqual(expect.arrayContaining(["le", "Danois", "attaque", "quinze", "attend"]));
    expect(tiles).toHaveLength(tokenize(attack.answer).length + 3);
    expect(tiles.some(t => t.gap)).toBe(false);
  });
  it("offers no wrong verb on level 2 and marks the gap tile", () => {
    const tiles = buildTiles(attack, 2, eligible);
    expect(tiles.map(t => t.word)).not.toContain("attend");
    expect(tiles).toHaveLength(tokenize(attack.answer).length + 1);
    expect(tiles.filter(t => t.gap).map(t => t.word)).toEqual(["attaque"]);
  });
  it("accepts only the listed orders, word for word", () => {
    expect(matchOrder(tokenize(attack.answer), attack)).toBe(attack.answer);
    expect(matchOrder(tokenize(attack.alt[0].toLowerCase()), attack)).toBe(attack.alt[0]);
    expect(matchOrder(tokenize(attack.answer.replace("cinq", "quinze")), attack)).toBeNull();
    expect(matchOrder(tokenize(attack.answer).reverse(), attack)).toBeNull();
  });
  it("checks the typed word with room for small slips", () => {
    const check = (input, gap, strictAccents) => checkTypedWord(input, gap, { articlePattern: pattern, strictAccents });
    expect(check("Attaque", "attaque")).toBe("correct");
    expect(check("ataque", "attaque")).toBe("close");
    expect(check("attend", "attaque")).toBe("wrong");
    expect(check("il attaque", "attaque")).toBe("wrong");
    expect(check("échappée", "l'échappée")).toBe("correct");
    expect(check("l’echappee", "l'échappée")).toBe("correct");
    expect(check("echappee", "l'échappée", true)).toBe("close");
    expect(check("", "attaque")).toBe("wrong");
  });
});
