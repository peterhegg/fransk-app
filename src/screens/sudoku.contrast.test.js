// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PROFILES, profileTokens, parseColor, flatten, contrastRatio } from "../components/frame/contrast.js";

const css = readFileSync(fileURLToPath(new URL("../design-system.css", import.meta.url)), "utf8");

// The colours Tallsudoku uses (src/styles/spill-c.css), measured in light and dark, French and German.
// min 3 = rings and shapes, 4.5 = text. A mix of --text (rows, columns, boxes, given squares) is a translucent
// layer of --text over the surface, which is what color-mix(in srgb, var(--text) N%, …) paints.
const tint = (t, pct) => ({ ...parseColor(t["--text"]), a: pct });

const PAIRS = [
  { label: "tall i tom rute", fg: "--color-info", on: () => ["--surface-solid", "--bg"], min: 4.5 },
  { label: "eget tall i rad, kolonne og boks", fg: "--color-info", on: (t) => [tint(t, 0.08), t["--surface-solid"], t["--bg"]], min: 4.5 },
  { label: "tall i valgt rute", fg: "--text", on: () => ["--color-info-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "gitt tall", fg: "--text", on: (t) => [tint(t, 0.11), t["--surface-solid"], t["--bg"]], min: 4.5 },
  { label: "gitt tall i rad, kolonne og boks", fg: "--text", on: (t) => [tint(t, 0.08), tint(t, 0.11), t["--surface-solid"], t["--bg"]], min: 4.5 },
  { label: "gitt tall i valgt rute", fg: "--text", on: (t) => ["--color-info-bg", tint(t, 0.11), t["--surface-solid"], t["--bg"]], min: 4.5 },
  { label: "feiltall (konflikt)", fg: "--fb-wrong", on: () => ["--fb-wrong-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "feiltall i gitt rute", fg: "--fb-wrong", on: (t) => ["--fb-wrong-bg", tint(t, 0.05), t["--surface-solid"], t["--bg"]], min: 4.5 },
  { label: "valgt ring mot rute", fg: "--color-info", on: () => ["--surface-solid", "--bg"], min: 3 },
  { label: "valgt ring mot rad, kolonne og boks", fg: "--color-info", on: (t) => [tint(t, 0.08), t["--surface-solid"], t["--bg"]], min: 3 },
  { label: "feilring mot rute", fg: "--fb-wrong", on: () => ["--fb-wrong-bg", "--surface-solid", "--bg"], min: 3 },
  { label: "bokslinjer mot rutenettet", fg: "--text-subtle", on: () => ["--surface-solid", "--bg"], min: 3 },
  { label: "tall og ord i tallkortet", fg: "--text", on: (t) => [tint(t, 0.06), t["--surface-solid"], t["--bg"]], min: 4.5 },
  { label: "tekst på tallkortet", fg: "--text", on: () => ["--surface-solid", "--bg"], min: 4.5 },
  { label: "statuslinje", fg: "--text-subtle", on: () => ["--bg"], min: 4.5 },
  { label: "feilmelding i statuslinjen", fg: "--fb-wrong", on: () => ["--bg"], min: 4.5 },
  { label: "rekordtekst", fg: "--text-muted", on: () => ["--bg"], min: 4.5 },
  { label: "«Start her» på tallrekkeknapp", fg: "--color-info", on: () => ["--surface-solid", "--bg"], min: 4.5 },
  { label: "tekst i valgt vanskelighet og «Fortsett»", fg: "--text", on: () => ["--color-info-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "ramme rundt valgt vanskelighet og «Fortsett»", fg: "--color-info", on: () => ["--surface-solid", "--bg"], min: 3 },
  { label: "beskrivelse på tallrekkeknapp", fg: "--text-subtle", on: () => ["--surface-solid", "--bg"], min: 4.5 },
];

function measure(profile) {
  const t = profileTokens(css, profile);
  return PAIRS.map(p => {
    const layers = p.on(t).map(l => (typeof l === "string" && l.startsWith("--") ? t[l] : l));
    const missing = [p.fg, ...p.on(t).filter(l => typeof l === "string" && l.startsWith("--"))].filter(n => !t[n]);
    if (missing.length) return { ...p, error: `mangler ${missing.join(", ")}`, ratio: 0 };
    return { ...p, ratio: contrastRatio(t[p.fg], flatten(...layers)) };
  });
}

describe.each(PROFILES)("Tallsudoku kontrast: $name", (profile) => {
  const results = measure(profile);
  it.each(results.map(r => [r.label, r]))("%s", (_label, r) => {
    expect(r.error, r.error).toBeUndefined();
    expect(r.ratio, `${profile.name}: «${r.label}» har kontrast ${r.ratio.toFixed(2)}, må være minst ${r.min}`).toBeGreaterThanOrEqual(r.min);
  });
});
