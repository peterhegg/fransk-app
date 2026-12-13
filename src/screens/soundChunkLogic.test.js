import { describe, it, expect } from "vitest";
import fr from "../languages/fr.js";
import { splitChunks, cleanWord, soundItem, eligibleWords, pickRound, pickDistractors, buildTiles, isCorrect, ROUND_SIZE } from "./soundChunkLogic.js";

const rules = fr.soundChunks;
const split = (w) => splitChunks(w, rules).join("-");
const item = (word) => soundItem({ fr: word, no: "x" }, fr);

describe("splitChunks", () => {
  it.each([
    ["beaucoup", "b-eau-c-ou-p"],
    ["oiseau", "oi-s-eau"],
    ["champion", "ch-am-p-i-on"],
    ["fille", "f-ill-e"],
    ["paille", "p-a-ill-e"],
    ["travail", "t-r-a-v-ail"],
    ["soleil", "s-o-l-eil"],
    ["feuille", "f-eu-ill-e"],
    ["montagne", "m-on-t-a-gn-e"],
    ["équipe", "é-qu-i-p-e"],
    ["arrivée", "a-rr-i-v-ée"],
    ["étape", "é-t-a-p-e"],
    ["fenêtre", "f-e-n-ê-t-r-e"],
    ["garçon", "g-a-r-ç-on"],
    ["boulanger", "b-ou-l-an-g-er"],
    ["banane", "b-a-n-a-n-e"],
    ["pomme", "p-o-mm-e"],
    ["semaine", "s-e-m-ai-n-e"],
    ["pain", "p-ain"],
    ["bien", "b-ien"],
    ["guerre", "gu-e-rr-e"],
    ["pigeon", "p-i-ge-on"],
    ["aujourd'hui", "au-j-ou-r-d'-h-ui"],
    ["aujourd’hui", "au-j-ou-r-d'-h-ui"],
  ])("%s", (word, expected) => expect(split(word)).toBe(expected));

  it("always spells the word again, accents included", () => {
    for (const w of ["beaucoup", "échappée", "maître", "sœur", "boîte", "aujourd'hui"]) {
      expect(splitChunks(w, rules).join("")).toBe(w);
    }
  });
});

describe("words from the bank", () => {
  it("strips the article and takes the first of two forms", () => {
    expect(cleanWord("l’équipe", fr.articlePattern)).toEqual({ full: "l'équipe", base: "équipe" });
    expect(cleanWord("beau / belle", fr.articlePattern).base).toBe("beau");
    expect(cleanWord("La montagne", fr.articlePattern).base).toBe("montagne");
  });
  it("keeps single words of 4–12 letters with at least two chunks", () => {
    expect(item("le champion").base).toBe("champion");
    expect(item("rue")).toBeNull();
    expect(item("maillot jaune")).toBeNull();
    expect(item("grand-mère")).toBeNull();
    expect(item("eaux").chunks).toEqual(["eau", "x"]);
    expect(item("anticonstitutionnel")).toBeNull();
  });
  it("counts a spelling once", () => {
    const list = [{ fr: "le champion", no: "a" }, { fr: "champion", no: "b" }];
    expect(eligibleWords(list, fr)).toHaveLength(1);
  });
  it("needs eight words and takes at most ten", () => {
    const names = ["beaucoup", "oiseau", "champion", "fille", "montagne", "équipe", "voiture", "maison", "bateau", "jardin", "poisson", "chaise"];
    const all = eligibleWords(names.map(w => ({ fr: w, no: "x" })), fr);
    expect(pickRound(all.slice(0, 7))).toHaveLength(0);
    expect(pickRound(all)).toHaveLength(ROUND_SIZE);
  });
});

describe("tiles", () => {
  it("adds two sound-alikes that the word does not use", () => {
    for (let i = 0; i < 20; i++) {
      const wrong = pickDistractors(["b", "eau", "c", "ou", "p"], rules);
      expect(wrong).toHaveLength(2);
      expect(["au", "o", "ô"]).toContain(wrong[0]);
      expect(wrong).not.toContain("eau");
    }
  });
  it("fills up when nothing sounds alike", () => {
    expect(pickDistractors(["b", "d"], rules)).toHaveLength(2);
  });
  it("offers every chunk of the word", () => {
    const tiles = buildTiles(item("montagne"), rules).map(t => t.text);
    expect(tiles).toHaveLength(8);
    for (const c of item("montagne").chunks) expect(tiles).toContain(c);
  });
  it("accepts any split that spells the word, but not a lost accent", () => {
    expect(isCorrect(["b", "e", "au", "coup"], item("beaucoup"))).toBe(true);
    expect(isCorrect(["e", "qu", "i", "p", "e"], item("équipe"))).toBe(false);
  });
});
