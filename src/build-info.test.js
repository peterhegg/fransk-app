import { describe, it, expect } from "vitest";
import { formatBuildLabel } from "./build-info.js";

describe("formatBuildLabel", () => {
  it("shows day, month and time of the build", () => {
    expect(formatBuildLabel("2026-12-21T13:05:00")).toBe("Versjon 21.12. kl. 13:05");
    expect(formatBuildLabel("2026-01-02T09:07:00")).toBe("Versjon 2.1. kl. 09:07");
  });

  it("shows nothing without a usable build time", () => {
    expect(formatBuildLabel("")).toBe("");
    expect(formatBuildLabel("not a date")).toBe("");
  });
});
