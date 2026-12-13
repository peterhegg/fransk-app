import { describe, it, expect } from "vitest";
import { checkSentenceAnswer, checkAgainstKeys } from "./sentence-check.js";

const check = (input, key) => checkSentenceAnswer(input, key);

describe("checkSentenceAnswer word order", () => {
  it("marks all the right words in the wrong order as wrong", () => {
    expect(check("est chien le ici", "Le chien est ici.")).toEqual({ result: "wrong", explanation: "Feil rekkefølge på ordene" });
    expect(check("ich ein habe Auto", "Ich habe ein Auto.").result).toBe("wrong");
  });

  it("marks swapped words as wrong even with a typo", () => {
    expect(check("le est chiem ici", "Le chien est ici.").result).toBe("wrong");
  });

  it("keeps the exact answer correct", () => {
    expect(check("le chien est ici", "Le chien est ici.").result).toBe("correct");
  });

  it("keeps a typo in the right order as close, without an order message", () => {
    expect(check("le chiem est ici", "Le chien est ici.")).toEqual({ result: "close", explanation: "" });
  });

  it("does not report word order for an extra or missing word", () => {
    expect(check("le chien est ici le", "Le chien est ici.").explanation).not.toContain("rekkefølge");
    expect(check("le chien ici", "Le chien est ici.").explanation).toBe("Mangler: «est»");
  });
});

describe("checkSentenceAnswer explanation", () => {
  it("shows missing and extra words as written, with accents and apostrophes", () => {
    expect(check("bonjour", "J'ai à l'école.").explanation).toBe("Mangler: «J'ai à l'école» · Ekstra ord: «bonjour»");
    expect(check("Über Bär", "Ich bin hier.").explanation).toContain("Ekstra ord: «Über Bär»");
  });
});

describe("checkAgainstKeys", () => {
  const keys = ["Heute gehe ich nach Hause.", "Ich gehe heute nach Hause."];

  it("accepts an alternative word order", () => {
    expect(checkAgainstKeys("ich gehe heute nach Hause", keys)).toEqual({ result: "correct", explanation: "", key: keys[1] });
  });

  it("shows the main key when nothing matches", () => {
    expect(checkAgainstKeys("Haus ich", keys)).toMatchObject({ result: "wrong", key: keys[0] });
  });

  it("shows the alternative that a typo is close to", () => {
    expect(checkAgainstKeys("ich gehe heute nach Hauze", keys)).toMatchObject({ result: "close", key: keys[1] });
  });
});
