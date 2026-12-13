// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { measureProfile, PROFILES } from "../components/frame/contrast.js";

const css = readFileSync(fileURLToPath(new URL("../design-system.css", import.meta.url)), "utf8");

// The colours Kryssord uses (src/styles/spill-b.css), measured in light and dark, French and German.
// min 3 = borders and shapes, 4.5 = text.
const SELECTED = ["--color-info-bg", "--surface-solid", "--bg"];
const OPEN = ["--surface-solid", "--bg"];
const BOARD = ["--surface", "--bg"];
const WRONG_CARD = ["--fb-wrong-bg", "--bg"];
const PAIRS = [
  { label: "rutekant mot åpen rute", fg: "--text-muted", on: OPEN, min: 3 },
  { label: "rutekant mot rutenettet", fg: "--text-muted", on: BOARD, min: 3 },
  { label: "valgt rutekant mot valgt rute", fg: "--color-info", on: SELECTED, min: 3 },
  { label: "valgt rutekant mot rutenettet", fg: "--color-info", on: BOARD, min: 3 },
  { label: "bokstav i åpen rute", fg: "--text", on: OPEN, min: 4.5 },
  { label: "bokstav i valgt rute", fg: "--text", on: SELECTED, min: 4.5 },
  { label: "tall i åpen rute", fg: "--text-subtle", on: OPEN, min: 4.5 },
  { label: "tall i valgt rute", fg: "--text-subtle", on: SELECTED, min: 4.5 },
  { label: "hinttekst i valgt rad", fg: "--text", on: SELECTED, min: 4.5 },
  { label: "dempet tekst i valgt rad", fg: "--text-subtle", on: SELECTED, min: 4.5 },
  { label: "dempet tekst på rutenettet", fg: "--text-subtle", on: BOARD, min: 4.5 },
  { label: "feilkort: tekst", fg: "--text", on: WRONG_CARD, min: 4.5 },
  { label: "feilkort: dempet tekst", fg: "--text-subtle", on: WRONG_CARD, min: 4.5 },
  { label: "feilkort: ikon og kryss", fg: "--fb-wrong", on: WRONG_CARD, min: 4.5 },
  { label: "feilkort: kant", fg: "--fb-wrong-border", on: WRONG_CARD, min: 3 },
];

describe.each(PROFILES)("Kryssord kontrast: $name", (profile) => {
  const results = measureProfile(css, profile, PAIRS);
  it.each(results.map(r => [r.label, r]))("%s", (_label, r) => {
    expect(r.error, r.error).toBeUndefined();
    expect(r.ratio, `${profile.name}: «${r.label}» har kontrast ${r.ratio.toFixed(2)}, må være minst ${r.min}`).toBeGreaterThanOrEqual(r.min);
  });
});
