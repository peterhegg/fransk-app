// @vitest-environment node
import { describe, it, expect, vi } from "vitest";

vi.mock("../utils.jsx", () => ({ shuffle: (a) => [...a].sort(() => Math.random() - 0.5) }));

const { nounPool, nounPair, buildNounQueue, ROUND_SIZE, NUMBERS } = await import("./nounNumberCards.js");
const { STATIC_VOCAB } = await import("../static_vocab.js");
const { DE_STATIC_VOCAB } = await import("../de_static_vocab.js");

const noun = (one, many, extra = {}) => ({ fr: one.split(/[ '’]/).pop(), no: "x", forms: [[one, "n"], [many, "np"]], ...extra });
const counts = (queue) => NUMBERS.map(n => queue.filter(c => c.number === n).length);
const all = (vocab) => Object.values(vocab).flat();

describe("nounPair", () => {
  it("keeps French pairs before h and vowels, where the article carries the difference", () => {
    for (const [one, many] of [["le col", "les cols"], ["l'homme", "les hommes"], ["l’heure", "les heures"], ["le homard", "les homards"]]) {
      expect(nounPair(noun(one, many), "fr")).not.toBeNull();
    }
  });

  it("skips pairs that sound the same or lack a matching article", () => {
    expect(nounPair(noun("les œufs", "les œufs"), "fr")).toBeNull();
    expect(nounPair(noun("col", "cols"), "fr")).toBeNull();
    expect(nounPair({ fr: "col", forms: [["le col", "n"]] }, "fr")).toBeNull();
    expect(nounPair({ fr: "parler", forms: [["je parle", "pr"]] }, "fr")).toBeNull();
    expect(nounPair(noun("die Leiter", "die Leiter"), "de-CH")).toBeNull();
  });

  it("keeps German die pairs only when the noun changes", () => {
    expect(nounPair(noun("die Etappe", "die Etappen"), "de-CH")).toEqual({ one: "die Etappe", many: "die Etappen" });
    expect(nounPair(noun("die Stadt", "die Städte"), "de-CH")).not.toBeNull();
    expect(nounPair(noun("der Helfer", "die Helfer"), "de-CH")).not.toBeNull();
  });

  it("finds a pair for nearly every built-in noun with both forms", () => {
    for (const [lang, vocab] of [["fr", STATIC_VOCAB], ["de-CH", DE_STATIC_VOCAB]]) {
      const both = all(vocab).filter(w => ["n", "np"].every(code => (w.forms || []).some(([, t]) => t === code)));
      const skipped = both.filter(w => !nounPair(w, lang)).map(w => w.fr);
      expect(skipped.length).toBeLessThanOrEqual(lang === "fr" ? 2 : 0);
    }
  });
});

describe("nounPool", () => {
  it("makes one card per form with the base meaning, never the form translation", () => {
    const pool = nounPool([{ fr: "col", no: "fjellpass", p: "kål", forms: [["le col", "n", "BAD"], ["les cols", "np", "BAD"]] }], [], { lang: "fr" });
    expect(pool.map(c => [c.form, c.number, c.no, c.base, c.phonetic])).toEqual([
      ["le col", "one", "fjellpass", "col", "kål"], ["les cols", "many", "fjellpass", "col", "kål"],
    ]);
    expect(JSON.stringify(pool)).not.toContain("BAD");
  });

  it("uses only article cards from the grammar bank", () => {
    const pool = nounPool([], [
      { fr: "la rue", no: "gaten", phonetic: "la ry", topicId: "articles" },
      { fr: "des cafés", no: "noen kaféer", topicId: "articles" },
      { fr: "la rue Verte", no: "x", topicId: "etre" },
      { fr: "je suis", no: "x", topicId: "articles" },
    ], { lang: "fr", reference: [noun("la rue", "les rues")] });
    expect(pool.map(c => [c.form, c.number, c.pair?.many])).toEqual([["la rue", "one", "les rues"], ["des cafés", "many", undefined]]);
  });

  it("takes the number of a German die card from a known word, else skips it", () => {
    const cards = ["die Frau", "die Kinder", "die Blorp", "der Mann", "die Helfer"].map(fr => ({ fr, no: "x", topicId: "artikel" }));
    const reference = [noun("die Frau", "die Frauen"), noun("das Kind", "die Kinder"), noun("der Helfer", "die Helfer")];
    const pool = nounPool([], cards, { lang: "de-CH", reference });
    expect(pool.map(c => [c.form, c.number])).toEqual([["die Frau", "one"], ["die Kinder", "many"], ["der Mann", "one"], ["die Helfer", "many"]]);
  });

  it("drops a form that is singular of one word and plural of another", () => {
    const pool = nounPool([noun("die Steuer", "die Steuern"), noun("das Steuer", "die Steuer")], [], { lang: "de-CH" });
    expect(pool.map(c => c.form)).toEqual(["die Steuern", "das Steuer"]);
  });

  it("gives nothing for a language without noun data", () => {
    expect(nounPool([noun("le col", "les cols")], [], { lang: "xx" })).toEqual([]);
  });
});

describe("buildNounQueue", () => {
  const words = ["col", "vélo", "pneu", "frein", "guidon", "sprint", "virage", "maillot", "peloton", "moteur"].map(w => noun(`le ${w}`, `les ${w}s`));

  it("makes a round of 15 with the two answers nearly even", () => {
    for (let i = 0; i < 20; i++) {
      const queue = buildNounQueue(words, [], { lang: "fr" });
      expect(queue).toHaveLength(ROUND_SIZE);
      expect(counts(queue).sort((a, b) => a - b)).toEqual([7, 8]);
    }
  });

  it("takes Tour de France nouns first", () => {
    const tdf = ["col", "pneu", "sprint"];
    for (let i = 0; i < 100; i++) {
      const queue = buildNounQueue(words, [], { lang: "fr", isTdf: w => tdf.includes(w.fr) });
      for (const w of tdf) expect(queue.filter(c => c.base === w)).toHaveLength(2);
    }
  });

  it("gives no round for an empty, tiny or one-answer bank", () => {
    expect(buildNounQueue([], [], { lang: "fr" })).toEqual([]);
    expect(buildNounQueue(words.slice(0, 2), [], { lang: "fr" })).toEqual([]);
    const onlyOne = Array.from({ length: 10 }, (_, i) => ({ fr: `la chose${i}`, no: "x", topicId: "articles" }));
    expect(buildNounQueue([], onlyOne, { lang: "fr" })).toEqual([]);
  });
});
