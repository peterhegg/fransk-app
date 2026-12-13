import { describe, it, expect } from "vitest";
import { checkSentenceAnswer } from "./sentence-check.js";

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
