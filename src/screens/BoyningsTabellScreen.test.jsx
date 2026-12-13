import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import BoyningsTabellScreen, { checkForm } from "./BoyningsTabellScreen.jsx";

globalThis.React = React; // vitest.config has no React plugin; components rely on the automatic runtime
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const click = (match) => act(() => { [...container.querySelectorAll("button")].find(b => b.textContent.includes(match)).click(); });
const type = (value) => {
  const input = container.querySelector("input");
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
};
const feedback = () => container.querySelector("[data-feedback]").getAttribute("data-feedback");

describe("checkForm", () => {
  it("accepts case and spacing differences but not another person", () => {
    expect(checkForm(" Je  Parle ", "je parle")).toBe("correct");
    expect(checkForm("il parle", "je parle")).toBe("wrong");
  });
});

describe("BoyningsTabellScreen", () => {
  const words = [{ fr: "parler", no: "å snakke", forms: [["je parle", "pr", "jeg snakker"]] }];

  it("gives one more try in test mode and keeps the first result on the cell", () => {
    render();
    click("Test");
    click("jeg ___");
    type("zzz");
    expect(feedback()).toBe("retry");
    type("je parle");
    expect(container.textContent).toContain("Riktig nå!");
    expect(container.querySelector('[role="progressbar"]').getAttribute("aria-valuenow")).toBe("0");
  });

  it("scrolls the finished message into view when the last form is done", () => {
    const scrolled = [];
    Element.prototype.scrollIntoView = function () { scrolled.push(this.textContent); };
    render();
    click("Test");
    click("jeg ___");
    type("je parle");
    expect(scrolled.some(t => t.includes("Alle former riktige!"))).toBe(false);
    act(() => { [...container.querySelectorAll("button")].find(b => b.textContent === "Neste").click(); });
    expect(scrolled.at(-1)).toContain("Alle former riktige!");
  });

  it("labels the word type in Norwegian", () => {
    render();
    expect(container.textContent).toContain("verb");
    expect(container.textContent).not.toContain("verbe");
  });

  it("can replay a form that is already answered correctly", () => {
    const spoken = [];
    render(text => spoken.push(text));
    click("Test");
    click("jeg ___");
    type("je parle");
    expect(spoken).toEqual([]);
    click("✓ 🔊");
    expect(spoken).toEqual(["je parle"]);
  });

  function render(speak = () => {}) {
    act(() => { root.render(<BoyningsTabellScreen words={words} onBack={() => {}} speak={speak} onNav={() => {}} />); });
  }
});
