// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { measureProfile, PROFILES } from "../components/frame/contrast.js";

const css = readFileSync(fileURLToPath(new URL("../design-system.css", import.meta.url)), "utf8");
const here = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");

// The colours Hør tallet and Tour-spurt use (src/styles/spill-tall.css and the screens), measured in light and dark,
// French and German. min 3 = borders, shapes and icons, 4.5 = text.
const CARD = ["--surface-solid", "--bg"];
const PAGE = ["--bg"];
const RIGHT = ["--fb-correct-bg", "--surface-solid", "--bg"];
const WRONG = ["--fb-wrong-bg", "--surface-solid", "--bg"];
const INFO = ["--color-info-bg", "--surface-solid", "--bg"];

const HOR_TALLET = [
  { label: "Hør tallet: tall på tast", fg: "--text", on: CARD, min: 4.5 },
  { label: "Hør tallet: kant på tast", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Hør tallet: låst tast, tekst", fg: "--text-subtle", on: CARD, min: 4.5 },
  { label: "Hør tallet: OK-tast, kant", fg: "--color-info", on: CARD, min: 3 },
  { label: "Hør tallet: OK-tast klar, tekst", fg: "--text", on: INFO, min: 4.5 },
  { label: "Hør tallet: valgt nivå, tekst", fg: "--text", on: INFO, min: 4.5 },
  { label: "Hør tallet: valgt nivå, kant", fg: "--color-info", on: CARD, min: 3 },
  { label: "Hør tallet: nivåknapp, tekst", fg: "--text", on: CARD, min: 4.5 },
  { label: "Hør tallet: tastet tall", fg: "--text", on: CARD, min: 4.5 },
  { label: "Hør tallet: tomt tall, spørsmålstegn", fg: "--text-subtle", on: CARD, min: 4.5 },
  { label: "Hør tallet: riktig tall, tekst og hake", fg: "--fb-correct", on: RIGHT, min: 4.5 },
  { label: "Hør tallet: riktig tall, kant", fg: "--fb-correct-border", on: CARD, min: 3 },
  { label: "Hør tallet: feil tall, tekst og kryss", fg: "--fb-wrong", on: WRONG, min: 4.5 },
  { label: "Hør tallet: feil tall, kant", fg: "--fb-wrong-border", on: CARD, min: 3 },
  { label: "Hør tallet: rett svar, tekst under feil", fg: "--text", on: WRONG, min: 4.5 },
  { label: "Hør tallet: rett svar, hjelp på norsk", fg: "--text-subtle", on: WRONG, min: 4.5 },
  { label: "Hør tallet: rett svar, hjelp på norsk etter riktig", fg: "--text-subtle", on: RIGHT, min: 4.5 },
  { label: "Hør tallet: bomliste, tall og ord", fg: "--text", on: CARD, min: 4.5 },
  { label: "Hør tallet: nivåtittel", fg: "--text-subtle", on: PAGE, min: 4.5 },
];

const TOUR_SPURT = [
  { label: "Tour-spurt: løypestripe, navn på rytter", fg: "--text-subtle", on: CARD, min: 4.5 },
  { label: "Tour-spurt: løypestripe, løype og poster", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Tour-spurt: løypestripe, tilbakelagt vei", fg: "--color-info", on: CARD, min: 3 },
  { label: "Tour-spurt: løypestripe, rytter (sykkel og bein)", fg: "--text", on: CARD, min: 3 },
  { label: "Tour-spurt: løypestripe, rytter (trøye og hjelm)", fg: "--color-info", on: CARD, min: 3 },
  { label: "Tour-spurt: løypestripe, rekordrytter (stiplet ring)", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Tour-spurt: klokke", fg: "--text", on: PAGE, min: 4.5 },
  { label: "Tour-spurt: +5 s ved feil", fg: "--fb-wrong", on: PAGE, min: 4.5 },
  { label: "Tour-spurt: ordet som skal oversettes", fg: "--text", on: PAGE, min: 4.5 },
  { label: "Tour-spurt: høyttaler ved ordet", fg: "--text-subtle", on: PAGE, min: 3 },
  { label: "Tour-spurt: etappe-teller i hodet", fg: "--text-subtle", on: PAGE, min: 4.5 },
  { label: "Tour-spurt: norsk svar, tekst", fg: "--text", on: CARD, min: 4.5 },
  { label: "Tour-spurt: norsk svar, kant", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Tour-spurt: riktig svar, tekst og hake", fg: "--fb-correct", on: RIGHT, min: 4.5 },
  { label: "Tour-spurt: feil svar, tekst og kryss", fg: "--fb-wrong", on: WRONG, min: 4.5 },
  { label: "Tour-spurt: bomliste, tall og ord", fg: "--text", on: CARD, min: 4.5 },
  { label: "Tour-spurt: bomliste, norsk hjelp", fg: "--text-subtle", on: CARD, min: 4.5 },
];

const ALL = [...HOR_TALLET, ...TOUR_SPURT];

describe.each(PROFILES)("Hør tallet og Tour-spurt kontrast: $name", (profile) => {
  const results = measureProfile(css, profile, ALL);
  it.each(results.map(r => [r.label, r]))("%s", (_label, r) => {
    expect(r.error, r.error).toBeUndefined();
    expect(r.ratio, `${profile.name}: «${r.label}» har kontrast ${r.ratio.toFixed(2)}, må være minst ${r.min}`).toBeGreaterThanOrEqual(r.min);
  });
});

// Rules for words, numbers and buttons (dyslexia revision): no italics, no capitals-only or letter-spaced words,
// line height at least 1.4, text at least 15 px, keys and answers at least 44 px (the frame's touch size is 52).
describe("Hør tallet og Tour-spurt: tekststil i spill-tall.css", () => {
  const raw = here("../styles/spill-tall.css").replace(/\/\*[\s\S]*?\*\//g, "");
  it("has no italics, no capitals-only and no letter-spacing", () => {
    expect(raw).not.toMatch(/font-style:\s*italic/);
    expect(raw).not.toMatch(/text-transform:\s*(uppercase|capitalize)/);
    for (const m of raw.matchAll(/letter-spacing:\s*([^;]+);/g)) expect(parseFloat(m[1]), m[0]).toBe(0);
  });
  it("keeps the line height at 1.4 or more", () => {
    const heights = [...raw.matchAll(/line-height:\s*([^;]+);/g)].map(m => m[1].trim());
    expect(heights.length).toBeGreaterThan(5);
    for (const h of heights) expect(h === "var(--ex-line)" || h === "inherit" || parseFloat(h) >= 1.4, h).toBe(true);
  });
  it("keeps text at 15 px or more", () => {
    for (const m of raw.matchAll(/font-size:\s*([\d.]+)(rem|px)/g)) {
      const px = m[2] === "rem" ? parseFloat(m[1]) * 16 : parseFloat(m[1]);
      expect(px, m[0]).toBeGreaterThanOrEqual(15);
    }
  });
  it("uses design tokens for colours, never a hex value or rgb()", () => {
    expect(raw).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(raw).not.toMatch(/\brgba?\(/);
    expect(raw).not.toMatch(/var\(--cream\)/);
  });
  it("makes the keypad keys and the level buttons at least as tall as the frame's touch size", () => {
    for (const sel of [".ht-key", ".ht-level"]) {
      const block = raw.match(new RegExp(`${sel.replace(".", "\\.")} \\{([^}]*)\\}`))?.[1] ?? "";
      expect(block, sel).toMatch(/min-height:\s*var\(--ex-touch\)/);
    }
    expect(css).toMatch(/--ex-touch:\s*52px/);
    expect(css).toMatch(/\.ex-speak \{[^}]*min-height: 44px/);
  });
});

describe("Hør tallet og Tour-spurt: kildekoden", () => {
  const read = (names) => names.map(f => here(`./${f}`)).join("\n");
  const FORBIDDEN = /getUserMedia|SpeechRecognition|webkitSpeechRecognition|useVoiceRecognition|fetch\(|VITE_PROXY_URL/;
  const BRANCHES = /===?\s*["'](fr|de-CH)["']/;

  it("Hør tallet only reads through speak, never uses the microphone or AI, and has no language branches", () => {
    const files = read(["HorTalletScreen.jsx", "horTalletLogic.js", "listenKit.jsx"]);
    expect(files).not.toMatch(FORBIDDEN);
    expect(files).not.toMatch(BRANCHES);
    expect(files).not.toMatch(/localStorage/);
  });

  it("Tour-spurt only reads through speak, never uses the microphone or AI, and has no language branches", () => {
    const files = read(["TourSpurtScreen.jsx", "tourSpurtLogic.js"]);
    expect(files).not.toMatch(FORBIDDEN);
    expect(files).not.toMatch(BRANCHES);
  });

  it("Tour-spurt writes only to the record of its own game (the passing times sit in the same entry)", () => {
    const code = read(["TourSpurtScreen.jsx", "tourSpurtLogic.js"]);
    const writes = [...code.matchAll(/localStorage\.setItem\(recordKey\(([^)]*)\)/g)].map(m => m[1].trim());
    expect(writes).toEqual(["GAME_ID, mode"]);
    expect(code.match(/localStorage\.setItem/g)).toHaveLength(1);
    expect(code).not.toMatch(/localStorage\.(removeItem|clear)/);
  });

  it("Tour-spurt shows no hardcoded language name", () => {
    const code = read(["TourSpurtScreen.jsx", "tourSpurtLogic.js", "HorTalletScreen.jsx", "horTalletLogic.js"]);
    expect(code.toLowerCase()).not.toMatch(/fransk|tysk|french|german/);
  });
});
