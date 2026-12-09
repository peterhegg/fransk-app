import { describe, it, expect } from "vitest";
import { recommend, MAX_RECOMMENDATIONS } from "./recommend.js";

const ids = (r) => r.map(x => x.id);

describe("recommend", () => {
  it("puts unfinished Dagens økt first, then due words, weak sounds, interview", () => {
    const r = recommend({ oktAvailable: true, dueCount: 5, weakSounds: [{ id: "u", label: "u" }], questionsNotReady: 3 });
    expect(ids(r)).toEqual(["okt", "okt-due", "si-ordet", "intervju"]);
    expect(r[1].reason).toContain("5");
    expect(r[2].reason).toContain("u");
  });

  it("skips Dagens økt when finished or unavailable", () => {
    expect(ids(recommend({ oktAvailable: true, oktFinished: true }))).not.toContain("okt");
    expect(ids(recommend({ oktAvailable: false }))).not.toContain("okt");
  });

  it("labels a running session as resume", () => {
    expect(recommend({ oktAvailable: true, oktRunning: true })[0].label).toMatch(/Fortsett/);
  });

  it("falls back to playful exercises when there is no signal", () => {
    expect(ids(recommend({}))).toEqual(["lyttedetektiv", "memory-match"]);
  });

  it("never returns more than the max", () => {
    const r = recommend({ oktAvailable: true, dueCount: 1, weakSounds: [{ id: "r" }], questionsNotReady: 1, newWordCount: 4, hasGrammar: true });
    expect(r).toHaveLength(MAX_RECOMMENDATIONS);
  });
});

describe("recommend labels", () => {
  it("names the new-words card like the Ordforråd level card", async () => {
    const { VOCAB_EXERCISES } = await import("../exercises.jsx");
    const r = recommend({ newWordCount: 3 }).find(x => x.id === "glose-tier-0");
    expect(r.label).toBe(VOCAB_EXERCISES.find(e => e.id === "glose-tier-0").label);
  });
});
