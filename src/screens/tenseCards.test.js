// @vitest-environment node
import { describe, it, expect, vi } from "vitest";

vi.mock("../utils.jsx", () => ({ shuffle: (a) => [...a].sort(() => Math.random() - 0.5) }));

const { tensePool, buildTenseQueue, soundKey, ROUND_SIZE, TIMES } = await import("./tenseCards.js");
const { STATIC_VOCAB } = await import("../static_vocab.js");

const attaquer = {
  fr: "attaquer", no: "å angripe", forms: [
    ["j'attaque", "pr", "x"], ["nous attaquons", "pr"], ["ils attaquent", "pr"], ["j'ai attaqué", "pc"],
    ["j'attaquais", "imp"], ["j'attaquerai", "f"], ["j'attaquerais", "c"], ["attaque", "impv"], ["attaqué", "pp"],
  ],
};
const forms = (pool) => pool.map(c => c.form);
const counts = (queue) => TIMES.map(t => queue.filter(c => c.time === t).length);

describe("tensePool", () => {
  it("reads the time from the form code and skips conditional, imperative and participle", () => {
    const pool = tensePool([attaquer], [], { lang: "fr" });
    expect(Object.fromEntries(pool.map(c => [c.form, c.time]))).toEqual({
      "j'attaque": "now", "nous attaquons": "now", "ils attaquent": "now",
      "j'ai attaqué": "past", "j'attaquais": "past", "j'attaquerai": "future",
      "je vais attaquer": "future", "nous allons attaquer": "future", "ils vont attaquer": "future",
    });
    expect(pool[0].verbNo).toBe("å angripe");
  });

  it("does not build a near future for reflexive or multi-word verbs or for nouns", () => {
    const pool = tensePool([
      { fr: "se lever", no: "å stå opp", forms: [["je me lève", "pr"], ["je me suis levé", "pc"]] },
      { fr: "avoir mal", no: "å ha vondt", forms: [["j'ai mal", "pr"]] },
      { fr: "dîner", no: "middag", forms: [["le dîner", "n"]] },
    ], [], { lang: "fr" });
    expect(forms(pool)).toEqual(["je me lève", "je me suis levé", "j'ai mal"]);
  });

  it("drops forms that sound the same in different times", () => {
    expect(soundKey("je courais", "fr")).toBe(soundKey("je courrai", "fr"));
    expect(soundKey("je finis", "fr")).not.toBe(soundKey("j'ai fini", "fr"));
    const pool = tensePool([{ fr: "courir", no: "å løpe", forms: [["je cours", "pr"], ["je courais", "imp"], ["je courrai", "f"]] }], [], { lang: "fr" });
    expect(forms(pool)).toEqual(["je cours", "je vais courir"]);
  });

  it("keeps one card when two forms of the same time sound alike", () => {
    const pool = tensePool([], [{ fr: "il parle", no: "han snakker", topicId: "er-verbs" }, { fr: "Il parle.", no: "han snakker", topicId: "er-verbs" }], { lang: "fr" });
    expect(pool).toHaveLength(1);
  });

  it("uses grammar topics with their own Norwegian text", () => {
    const pool = tensePool([], [
      { fr: "j'ai mangé", no: "jeg har spist", topicId: "passe-compose" },
      { fr: "il faisait beau", no: "det var fint vær", topicId: "imparfait" },
      { fr: "tu vas manger", no: "du skal spise", topicId: "futur-proche" },
      { fr: "je suis", no: "jeg er", topicId: "etre" },
      { fr: "elle est venue(e)", no: "hun kom", topicId: "passe-compose" },
      { fr: "je voudrais", no: "jeg vil gjerne", topicId: "conditionnel" },
    ], { lang: "fr" });
    expect(pool.map(c => [c.spoken, c.time, c.no])).toEqual([
      ["j'ai mangé", "past", "jeg har spist"], ["il faisait beau", "past", "det var fint vær"],
      ["tu vas manger", "future", "du skal spise"], ["je suis", "now", "jeg er"], ["elle est venue", "past", "hun kom"],
    ]);
  });

  it("gives nothing for a language without tense data", () => {
    expect(tensePool([attaquer], [], { lang: "de-CH" })).toEqual([]);
  });

  it("drops only the known sound-alikes among the built-in verbs", () => {
    const words = Object.values(STATIC_VOCAB).flat();
    const kept = new Set(tensePool(words, [], { lang: "fr" }).map(c => soundKey(c.spoken, "fr")));
    const dropped = words.flatMap(w => (w.forms || []).filter(([, t]) => ["pr", "pc", "imp", "f"].includes(t)).map(([f]) => f))
      .filter(f => !kept.has(soundKey(f, "fr")));
    expect([...new Set(dropped)].sort()).toEqual(["je courais", "je courrai", "je mourais", "je mourrai"]);
  });
});

describe("buildTenseQueue", () => {
  const verbs = ["parler", "donner", "porter", "rouler", "grimper", "lâcher"].map(v => {
    const stem = v.slice(0, -2);
    return { fr: v, no: v, forms: [[`je ${stem}e`, "pr"], [`j'ai ${stem}é`, "pc"], [`je ${stem}ais`, "imp"], [`je ${v}ai`, "f"]] };
  });

  it("makes a round of 15 with five of each answer", () => {
    for (let i = 0; i < 20; i++) {
      const queue = buildTenseQueue(verbs, [], { lang: "fr" });
      expect(queue).toHaveLength(ROUND_SIZE);
      expect(counts(queue)).toEqual([5, 5, 5]);
    }
  });

  it("takes Tour de France verbs first", () => {
    for (let i = 0; i < 200; i++) {
      const queue = buildTenseQueue(verbs, [], { lang: "fr", isTdf: w => ["rouler", "grimper", "lâcher"].includes(w.fr) });
      for (const v of ["rouler", "grimper", "lâcher"]) expect(queue.filter(c => c.verb === v).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("does not let one answer take over the round", () => {
    const now = Array.from({ length: 30 }, (_, i) => ({ fr: `mot ${i}`, no: "x", topicId: "etre" }));
    const queue = buildTenseQueue([], [...now,
      { fr: "j'ai vu", no: "x", topicId: "passe-compose" }, { fr: "j'ai lu", no: "x", topicId: "passe-compose" },
      { fr: "je vais voir", no: "x", topicId: "futur-proche" }, { fr: "je vais lire", no: "x", topicId: "futur-proche" },
    ], { lang: "fr" });
    expect(counts(queue)).toEqual([2, 4, 2]);
  });

  it("gives no round for an empty, tiny or one-answer bank", () => {
    expect(buildTenseQueue([], [], { lang: "fr" })).toEqual([]);
    expect(buildTenseQueue([], [{ fr: "je suis", no: "jeg er", topicId: "etre" }], { lang: "fr" })).toEqual([]);
    const onlyNow = Array.from({ length: 10 }, (_, i) => ({ fr: `mot ${i}`, no: "x", topicId: "etre" }));
    expect(buildTenseQueue([], onlyNow, { lang: "fr" })).toEqual([]);
  });
});
