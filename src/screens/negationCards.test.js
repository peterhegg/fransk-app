import { describe, it, expect } from "vitest";
import { negate, negationPool, buildNegationQueue } from "./negationCards.js";
import { STATIC_VOCAB } from "../static_vocab.js";

const verb = (fr, forms) => ({ fr, no: `no-${fr}`, forms: forms.map(([f, t]) => [f, t, "BAD"]) });
const made = (fr, form, type, others = []) => negate(verb(fr, [[form, type], ...others]), form, type);

describe("negate", () => {
  it.each([
    ["attaquer", "j'ai attaqué", "pc", "j'ai pas attaqué", "je n'ai pas attaqué"],
    ["attaquer", "j'attaque", "pr", "j'attaque pas", "je n'attaque pas"],
    ["comprendre", "je comprends", "pr", "je comprends pas", "je ne comprends pas"],
    ["partir", "je suis parti", "pc", "je suis pas parti", "je ne suis pas parti"],
    ["chuter", "nous chutons", "pr", "nous chutons pas", "nous ne chutons pas"],
    ["avoir", "nous avons", "pr", "nous avons pas", "nous n'avons pas"],
    ["être", "ils sont", "pr", "ils sont pas", "ils ne sont pas"],
    ["écouter", "j’écoute", "pr", "j'écoute pas", "je n'écoute pas"],
    ["partir", "je suis allé(e)", "pc", "je suis pas allé", "je ne suis pas allé"],
    ["parler", "tu as parlé", "pc", "tu as pas parlé", "tu n'as pas parlé"],
  ])("%s: %s", (fr, form, type, spoken, full) => {
    expect(made(fr, form, type)).toMatchObject({ spoken, full });
  });

  it("puts pas after the auxiliary and keeps the tokens in order", () => {
    expect(made("attaquer", "j'ai attaqué", "pc").tokens).toEqual(["j'", "ai", "attaqué"]);
    expect(made("finir", "je finis", "pr").tokens).toEqual(["je", "finis"]);
  });

  it("uses n' before a silent h and ne before an aspirated h", () => {
    expect(made("habiter", "j'habite", "pr").full).toBe("je n'habite pas");
    expect(made("habiter", "nous habitons", "pr", [["j'habite", "pr"]]).full).toBe("nous n'habitons pas");
    expect(made("hacher", "je hache", "pr").full).toBe("je ne hache pas");
    expect(made("hacher", "nous hachons", "pr", [["je hache", "pr"]]).full).toBe("nous ne hachons pas");
    expect(made("hacher", "j'ai haché", "pc").full).toBe("je n'ai pas haché");
    expect(made("hériter", "nous héritons", "pr")).toBeNull();
  });

  it.each([
    ["se réveiller", "je me réveille", "pr"],
    ["se réveiller", "je me suis réveillé", "pc"],
    ["s'échapper", "ils s'échappent", "pr"],
    ["s'échapper", "je m'échappe", "pr"],
    ["faire revenir", "je fais revenir", "pr"],
    ["avoir mal", "j'ai mal", "pr"],
    ["avoir mal", "j'ai eu mal", "pc"],
    ["attaquer", "j'attaque / j'ai attaqué", "pr"],
    ["attaquer", "il/elle attaque", "pr"],
    ["aller", "je vais bien", "pr"],
    ["attaquer", "attaque", "pr"],
    ["attaquer", "je ne attaque", "pr"],
    ["attaquer", "je ai attaqué", "pc"],
    ["attaquer", "nous ai attaqué", "pc"],
    ["attaquer", "j'ai pas", "pc"],
    ["attaquer", "j'ai attaqué", "imp"],
    ["vélo", "j'ai vélo", "pr"],
  ])("skips %s: %s (%s)", (fr, form, type) => {
    expect(made(fr, form, type)).toBeNull();
  });

  it("builds only clean sentences from the whole static word list", () => {
    const pool = negationPool(Object.values(STATIC_VOCAB).flat());
    expect(pool.length).toBeGreaterThan(400);
    for (const f of pool) {
      expect(f.full).toMatch(/^(je|nous|ils) (n'[aàâeéèêëiîïoôuûh]|ne [^aàâeéèêëiîïoôuû])\p{L}* pas( \p{L}+)?$/iu);
      expect(f.spoken).not.toMatch(/(^|\s)(ne\s|n')/);
      expect(f.verb).not.toMatch(/\s|'/);
    }
  });
});

const words = ["parler", "donner", "porter", "monter"].map(v => verb(v, [
  [`je ${v.slice(0, -2)}e`, "pr"], [`j'ai ${v.slice(0, -2)}é`, "pc"], [`je ${v}ai`, "f"],
]));
const grammar = [
  { topicId: "negation", fr: "je ne suis pas", no: "jeg er ikke" },
  { topicId: "negation", fr: "il n'y a plus de café", no: "det er ikke mer kaffe" },
  { topicId: "negation", fr: "je ne vois rien", no: "jeg ser ingenting" },
  { topicId: "imparfait", fr: "je parlais", no: "jeg snakket" },
];

describe("buildNegationQueue", () => {
  it("has a balanced listening part followed by a building part", () => {
    for (let run = 0; run < 20; run++) {
      const queue = buildNegationQueue(words, grammar, { lang: "fr" });
      const listen = queue.filter(c => c.kind === "listen");
      expect(queue.slice(0, listen.length)).toEqual(listen);
      expect(listen).toHaveLength(8);
      expect(listen.filter(c => c.happened)).toHaveLength(4);
      expect(queue).toHaveLength(13);
      expect(new Set(queue.map(c => c.id)).size).toBe(13);
      expect(JSON.stringify(queue)).not.toContain("BAD");
      expect(listen.filter(c => c.no)).toHaveLength(2);
      for (const c of listen.filter(c => !c.happened)) expect(c.spoken).toMatch(/pas|plus|rien/);
    }
  });

  it("starts with Tour de France verbs", () => {
    const all = [...words, ...["finir", "perdre", "partir"].map(v => verb(v, [[`je ${v}`, "pr"], [`nous ${v}`, "pr"]]))];
    const queue = buildNegationQueue(all, [], { lang: "fr", isTdf: w => w.fr === "porter" });
    expect(queue.filter(c => c.verb === "porter").length).toBeGreaterThanOrEqual(2);
  });

  it("gives nothing for a small bank or another language", () => {
    expect(buildNegationQueue(words.slice(0, 2), grammar, { lang: "fr" })).toEqual([]);
    expect(buildNegationQueue(words, grammar, { lang: "de-CH" })).toEqual([]);
  });
});
