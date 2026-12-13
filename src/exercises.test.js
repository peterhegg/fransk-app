import { describe, it, expect } from "vitest";
import { SKILL_ROWS, VOCAB_EXERCISES, SENTENCE_GRAMMAR_EXERCISES, GAME_EXERCISES, exerciseImage } from "./exercises.jsx";

describe("SKILL_ROWS", () => {
  const all = SKILL_ROWS.flatMap(r => r.items);
  it("lists every catalog exercise exactly once", () => {
    const ids = all.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of [...VOCAB_EXERCISES, ...SENTENCE_GRAMMAR_EXERCISES, ...GAME_EXERCISES]) expect(ids).toContain(e.id);
  });
  it("has a local image for every card", () => {
    for (const i of all) expect(exerciseImage(i.id)).toMatch(/img\/photos\/.+\.webp$/);
  });
});

describe("Ordforråd row", () => {
  const vocab = SKILL_ROWS.find(r => r.id === "vocab");
  it("starts with the three level cards, then Gloseøvelse, Flervalg and Tøm hodet", () => {
    expect(vocab.items.map(i => i.id)).toEqual(["glose-tier-0", "glose-tier-1-2", "glose-tier-3-4", "glose", "flervalg", "tom-hodet"]);
  });
  it("uses the original 'Øv: <mastery level>' names", () => {
    for (const i of vocab.items.slice(0, 3)) expect(i.label).toMatch(/^Øv: /);
  });
  it("keeps the group selector on Ordforråd and Grammatikk", () => {
    expect(vocab.groupKey).toBe("vocab");
    expect(SKILL_ROWS.find(r => r.id === "grammar").groupKey).toBe("grammar");
  });
});
