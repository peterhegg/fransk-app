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

const ALL = [...HOR_TALLET];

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

describe("Hør tallet: kildekoden", () => {
  it("only reads through speak, never uses the microphone or AI, and has no language branches", () => {
    const files = ["HorTalletScreen.jsx", "horTalletLogic.js", "listenKit.jsx"].map(f => here(`./${f}`)).join("\n");
    expect(files).not.toMatch(/getUserMedia|SpeechRecognition|webkitSpeechRecognition|useVoiceRecognition|fetch\(|VITE_PROXY_URL/);
    expect(files).not.toMatch(/===?\s*["'](fr|de-CH)["']/);
    expect(files).not.toMatch(/localStorage/);
  });
});
