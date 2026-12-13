// Locks the dyslexia rules that live in the shared stylesheet.
import { describe, it, expect, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { renderMessage } from "./utils.jsx";
import { motionAllowed, applyEffectsMode } from "./components/frame/effects.js";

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

  it("never breaks a word on a practice card", () => {
    for (const selector of [".ex-card-title", ".ex-card-sub"]) {
      const rule = css.split("\n").find((line) => line.startsWith(selector + " {"));
      expect(rule).toContain("hyphens: none");
      expect(rule).toContain("overflow-wrap: normal");
    }
    expect(css).not.toContain(".ex-item--level {");
  });

  it("keeps the shared text sizes readable", () => {
    const root = css.slice(0, css.indexOf("--line-height-tight"));
    const rem = name => Number(root.match(new RegExp(`--font-size-${name}: +([\\d.]+)rem`))?.[1]);
    expect(rem("xs") * 16).toBeGreaterThanOrEqual(13);
    expect(rem("sm") * 16).toBeGreaterThanOrEqual(15);
    expect(rem("base") * 16).toBeGreaterThanOrEqual(16);
  });
});

describe("animation switch", () => {
  afterEach(() => { vi.unstubAllGlobals(); document.documentElement.removeAttribute("data-fx"); });

  it("stops movement when the switch is off", () => {
    expect(motionAllowed({ fxAnimation: false })).toBe(false);
    applyEffectsMode({ fxAnimation: false });
    expect(document.documentElement.getAttribute("data-fx")).toBe("off");
    expect(css).toContain(':root[data-fx="off"] *');
  });

  it("stops movement when the phone asks for reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(motionAllowed({ fxAnimation: true })).toBe(false);
  });

  it("allows movement otherwise", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(motionAllowed({ fxAnimation: true })).toBe(true);
  });
});

describe("chat message lines", () => {
  it("use the readable body size and the shared right/wrong colours", () => {
    const html = renderToStaticMarkup(createElement("div", null, renderMessage("✓ LÆRT: chat\n✗ FEIL: le maison\nGLOSE: pain\n*tip*")));
    expect(html).not.toContain("font-size:14px");
    expect(html).toContain("var(--fb-correct)");
    expect(html).toContain("var(--fb-wrong)");
    expect(html).not.toContain("opacity");
  });
});
