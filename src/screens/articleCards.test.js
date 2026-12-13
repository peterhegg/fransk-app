import { describe, it, expect } from "vitest";
import { extractArticle, hideArticleSound, hideGenderHint } from "./articleCards.js";
import { personLabel } from "./verbPerson.js";

describe("extractArticle", () => {
  it("reads French articles, including elided ones", () => {
    expect(extractArticle("la rue", "fr")).toEqual({ article: "la", noun: "rue" });
    expect(extractArticle("l'école", "fr")).toEqual({ article: "l'", noun: "école" });
    expect(extractArticle("l’argent", "fr")).toEqual({ article: "l'", noun: "argent" });
    expect(extractArticle("un homme", "fr")).toBeNull();
  });
  it("reads German articles", () => {
    expect(extractArticle("das Haus", "de-CH")).toEqual({ article: "das", noun: "Haus" });
    expect(extractArticle("die Häuser", "de-CH")).toEqual({ article: "die", noun: "Häuser" });
  });
});

describe("hints shown before answering", () => {
  it("removes the article from the pronunciation", () => {
    expect(hideArticleSound("la ry", { answer: "la", fromPhrase: true })).toBe("ry");
    expect(hideArticleSound("di frau", { answer: "die", fromPhrase: true })).toBe("frau");
    expect(hideArticleSound("lami", { answer: "l'", fromPhrase: true })).toBe("");
    expect(hideArticleSound("læ zartist", { answer: "les", fromPhrase: true })).toBe("");
    expect(hideArticleSound("lOm", { answer: "l'", fromPhrase: true })).toBe("");
    expect(hideArticleSound("ekol", { answer: "l'" })).toBe("ekol");
  });
  it("removes the gender hint from the Norwegian text", () => {
    expect(hideGenderHint("vennen (hankjønn)")).toBe("vennen");
    expect(hideGenderHint("gaten")).toBe("gaten");
  });
});

describe("personLabel", () => {
  it("takes the person from the Norwegian translation", () => {
    expect(personLabel("pr", "vi forstår")).toBe("vi");
    expect(personLabel("impv", "forstå! (imperativ)")).toBe("du (bydeform)");
    expect(personLabel("pr", "")).toBe("");
  });
});
