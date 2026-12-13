// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { measureProfile, PROFILES } from "../components/frame/contrast.js";

const css = readFileSync(fileURLToPath(new URL("../design-system.css", import.meta.url)), "utf8");

// The colours the new games use (src/styles/spill-nye.css and the screens), measured in light and dark,
// French and German. min 3 = borders, shapes and icons, 4.5 = text.
const CARD = ["--surface-solid", "--bg"];
const PAGE = ["--bg"];
const RIGHT = ["--fb-correct-bg", "--surface-solid", "--bg"];
const WRONG = ["--fb-wrong-bg", "--surface-solid", "--bg"];

const LYTTEJAKT = [
  { label: "Lyttejakt: tekst på svarknapp", fg: "--text", on: CARD, min: 4.5 },
  { label: "Lyttejakt: kant på svarknapp", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Lyttejakt: tekst på låst eller dempet knapp", fg: "--text-subtle", on: CARD, min: 4.5 },
  { label: "Lyttejakt: riktig knapp, tekst og hake", fg: "--fb-correct", on: RIGHT, min: 4.5 },
  { label: "Lyttejakt: feil knapp, tekst og kryss", fg: "--fb-wrong", on: WRONG, min: 4.5 },
  { label: "Lyttejakt: riktig knapp, kant", fg: "--fb-correct-border", on: CARD, min: 3 },
  { label: "Lyttejakt: feil knapp, kant", fg: "--fb-wrong-border", on: CARD, min: 3 },
  { label: "Lyttejakt: avspillingsknapp, symbol", fg: "--color-info", on: CARD, min: 4.5 },
  { label: "Lyttejakt: avspillingsknapp, kant mot siden", fg: "--color-info", on: PAGE, min: 3 },
  { label: "Lyttejakt: sakte-knapp, tekst", fg: "--text", on: CARD, min: 4.5 },
  { label: "Lyttejakt: sakte-knapp, kant", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Lyttejakt: «Lytt først» på siden", fg: "--text-subtle", on: PAGE, min: 4.5 },
  { label: "Lyttejakt: teller og riktige i hodet", fg: "--fb-correct", on: PAGE, min: 4.5 },
  { label: "Lyttejakt: tid som går ut", fg: "--fb-wrong", on: PAGE, min: 4.5 },
  { label: "Lyttejakt: ord og betydning i bomlisten", fg: "--text", on: CARD, min: 4.5 },
  { label: "Lyttejakt: betydning i bomlisten, dempet", fg: "--text-subtle", on: CARD, min: 4.5 },
  { label: "Lyttejakt: betydning i feil-boksen", fg: "--text", on: WRONG, min: 4.5 },
];

const GALGESPILL = [
  { label: "Galgespill: bokstav på tast", fg: "--text", on: CARD, min: 4.5 },
  { label: "Galgespill: kant på tast", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Galgespill: riktig tast, bokstav og hake", fg: "--fb-correct", on: RIGHT, min: 4.5 },
  { label: "Galgespill: feil tast, bokstav og kryss", fg: "--fb-wrong", on: WRONG, min: 4.5 },
  { label: "Galgespill: riktig tast, kant", fg: "--fb-correct-border", on: CARD, min: 3 },
  { label: "Galgespill: feil tast, kant", fg: "--fb-wrong-border", on: CARD, min: 3 },
  { label: "Galgespill: bokstavene i ordet", fg: "--text", on: PAGE, min: 4.5 },
  { label: "Galgespill: strek under bokstav", fg: "--text-muted", on: PAGE, min: 3 },
  { label: "Galgespill: løst ord, bokstaver", fg: "--fb-correct", on: PAGE, min: 4.5 },
  { label: "Galgespill: løst ord, strek", fg: "--fb-correct-border", on: PAGE, min: 3 },
  { label: "Galgespill: manglende bokstaver i tapt ord", fg: "--fb-wrong", on: PAGE, min: 4.5 },
  { label: "Galgespill: manglende bokstaver, strek", fg: "--fb-wrong-border", on: PAGE, min: 3 },
  { label: "Galgespill: norsk hint i kortet", fg: "--text", on: CARD, min: 4.5 },
  { label: "Galgespill: Hør ordet, tekst", fg: "--text", on: CARD, min: 4.5 },
  { label: "Galgespill: Hør ordet, symbol og kant", fg: "--color-info", on: CARD, min: 4.5 },
  { label: "Galgespill: Hør ordet, kant mot siden", fg: "--color-info", on: PAGE, min: 3 },
  { label: "Galgespill: høyttaler ved ordet", fg: "--text-subtle", on: PAGE, min: 3 },
  { label: "Galgespill: ord på rad i hodet", fg: "--text", on: PAGE, min: 4.5 },
  { label: "Syklist: sykkel og bein", fg: "--text", on: CARD, min: 3 },
  { label: "Syklist: rytter og hjelm", fg: "--color-info", on: CARD, min: 3 },
  { label: "Syklist: bakke, vind og energiramme", fg: "--text-muted", on: CARD, min: 3 },
  { label: "Syklist: energi igjen", fg: "--fb-correct", on: CARD, min: 3 },
  { label: "Syklist: lite energi igjen", fg: "--fb-wrong", on: CARD, min: 3 },
];

const ALL = [...LYTTEJAKT, ...GALGESPILL];

describe.each(PROFILES)("Nye spill kontrast: $name", (profile) => {
  const results = measureProfile(css, profile, ALL);
  it.each(results.map(r => [r.label, r]))("%s", (_label, r) => {
    expect(r.error, r.error).toBeUndefined();
    expect(r.ratio, `${profile.name}: «${r.label}» har kontrast ${r.ratio.toFixed(2)}, må være minst ${r.min}`).toBeGreaterThanOrEqual(r.min);
  });
});

// Rules for words and buttons in the new games (dyslexia revision): no italics, no capitals-only or letter-spaced words,
// line height at least 1.4, text at least 15 px.
describe("Nye spill: tekststil i spill-nye.css", () => {
  const raw = readFileSync(fileURLToPath(new URL("../styles/spill-nye.css", import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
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
});
