import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  MEMORY_AIDS, PREGENERATED_AIDS, isMemoryAidEnabled, getMemoryAid, hookText, saveCustomHook, wordGender,
  parseAidResponse, buildAidPrompt, generateMemoryAid, markAidShown, recordAidAnswer, aidStats, formatAidStats, LOG_KEY,
} from "./index.js";
import { logWordAnswer } from "../utils.jsx";
import { STATIC_VOCAB } from "../static_vocab.js";
import { SERVICE_UNREACHABLE_MSG } from "../api.js";
import { INTERVIEW_VOCAB } from "../interview/vocab.js";
import { CORE_AID_ROWS } from "./pregenerated-core.js";
import { TDF_AID_ROWS } from "./pregenerated-tdf.js";
import { CORE2_AID_ROWS } from "./pregenerated-core2.js";
import { INTERVIEW_AID_ROWS } from "./pregenerated-interview.js";

const enable = (on = true) => localStorage.setItem("fransk-user-profile", JSON.stringify({ memoryAid: on }));
const allVocab = Object.values(STATIC_VOCAB).flat();
const byFr = (fr) => allVocab.find(w => w.fr === fr);

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("built-in aid map", () => {
  it("has 25 words, all present in STATIC_VOCAB, unreviewed, with emoji and hook", () => {
    const keys = Object.keys(MEMORY_AIDS);
    expect(keys).toHaveLength(25);
    for (const fr of keys) {
      expect(byFr(fr), fr).toBeTruthy();
      const a = MEMORY_AIDS[fr];
      expect(a.reviewed).toBe(false);
      expect(a.emoji).toBeTruthy();
      expect(a.keyword && a.scene).toBeTruthy();
    }
  });
  it("hand-set gender agrees with the vocab forms where the article is le/la", () => {
    for (const [fr, a] of Object.entries(MEMORY_AIDS)) {
      const head = byFr(fr).forms?.find(f => f[1] === "n")?.[0] || "";
      if (head.startsWith("le ")) expect(a.gender, fr).toBe("m");
      if (head.startsWith("la ")) expect(a.gender, fr).toBe("f");
    }
  });
});

describe("pre-written aids", () => {
  const rows = [...CORE_AID_ROWS, ...TDF_AID_ROWS, ...CORE2_AID_ROWS, ...INTERVIEW_AID_ROWS];
  const known = new Set([...allVocab, ...INTERVIEW_VOCAB].map(w => w.fr));
  it("every row is well-formed, unique, a real vocab word and not a hand-made aid", () => {
    const seen = new Set();
    for (const r of rows) {
      expect(r, String(r[0])).toHaveLength(4);
      const [fr, emoji, keyword, scene] = r;
      expect(known.has(fr), fr).toBe(true);
      expect(seen.has(fr), `duplicate ${fr}`).toBe(false);
      expect(MEMORY_AIDS[fr], fr).toBeUndefined();
      expect(typeof emoji).toBe("string");
      expect(keyword && scene, fr).toBeTruthy();
      seen.add(fr);
    }
    expect(Object.keys(PREGENERATED_AIDS)).toHaveLength(rows.length);
  });
  it("covers every single-word entry in core, tdf (except names), core2 and the interview list", () => {
    const words = [...STATIC_VOCAB.core, ...STATIC_VOCAB.tdf, ...STATIC_VOCAB.core2, ...INTERVIEW_VOCAB]
      .map(w => w.fr).filter(fr => !fr.includes(" ") && !/^[A-ZÉ]/.test(fr) && !["watt"].includes(fr));
    const missing = words.filter(fr => !PREGENERATED_AIDS[fr] && !MEMORY_AIDS[fr]);
    expect(missing).toEqual([]);
  });
  it("lookup returns a pre-written aid with source pregenerated", () => {
    expect(getMemoryAid({ fr: "peloton" })).toMatchObject({ source: "pregenerated", emoji: "🚴" });
    expect(getMemoryAid({ fr: "romancier" }).source).toBe("pregenerated");
  });
});

describe("lookup", () => {
  it("returns built-in aid and null for abstract/unknown words", () => {
    expect(getMemoryAid({ fr: "pain" }).emoji).toBe("🥖");
    expect(getMemoryAid({ fr: "pain" }).source).toBe("builtin");
    expect(getMemoryAid({ fr: "zygomatique" })).toBeNull();
  });
  it("user edit overrides the hook text and can be cleared", () => {
    saveCustomHook("pain", "Min egen regel");
    expect(hookText(getMemoryAid({ fr: "pain" }))).toBe("Min egen regel");
    saveCustomHook("pain", "");
    expect(hookText(getMemoryAid({ fr: "pain" }))).toContain("pære");
  });
});

describe("wordGender", () => {
  it("uses le/la/l' and falls back to vocab forms", () => {
    expect(wordGender({ fr: "pain" })).toEqual({ gender: "m", article: "le" });
    expect(wordGender({ fr: "maison" })).toEqual({ gender: "f", article: "la" });
    expect(wordGender({ fr: "eau" })).toEqual({ gender: "f", article: "l'" });
    expect(wordGender(byFr("carotte"))).toEqual({ gender: "f", article: "la" });
    expect(wordGender(byFr("comprendre"))).toBeNull();
    expect(wordGender({ fr: "rentrer à la maison" })).toBeNull();
  });
});

