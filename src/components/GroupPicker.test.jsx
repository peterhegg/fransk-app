import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import GroupButton from "./GroupPicker.jsx";

describe("GroupButton", () => {
  it("names grammar topics, which only have a title", () => {
    const groups = [{ id: "negation", title: "Negation" }];
    render(<GroupButton groups={groups} selected="negation" onChange={vi.fn()} wordCounts={{ total: 3, negation: 3 }} />);
    fireEvent.click(screen.getByRole("button", { name: /Negation/ }));
    expect(screen.getByRole("button", { name: /✓ Negation/ })).toBeTruthy();
  });
});
