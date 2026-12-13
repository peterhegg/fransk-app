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

const ALL = [...LYTTEJAKT];

describe.each(PROFILES)("Nye spill kontrast: $name", (profile) => {
  const results = measureProfile(css, profile, ALL);
  it.each(results.map(r => [r.label, r]))("%s", (_label, r) => {
    expect(r.error, r.error).toBeUndefined();
    expect(r.ratio, `${profile.name}: «${r.label}» har kontrast ${r.ratio.toFixed(2)}, må være minst ${r.min}`).toBeGreaterThanOrEqual(r.min);
  });
});