describe("generation", () => {
  it("parses JSON and drops non-pictographic emoji", () => {
    expect(parseAidResponse('{"keyword":"tå","scene":"En tå.","emoji":"🦶","gender":"m"}')).toMatchObject({ keyword: "tå", emoji: "🦶", gender: "m" });
    expect(parseAidResponse('{"keyword":"x","scene":"y","emoji":"none"}').emoji).toBe("");
    expect(parseAidResponse("nope")).toBeNull();
  });
  it("caches a generated aid", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text: '{"keyword":"sukker","scene":"Sukker på bordet.","emoji":"","gender":""}' }] }), { status: 200 })));
    const aid = await generateMemoryAid({ fr: "sucre", no: "sukker" });
    expect(aid.source).toBe("generated");
    expect(getMemoryAid({ fr: "sucre" }).keyword).toBe("sukker");
  });
  it("shows the friendly message when the proxy is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    await expect(generateMemoryAid({ fr: "sucre", no: "sukker" })).rejects.toThrow(SERVICE_UNREACHABLE_MSG);
  });
  it("shows the friendly message on a non-proxy 404", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>not found</html>", { status: 404 })));
    await expect(generateMemoryAid({ fr: "sucre", no: "sukker" })).rejects.toThrow(SERVICE_UNREACHABLE_MSG);
  });
});

describe("measurement", () => {
  it("splits answers into aided vs non-aided", () => {
    enable();
    recordAidAnswer("pain", "wrong");       // before the aid was shown → unaided
    markAidShown("pain");
    recordAidAnswer("pain", "correct");
    recordAidAnswer("pain", "close");
    recordAidAnswer("comprendre", "wrong");
    recordAidAnswer("comprendre", "correct");
    const s = aidStats();
    expect(s.aided).toMatchObject({ correct: 2, total: 2, rate: 100 });
    expect(s.unaided).toMatchObject({ correct: 1, total: 3, rate: 33 });
    expect(formatAidStats(s)).toBe("Ord med huskehjelp: 100 % riktig · uten: 33 %");
  });
  it("formats empty stats with dashes", () => {
    expect(formatAidStats()).toBe("Ord med huskehjelp: – riktig · uten: –");
  });
  it("logWordAnswer feeds the aid log only when the toggle is on", () => {
    enable(true);
    logWordAnswer("pain", "brødet", "pæ", 0, 1, "correct");
    expect(aidStats().unaided.total).toBe(1);
  });
});

describe("OFF changes nothing", () => {
  it("is off by default", () => {
    expect(isMemoryAidEnabled()).toBe(false);
  });
  it("writes no aid log when off", () => {
    enable(false);
    markAidShown("pain");
    recordAidAnswer("pain", "correct");
    logWordAnswer("pain", "brødet", "pæ", 0, 1, "correct");
    expect(localStorage.getItem(LOG_KEY)).toBeNull();
  });
});

describe("active language", () => {
  const german = () => localStorage.setItem("sprakappen-lang", "de-CH");
  // Spellings that exist in the French hook lists and can also be German words.
  const shared = ["merci", "café", "taxi", "sprint", "intelligent"];

  it("French: pre-written hooks and articles are used", () => {
    expect(shared.map(fr => getMemoryAid({ fr })?.source))
      .toEqual(["pregenerated", "builtin", "pregenerated", "pregenerated", "pregenerated"]);
    expect(wordGender({ fr: "café" })).toEqual({ gender: "m", article: "le" });
  });
  it("German: no pre-written French hook, whether hand-made or pre-generated", () => {
    german();
    for (const fr of shared) expect(getMemoryAid({ fr }), fr).toBeNull();
  });
  it("German: no French article from the aid, the hand-made list or the vocab forms", () => {
    german();
    expect(wordGender({ fr: "café" })).toBeNull();
    expect(wordGender({ fr: "Hund" }, { gender: "m" })).toBeNull();
    expect(wordGender({ fr: "Ei", forms: [["un Ei", "n"]] })).toBeNull();
  });
  it("German: a cached aid is still used, without le/la", () => {
    german();
    const cached = JSON.stringify({ Hund: { keyword: "hund", scene: "En hund.", emoji: "", gender: "m" }, taxi: { keyword: "taksi", scene: "En taksi.", emoji: "", gender: "n" } });
    localStorage.setItem("fransk-memory-aid-cache", cached);
    const aid = getMemoryAid({ fr: "Hund" });
    expect(aid).toMatchObject({ source: "generated", keyword: "hund" });
    expect(wordGender({ fr: "Hund" }, aid)).toBeNull();
    expect(getMemoryAid({ fr: "taxi" })).toMatchObject({ source: "generated", keyword: "taksi" });
    expect(localStorage.getItem("fransk-memory-aid-cache")).toBe(cached);
  });
  it("German: the generation prompt says nothing about French", () => {
    german();
    const prompt = buildAidPrompt({ fr: "Hund", no: "hunden" });
    expect(prompt).toContain("Swiss Standard German");
    expect(prompt).not.toMatch(/French|nasal|pain/);
  });
});
