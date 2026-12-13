import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("../tts.js", async original => ({ ...(await original()), speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false }));
vi.mock("../components/Tutor/Tutor.jsx", () => ({ TutorAnimated: () => null }));

import GrammatikkTeoriScreen from "./GrammatikkTeoriScreen.jsx";
import { speak } from "../tts.js";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("grammar theory table", () => {
  it("reads a French cell aloud without its note, in the text colour", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<GrammatikkTeoriScreen onBack={() => {}} isOnline onNav={() => {}} />));
    const card = [...container.querySelectorAll("button")].find(b => b.textContent.includes("Maskulin og feminin"));
    act(() => card.click());
    const word = container.querySelector('[aria-label="Hør: le livre"]');
    expect(word.textContent).toBe("le livre (mask.)");
    expect(word.parentElement.style.color).toBe("var(--text)");
    act(() => word.click());
    expect(speak).toHaveBeenCalledWith("le livre", { rate: 0.85 });
  });
});
