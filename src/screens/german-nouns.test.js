import { describe, it, expect } from "vitest";
import { germanNouns, germanTileWord, isGermanNoun } from "./german-nouns.js";

const entries = [
  { fr: "Haus", forms: [["das Haus", "n"], ["die Häuser", "np"]] },
  { fr: "der Berg", forms: [] },
  { fr: "schnell", forms: [] },
];
const nouns = germanNouns(entries);

const tiles = (sentence) => sentence.split(" ").map((w, i) => germanTileWord(w, i, nouns));

describe("German noun capitals", () => {
  it("finds nouns by noun form or article", () => {
    expect([...nouns].sort()).toEqual(["berg", "haus", "häuser"]);
    expect(isGermanNoun({ fr: "haus" }, nouns)).toBe(true);
    expect(isGermanNoun({ fr: "schnell" }, nouns)).toBe(false);
  });

  it("keeps noun capitals and hides the sentence-start capital of other words", () => {
    expect(tiles("Der Hund ist im Haus")).toEqual(["der", "Hund", "ist", "im", "Haus"]);
    expect(tiles("Häuser sind teuer")).toEqual(["Häuser", "sind", "teuer"]);
  });
});
