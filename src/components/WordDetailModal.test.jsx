import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import WordDetailModal from "./WordDetailModal.jsx";
import { speak } from "../tts.js";

vi.mock("../tts.js", () => ({ speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false, isSpeaking: () => false }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const words = [
  { id: 1, fr: "le chat", no: "katten" },
  { id: 2, fr: "le chien", no: "hunden" },
];

let root, container, onSave;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  onSave = vi.fn();
  act(() => {
    root.render(<WordDetailModal word={words[0]} words={words} onClose={() => {}} onSave={onSave} />);
  });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const click = text => {
  const button = [...container.querySelectorAll("button")].find(b => b.textContent.trim() === text);
  act(() => { button.click(); });
};
const type = (current, value) => {
  const input = [...container.querySelectorAll("input")].find(i => i.value === current);
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => { set.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); });
};

describe("WordDetailModal edit", () => {
  it("rejects renaming to a word that already exists", () => {
    click("Rediger");
    type("le chat", " le chien ");
    click("Lagre");
    expect(onSave).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Ordet finnes allerede.");
  });

  it("clears the message when the word is changed, then saves", () => {
    click("Rediger");
    type("le chat", "le chien");
    click("Lagre");
    type("le chien", "le cheval");
    expect(container.textContent).not.toContain("Ordet finnes allerede.");
    click("Lagre");
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: 1, fr: "le cheval" }));
  });

  it("does not save an empty word", () => {
    click("Rediger");
    type("le chat", "   ");
    click("Lagre");
    expect(onSave).not.toHaveBeenCalled();
    expect([...container.querySelectorAll("button")].find(b => b.textContent.trim() === "Lagre").disabled).toBe(true);
  });

  it("saves other fields when the word itself is unchanged", () => {
    click("Rediger");
    type("katten", "pusen");
    click("Lagre");
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ fr: "le chat", no: "pusen" }));
  });
});

describe("WordDetailModal tap to hear", () => {
  it("plays the word and each form only when tapped", () => {
    speak.mockClear();
    act(() => {
      root.render(<WordDetailModal word={{ id: 3, fr: "parler", no: "å snakke", forms: [["je parle", "pr"]] }} words={words} onClose={() => {}} onSave={onSave} />);
    });
    expect(speak).not.toHaveBeenCalled();
    for (const text of ["parler", "je parle"]) {
      act(() => { container.querySelector(`button[aria-label="Hør: ${text}"]`).click(); });
      expect(speak).toHaveBeenLastCalledWith(text, { rate: 0.9 });
    }
  });
});
