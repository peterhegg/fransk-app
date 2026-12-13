import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi } from "vitest";
import GroupButton from "./GroupPicker.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("GroupButton", () => {
  it("names grammar topics, which only have a title", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    const groups = [{ id: "negation", title: "Negation" }];
    act(() => root.render(<GroupButton groups={groups} selected="negation" onChange={vi.fn()} wordCounts={{ total: 3, negation: 3 }} />));
    act(() => container.querySelector("button").click());
    const names = [...container.querySelectorAll("button")].map(b => b.textContent);
    expect(names.some(n => n.startsWith("✓ Negation"))).toBe(true);
    act(() => root.unmount());
  });
});
