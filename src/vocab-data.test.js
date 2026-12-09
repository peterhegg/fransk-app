import { describe, it, expect, beforeEach } from "vitest";
import { STATIC_VOCAB } from "./static_vocab.js";
import { DE_STATIC_VOCAB } from "./de_static_vocab.js";
import { VOCAB_LIST, WORDS_KEY, VOCAB_GOALS } from "./constants.js";
import { loadWords, getTodaysGloseWords, needsNewVocab } from "./utils.jsx";

// Every string in a vocab entry (fr, no, phonetic, forms) must stay inside
// Latin + IPA extensions + general punctuation. Guards against stray Cyrillic
// homoglyphs (e.g. "т" for "t") that look right but break matching and TTS.
const ALLOWED = /^[\u0020-ʯ‐-‧‰-⁞€]*$/;

function collectStrings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach(v => collectStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach(v => collectStrings(v, out));
  return out;
}

function badEntries(entries) {
  return entries
    .filter(e => collectStrings(e).some(s => !ALLOWED.test(s)))
    .map(e => e.fr);
}

const phoneticOf = e => e.phonetic ?? e.p;
const ALL_FR = [
  ...VOCAB_LIST.map(e => ({ list: "vocab_list", fr: e.fr, p: phoneticOf(e) })),
  ...Object.entries(STATIC_VOCAB).flatMap(([list, entries]) =>
    entries.map(e => ({ list, fr: e.fr, p: phoneticOf(e) }))),
];

describe("vocabulary character set", () => {
  it("French static lists contain only Latin characters", () => {
    for (const [list, entries] of Object.entries(STATIC_VOCAB)) {
      expect(badEntries(entries), `list ${list}`).toEqual([]);
    }
  });
  it("French VOCAB_LIST contains only Latin characters", () => {
    expect(badEntries(VOCAB_LIST)).toEqual([]);
  });
  it("German static lists contain only Latin characters", () => {
    for (const [list, entries] of Object.entries(DE_STATIC_VOCAB)) {
      expect(badEntries(entries), `list ${list}`).toEqual([]);
    }
  });
  it("the guard rejects a Cyrillic homoglyph", () => {
    expect(ALLOWED.test("desтinasjå")).toBe(false);
    expect(ALLOWED.test("destinasjå")).toBe(true);
  });
});

