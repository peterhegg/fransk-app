import { describe, it, expect } from "vitest";

// Own module registry: set the language before any import.
localStorage.setItem("sprakappen-lang", "de-CH");
const { matchRecall } = await import("./TomHodetScreen.jsx");

const BANK = [["die Strasse", "gata"], ["die Tür", "døra"], ["der Zug", "toget"], ["schon", "allerede"], ["schön", "pen"]]
  .map(([fr, no], i) => ({ id: i + 1, fr, no }));

describe("Tøm hodet in German (de-CH)", () => {
  it("counts ß as ss, and article and umlaut dots are optional", () => {
    for (const s of ["Straße", "strasse", "die Strasse", "tur", "Tür", "zug"]) expect(matchRecall(s, BANK).kind).toBe("hit");
  });

  it("keeps schon and schön apart when both are typed exactly", () => {
    expect(matchRecall("schön", BANK).word.no).toBe("pen");
    expect(matchRecall("schon", BANK).word.no).toBe("allerede");
  });
});
