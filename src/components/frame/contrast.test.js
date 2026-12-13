// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contrastRatio, flatten, parseColor, measureProfile, PROFILES } from "./contrast.js";

const css = readFileSync(fileURLToPath(new URL("../../design-system.css", import.meta.url)), "utf8");

describe("contrast maths", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
  it("flattens translucent layers", () => {
    expect(flatten("rgba(0,0,0,0.5)", "#ffffff")).toMatchObject({ r: 127.5, g: 127.5, b: 127.5 });
    expect(parseColor("#abc")).toEqual({ r: 170, g: 187, b: 204, a: 1 });
  });
  it("reads the design tokens", () => {
    expect(css.length).toBeGreaterThan(1000);
  });
});

describe.each(PROFILES)("kontrast: $name", (profile) => {
  const results = measureProfile(css, profile);
  it.each(results.map(r => [r.label, r]))("%s", (_label, r) => {
    expect(r.error, r.error).toBeUndefined();
    expect(
      r.ratio,
      `${profile.name}: «${r.label}» (${r.fg} på ${r.on.join(" over ")}) har kontrast ${r.ratio.toFixed(2)}, må være minst ${r.min}`,
    ).toBeGreaterThanOrEqual(r.min);
  });
});