// Style rules live in docs/fonetikk-stil.md.
describe("French phonetic respellings", () => {
  it("every fr has one phonetic across all lists", () => {
    const byFr = new Map();
    for (const e of ALL_FR) {
      if (!byFr.has(e.fr)) byFr.set(e.fr, new Map());
      byFr.get(e.fr).set(e.p, e.list);
    }
    const conflicts = [...byFr].filter(([, ps]) => ps.size > 1).map(([fr, ps]) => `${fr}: ${[...ps.keys()].join(" | ")}`);
    expect(conflicts).toEqual([]);
  });
  it("uses only the respelling alphabet (lowercase, no capitals or exotic letters)", () => {
    const bad = ALL_FR.filter(e => !/^[a-zæøåə' /-]*$/.test(e.p) || /[cqhx]/.test(e.p)).map(e => `${e.fr}: ${e.p}`);
    expect(bad).toEqual([]);
  });
  it("writes nasal vowels without n (bon → bå, pain → pæ)", () => {
    const get = fr => ALL_FR.find(e => e.fr === fr)?.p;
    expect(get("bonjour")).toBe("båsjur");
    expect(get("non")).toBe("nå");
    expect(get("pardon")).toBe("pardå");
    expect(get("pain")).toBe("pæ");
    expect(get("maintenant")).toBe("mætnå");
    // oral vowel + real n stays
    expect(get("semaine")).toBe("səmæn");
    expect(get("bon")).toBe("bå");
  });
  it("drops the silent final e after a consonant (schwa kept only in monosyllables)", () => {
    const bad = ALL_FR.filter(e => e.p.split(/[ /]+/).some(t => /ə$/.test(t) && /[aeiouyåæøəɛ]/.test(t.slice(0, -1)))).map(e => `${e.fr}: ${e.p}`);
    expect(bad).toEqual([]);
  });
  it("does not bake the article into the respelling", () => {
    const bad = ALL_FR.filter(e => /^[aeiouéèêàâîôûhœ]/i.test(e.fr) && /^l/.test(e.p) && !/^l/i.test(e.fr)).map(e => `${e.fr}: ${e.p}`);
    expect(bad).toEqual([]);
  });
});

// Policy: one entry per French word (normalised like utils.jsx normFr). A word
// may appear twice only when the two entries mean different things; the word
// bank is keyed by fr, so a second entry is a separate meaning to teach by hand.
const HOMOGRAPHS = {
  "café": ["everyday", "food"],
  "entrée": ["everyday", "travel"],
  "compteur": ["everyday", "tdf"],
  "côte": ["tdf", "geo"],
  "public": ["tdf", "core2"],
  "orange": ["senses", "food"],
  "éclair": ["food", "geo"],
  "madeleine": ["tdf", "food"],
  "bordeaux": ["senses", "geo"],
  "champagne": ["food", "geo"],
};
const normFr = fr => fr.replace(/^(le |la |les |l')/i, "").trim().toLowerCase();

describe("French vocabulary duplicates", () => {
  const entries = [
    ...VOCAB_LIST.map(e => ({ list: "vocab_list", ...e })),
    ...Object.entries(STATIC_VOCAB).flatMap(([list, es]) => es.map(e => ({ list, ...e }))),
  ];
  const groups = new Map();
  for (const e of entries) {
    const k = normFr(e.fr);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  it("has no duplicate fr outside the documented homographs", () => {
    const dups = [...groups].filter(([k, es]) => es.length > 1 && !HOMOGRAPHS[k]).map(([k, es]) => `${k}: ${es.map(e => e.list).join(", ")}`);
    expect(dups).toEqual([]);
  });
  it("documented homographs have different meanings and sit in the documented lists", () => {
    for (const [k, lists] of Object.entries(HOMOGRAPHS)) {
      const es = groups.get(k);
      expect(es.map(e => e.list).sort(), k).toEqual([...lists].sort());
      expect(new Set(es.map(e => e.no)).size, k).toBe(es.length);
    }
  });
  it("keeps conjugation forms for words that used to be duplicated in VOCAB_LIST", () => {
    for (const fr of ["être", "avoir", "aller", "faire", "habiter"]) {
      expect(groups.get(fr)[0].forms.length, fr).toBeGreaterThan(0);
    }
  });
});

describe("saved words survive the de-duplication", () => {
  beforeEach(() => localStorage.clear());
  it("keeps progress and re-derives forms for a saved word whose list copy was removed", () => {
    const saved = [
      { id: 1, fr: "être", no: "å være", phonetic: "ætr", level: 3, points: 42, goal: "core", forms: [], nextReview: 1, added: 1 },
      { id: 2, fr: "beau / belle", no: "vakker", phonetic: "bo / bæl", level: 1, points: 7, goal: "core", forms: [], nextReview: 1, added: 1 },
      { id: 3, fr: "lundi", no: "mandag", phonetic: "lædi", level: 2, points: 20, goal: "everyday", forms: [], nextReview: 1, added: 1 },
    ];
    localStorage.setItem(WORDS_KEY, JSON.stringify(saved));
    const loaded = loadWords();
    for (const w of saved) {
      const got = loaded.find(x => x.fr === w.fr);
      expect(got, w.fr).toBeTruthy();
      expect(got.points).toBe(w.points);
      expect(got.goal).toBe(w.goal);
    }
    expect(loaded.find(w => w.fr === "être").forms.length).toBeGreaterThan(0);
  });
  it("Dagens gloser skips words already learned under their old slash form", () => {
    const bank = [{ id: 2, fr: "beau / belle", no: "vakker", phonetic: "", level: 1, points: 7, goal: "core", forms: [], nextReview: 1, added: 1 }];
    const ex = getTodaysGloseWords(bank, [], "core");
    expect(ex.words).toHaveLength(5);
    expect(ex.words.map(w => w.fr)).not.toContain("beau");
  });
  it("every static goal still has enough unlearned words for Dagens gloser", () => {
    for (const g of VOCAB_GOALS) {
      if (!STATIC_VOCAB[g.id]) continue;
      expect(needsNewVocab([], [], g.id), g.id).toBe(false);
    }
  });
});

describe("vocabulary gloss hygiene", () => {
  const entries = [...VOCAB_LIST, ...Object.values(STATIC_VOCAB).flat()];
  it("every form is [french, tag, gloss] with non-empty strings", () => {
    const bad = entries.flatMap(e => (e.forms || []).filter(f => f.length !== 3 || f.some(x => typeof x !== "string" || !x.trim())).map(f => `${e.fr}: ${JSON.stringify(f)}`));
    expect(bad).toEqual([]);
  });
  it("glosses contain no tripled letters (e.g. fjelleetappen)", () => {
    const glosses = entries.flatMap(e => [e.no, ...(e.forms || []).map(f => f[2])].map(g => [e.fr, g]));
    const bad = glosses.filter(([, g]) => /(\p{L})\1\1/u.test(g)).map(([fr, g]) => `${fr}: ${g}`);
    expect(bad).toEqual([]);
  });
  it("known gloss typos stay fixed", () => {
    const text = JSON.stringify(entries);
    for (const typo of ["laksenen", "nakkeen", "nieçen", "eclairén", "poskortet", "fjelleetappen", "loppemarknedet", "girkassetten", "spurterenr", "ulykkeige", "gaasselever", "crevaisonsons", "débranchers", "mécanoss"]) {
      expect(text.includes(typo), typo).toBe(false);
    }
  });
});
