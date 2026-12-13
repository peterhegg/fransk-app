import { describe, it, expect } from "vitest";
import { searchWords } from "./search.js";

const words = [{ fr: "le café", no: "kaffen" }, { fr: "le casque", no: "hjelmen" }, { fr: "bidon" }];
const found = q => searchWords(words, q).map(w => w.fr);

describe("searchWords", () => {
  it("matches the foreign word without accents or case", () => expect(found("CAFE")).toEqual(["le café"]));
  it("matches the Norwegian word", () => expect(found("hjel")).toEqual(["le casque"]));
  it("returns every word for an empty query", () => expect(searchWords(words, "  ")).toBe(words));
  it("returns nothing when there is no match", () => expect(found("zzz")).toEqual([]));
});
