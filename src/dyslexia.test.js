// Locks the dyslexia rules that live in the shared stylesheet.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("src/design-system.css", "utf8");

describe("dyslexia rules in design-system.css", () => {
  it("lets form controls inherit font and reading spacing", () => {
    const rule = css.match(/\nbutton, input, select, textarea \{([^}]*)\}/)?.[1] ?? "";
    for (const prop of ["font-family", "letter-spacing", "word-spacing"]) {
      expect(rule).toContain(`${prop}: inherit`);
    }
  });

  it("keeps answer options and card subtitles at line-height 1.4 or more", () => {
    for (const selector of [".ex-option", ".ex-card-sub"]) {
      const block = css.match(new RegExp(`\\n\\${selector} \\{([^}]*)\\}`))?.[1] ?? "";
      const lineHeight = Number(block.match(/line-height: ([\d.]+)/)?.[1]);
      expect(lineHeight, selector).toBeGreaterThanOrEqual(1.4);
    }
  });

  it("keeps the shared text sizes readable", () => {
    const root = css.slice(0, css.indexOf("--line-height-tight"));
    const rem = name => Number(root.match(new RegExp(`--font-size-${name}: +([\\d.]+)rem`))?.[1]);
    expect(rem("xs") * 16).toBeGreaterThanOrEqual(13);
    expect(rem("sm") * 16).toBeGreaterThanOrEqual(15);
    expect(rem("base") * 16).toBeGreaterThanOrEqual(16);
  });
});
