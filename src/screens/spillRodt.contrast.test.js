// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PROFILES, profileTokens, parseColor, flatten, contrastRatio } from "../components/frame/contrast.js";

// Red means wrong, nothing else. In light French mode the accent colour (--cream, --accent) is red, so no number in the
// games (points, time, percent, right) may use it: neutral numbers use --text, right uses --fb-correct, wrong uses --fb-wrong.
const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const css = read("../design-system.css");

const GAMES = [
  "MemoryMatchScreen", "TidspressScreen", "KategorisorteringScreen", "KryssordScreen", "SudokuScreen",
  "LyttejaktScreen", "GalgespillScreen", "HorTalletScreen", "TourSpurtScreen",
];
const GAME_STYLES = ["spill-b.css", "spill-c.css", "spill-nye.css", "spill-tall.css"];
const ACCENT = /var\(--(cream|cream-deep|accent|accent-light|accent-bg)\)/;

describe("Games: red only means wrong", () => {
  it.each(GAMES)("%s never paints with the accent colour", (name) => {
    expect(stripComments(read(`./${name}.jsx`))).not.toMatch(ACCENT);
  });

  it.each(GAME_STYLES)("%s never paints with the accent colour", (name) => {
    expect(stripComments(read(`../styles/${name}`))).not.toMatch(ACCENT);
  });

  // Every result stat: «Feil» is the only error tone, right counts are success, points, time and percent are neutral.
  const STAT = /\{\s*label:\s*([^,]+),.*?tone:\s*"(\w+)"/g;
  const stats = GAMES.flatMap(name => [...stripComments(read(`./${name}.jsx`)).matchAll(STAT)].map(m => ({ name, label: m[1].trim(), tone: m[2] })));

  it("finds the result stats of every game", () => {
    expect(stats.length).toBeGreaterThanOrEqual(20);
    for (const name of GAMES) expect(stats.filter(s => s.name === name).length, name).toBeGreaterThan(0);
  });

  it.each(stats.map(s => [`${s.name}: ${s.label}`, s]))("%s has the right tone", (_label, s) => {
    const expected = s.label === "RESULT_TEXT.wrong" ? "error"
      : s.label === "RESULT_TEXT.correct" || s.label === "TEXT.rowLabel" ? "success" : "neutral";
    expect(s.tone).toBe(expected);
  });
});

const reddish = (c) => { const p = parseColor(c); return p.r > 120 && p.r > p.g * 1.6 && p.r > p.b * 1.6; };

describe.each(PROFILES)("Games: neutral, right and wrong numbers: $name", (profile) => {
  const t = profileTokens(css, profile);
  const onCard = () => flatten(t["--surface-solid"], t["--bg"]);
  const tint = (pct) => ({ ...parseColor(t["--text"]), a: pct });

  it("the neutral number colour (--text) and the right colour are not red, the wrong colour is", () => {
    expect(reddish(t["--text"]), `${profile.name}: --text`).toBe(false);
    expect(reddish(t["--fb-correct"]), `${profile.name}: --fb-correct`).toBe(false);
    expect(reddish(t["--fb-wrong"]), `${profile.name}: --fb-wrong`).toBe(true);
  });

  it.each([["--text", "neutral tall"], ["--fb-correct", "riktige"], ["--fb-wrong", "feil"]])("%s (%s) is readable on the result card", (token) => {
    expect(contrastRatio(t[token], onCard())).toBeGreaterThanOrEqual(4.5);
  });

  // Memory: the face-up Norwegian card is a neutral tint of --text, not the accent colour.
  it("Memory: Norwegian card, text on the tint and border against tint and page", () => {
    const face = flatten(tint(0.08), t["--surface-solid"], t["--bg"]);
    expect(contrastRatio(t["--text"], face), "text").toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t["--text-muted"], face), "border on card").toBeGreaterThanOrEqual(3);
    expect(contrastRatio(t["--text-muted"], parseColor(t["--bg"])), "border on page").toBeGreaterThanOrEqual(3);
  });

  it("Memory: Norwegian card is not red, so it cannot be mistaken for a wrong pair", () => {
    expect(reddish(t["--text-muted"])).toBe(false);
  });
});
