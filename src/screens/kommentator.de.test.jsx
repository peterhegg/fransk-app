import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi } from "vitest";

// content.js resolves the language at import time, so pick it before any import.
vi.hoisted(() => { localStorage.setItem("sprakappen-lang", "de-CH"); });

import OvelserScreen from "./OvelserScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("Du er kommentatoren in German", () => {
  it("is not listed", async () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () => { root.render(<OvelserScreen onStart={() => {}} onNav={() => {}} />); });
    expect(container.textContent).toContain("Bygg setningen");
    expect(container.textContent).not.toContain("Du er kommentatoren");
    act(() => root.unmount());
  });
});
