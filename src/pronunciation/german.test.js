import { describe, it, expect, afterEach, vi } from "vitest";
import { LANGUAGES, ACTIVE_LANG_KEY } from "../languages/index.js";
import { SOUNDS, soundsFor, soundsOfWord, soundOfPhoneme, collectSoundSamples } from "./sounds.js";
import { buildFeedback, typicalHint } from "./feedback.js";
import { summarize } from "./scoring.js";
import { applyAttempt, weakSounds } from "./log.js";
import { assessPronunciation, fetchCoaching, shouldFallBack } from "./client.js";

const DE = "de-CH";
const FR = "fr-FR";

function useGerman() {
  const store = new Map([[ACTIVE_LANG_KEY, DE]]);
  vi.stubGlobal("localStorage", { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) });
}
afterEach(() => vi.unstubAllGlobals());

const emptyLog = () => ({ v: 1, attempts: [], words: {}, sounds: {} });

describe("sound sets per language", () => {
  it("has a set for every app language, with unique ids and complete entries", () => {
    const fr = Object.keys(soundsFor(FR));
    const de = Object.keys(soundsFor(DE));
    for (const L of Object.values(LANGUAGES)) expect(soundsFor(L.locale)).toBeTruthy();
    expect(fr.filter(id => de.includes(id))).toEqual([]);
    expect(Object.keys(SOUNDS)).toHaveLength(fr.length + de.length);
    for (const s of Object.values(soundsFor(DE))) {
      expect(s.label && s.tip && s.short && s.drill.length >= 6).toBeTruthy();
      expect(s.short.split(/\s+/).length).toBeLessThanOrEqual(12);
      expect(JSON.stringify(s)).not.toContain("ß");
    }
  });
  it("drills each category with words that contain it, nouns with an article", () => {
    for (const [id, s] of Object.entries(soundsFor(DE))) {
      for (const [de, no] of s.drill) {
        expect(no).toBeTruthy();
        const tokens = de.split(/\s+/).filter(t => !["der", "die", "das", "/"].includes(t));
        expect(tokens.some(t => soundsOfWord(t, DE).includes(id)), `${id}: ${de}`).toBe(true);
        for (const t of tokens) if (/^[A-ZÄÖÜ]/.test(t)) expect(de, t).toMatch(/\b(der|die|das) /);
      }
    }
  });
});

describe("German spelling rules", () => {
  const has = (w, ...ids) => expect(soundsOfWord(w, DE), w).toEqual(expect.arrayContaining(ids));
  const lacks = (w, id) => expect(soundsOfWord(w, DE), w).not.toContain(id);
  it("separates ich, ach and the other ch spellings", () => {
    for (const w of ["ich", "Milch", "euch", "Bräuche"]) { has(w, "de_ich"); lacks(w, "de_ach"); }
    for (const w of ["acht", "Buch", "auch"]) { has(w, "de_ach"); lacks(w, "de_ich"); }
    for (const w of ["sechs", "Schule"]) { lacks(w, "de_ich"); lacks(w, "de_ach"); }
  });
  it("finds the other categories", () => {
    has("über", "de_ue", "de_r"); has("schön", "de_oe", "de_sch"); has("Zug", "de_z", "de_u", "de_final");
    has("Stadt", "de_sch"); has("verstehen", "de_sch"); has("heute", "de_eu"); has("vier", "de_v", "de_ei", "de_r");
    has("Strasse", "de_sch", "de_r"); lacks("beste", "de_sch"); lacks("lang", "de_final");
    lacks("auch", "de_u"); lacks("neu", "de_u"); lacks("quer", "de_u");
  });
});

describe("no language borrows the other's tips", () => {
  const words = ["ich", "Buch", "über", "schön", "Zeit", "Tag", "vier", "rue", "bonjour", "beaucoup", "je", "moi"];
  it("keeps categories inside their language", () => {
    for (const w of words) {
      for (const id of soundsOfWord(w, DE)) expect(soundsFor(DE)[id], `${w}: ${id}`).toBeTruthy();
      for (const id of soundsOfWord(w, FR)) expect(soundsFor(FR)[id], `${w}: ${id}`).toBeTruthy();
    }
    expect(soundOfPhoneme("y", DE)).toBe("de_ue");
    expect(soundOfPhoneme("y", FR)).toBe("u");
    expect(soundOfPhoneme("ç", FR)).toBeNull();
  });
  it("builds German advice for German words", () => {
    const result = { scores: { pron: 66 }, words: [{ word: "ich", accuracy: 60, error: "None", phonemes: [{ ph: "ç", accuracy: 30 }] }] };
    const f = buildFeedback({ result, summary: summarize(result), level: "A1/A2", locale: DE });
    expect(f.main).toBe(`«ich»: ${SOUNDS.de_ich.short}`);
    expect(typicalHint({ word: "Zeit" }, undefined, DE)).toContain("ei");
  });
  it("has no liaison in German", () => {
    const words = [{ word: "das", accuracy: 90 }, { word: "Ei", accuracy: 40 }];
    expect(collectSoundSamples(words, DE).map(s => s.sound)).not.toContain("liaison");
  });
  it("ignores stored French categories in a German log without removing them", () => {
    useGerman();
    const old = { ...emptyLog(), sounds: { r: { n: 5, recent: [40, 40, 40], t: 1 }, silent: { n: 5, recent: [30, 30, 30], t: 1 } } };
    expect(weakSounds(old, 5, DE)).toEqual([]);
    const next = applyAttempt(old, { referenceText: "rot", kind: "word", result: { scores: { pron: 50 }, words: [{ word: "rot", accuracy: 50 }] } }, 2);
    expect(next.sounds.r).toEqual(old.sounds.r);
    expect(next.sounds.silent).toEqual(old.sounds.silent);
  });
  it("uses the active language by default", () => {
    useGerman();
    expect(soundsOfWord("über")).toContain("de_ue");
  });
});

describe("client", () => {
  const wav = new Uint8Array(44 + 3200);
  const ok = { ok: true, scores: { pron: 80 }, words: [{ word: "ich", accuracy: 80 }] };
  const stub = (body, status = 200) => {
    const f = vi.fn(async () => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal("fetch", f);
    return f;
  };

  it("sends the active locale to both routes", async () => {
    useGerman();
    const f = stub({ ...ok, language: DE, tips: [] });
    const data = await assessPronunciation({ wav, referenceText: "ich" });
    expect(data.language).toBeUndefined(); // result shape is the same for all languages
    await fetchCoaching({ referenceText: "ich", words: data.words });
    expect(f.mock.calls.map(c => JSON.parse(c[1].body).language)).toEqual([DE, DE]);
  });
  it("sends fr-FR for French and needs no echo", async () => {
    const f = stub(ok);
    await expect(assessPronunciation({ wav, referenceText: "rue" })).resolves.toMatchObject(ok);
    expect(JSON.parse(f.mock.calls[0][1].body).language).toBe(FR);
  });
  it("throws away what a Worker without language support says about German", async () => {
    useGerman();
    for (const [body, status] of [[ok, 200], [{ code: "no_speech" }, 422]]) {
      stub(body, status);
      const err = await assessPronunciation({ wav, referenceText: "ich" }).catch(e => e);
      expect(err.code).toBe("language_unsupported");
      expect(shouldFallBack(err.code)).toBe(true);
    }
    stub({ code: "no_speech", language: DE }, 422);
    expect((await assessPronunciation({ wav, referenceText: "ich" }).catch(e => e)).code).toBe("no_speech");
  });
});
