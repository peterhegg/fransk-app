import { describe, it, expect, vi, beforeEach } from "vitest";

// The game must find categories in both languages: German nouns are
// capitalised in the map and stored with an article in the bank.
async function loadIn(lang) {
  vi.resetModules();
  localStorage.clear();
  localStorage.setItem("sprakappen-lang", lang);
  return import("./KategorisorteringScreen.jsx");
}

describe("Kategorisortering finds categories", () => {
  beforeEach(() => localStorage.clear());

  it("German: nouns with article and capital letter", async () => {
    const { getCategory } = await loadIn("de-CH");
    expect(getCategory({ fr: "der Mann", no: "mannen" })).toBe("Familie og relasjoner");
    expect(getCategory({ fr: "Café", no: "kafé" })).toBe("Mat og drikke");
    expect(getCategory({ fr: "das Café", no: "kaféen" })).toBe("Mat og drikke");
    expect(getCategory({ fr: "essen", no: "å spise" })).toBe("Kropp og helse");
  });

  it("French: articles and l' are stripped", async () => {
    const { getCategory } = await loadIn("fr");
    const { VOCAB_CAT_MAP } = await import("../content.js");
    const [word, cat] = Object.entries(VOCAB_CAT_MAP).find(([k]) => /^[a-zé]+$/.test(k) && k.length > 3);
    expect(getCategory({ fr: `le ${word}`, no: "x" })).toBe(cat);
    expect(getCategory({ fr: word.toUpperCase(), no: "x" })).toBe(cat);
  });

  it("uses the word's own category from Ordbanken first", async () => {
    const { getCategory } = await loadIn("fr");
    expect(getCategory({ fr: "bidon", no: "drikkeflaske", cat: "Tour de France", catLocked: true })).toBe("Tour de France");
    expect(getCategory({ fr: "zzzz", no: "x" })).toBeNull();
  });
});
