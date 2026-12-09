// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { syncSystemBars, installSystemBars } from "./system-bars.js";

function themeColor() {
  return document.querySelector('meta[name="theme-color"]')?.getAttribute("content");
}

describe("system bars", () => {
  beforeEach(() => {
    document.head.innerHTML = '<meta name="theme-color" content="#2e6be6" />';
    document.documentElement.removeAttribute("style");
  });

  it("uses the --bg token for the theme colour", () => {
    document.documentElement.style.setProperty("--bg", "#091526");
    syncSystemBars();
    expect(themeColor()).toBe("#091526");
  });

  it("falls back to the dark app colour when --bg is missing", () => {
    syncSystemBars();
    expect(themeColor()).toBe("#091526");
  });

  it("creates the meta tag if it is missing", () => {
    document.head.innerHTML = "";
    document.documentElement.style.setProperty("--bg", "#f4ecdc");
    syncSystemBars();
    expect(themeColor()).toBe("#f4ecdc");
  });

  it("follows theme changes", async () => {
    document.documentElement.style.setProperty("--bg", "#091526");
    installSystemBars();
    document.documentElement.style.setProperty("--bg", "#f4ecdc");
    document.documentElement.setAttribute("data-theme", "light");
    await new Promise(r => setTimeout(r, 0));
    expect(themeColor()).toBe("#f4ecdc");
  });
});
