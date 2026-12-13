import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { OrdmesterEditModal } = await import("./HomeScreen.jsx");
const { saveOrdmesterGoals } = await import("../utils.jsx");

const goals = [{ target: 10, reward: "A" }, { target: 20, reward: "B" }, { target: 30, reward: "C" }];
let root, container, onClose;

beforeEach(async () => {
  localStorage.clear();
  saveOrdmesterGoals(goals);
  onClose = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<OrdmesterEditModal onClose={onClose} onSave={() => {}} />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const click = (el) => act(async () => el.click());
const escape = () => act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
const rewards = () => [...container.querySelectorAll("input[type=text]")].map((i) => i.value);
const button = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent === text);
const remove = (target) => click(container.querySelector(`button[aria-label="Slett målet ${target} ord"]`));
const confirmShown = () => !!container.querySelector("[role=alertdialog]");

describe("Ordmester sheet", () => {
  it("has a numeric keypad and large delete buttons", () => {
    expect(container.querySelector("input[type=number]").getAttribute("inputmode")).toBe("numeric");
    expect(container.querySelector("button[aria-label^=Slett]").style.width).toBe("44px");
  });

  it("undoes deletions in their old places", async () => {
    await remove(20);
    await remove(10);
    expect(rewards()).toEqual(["C"]);
    await click(button("Angre"));
    await click(button("Angre"));
    expect(rewards()).toEqual(["A", "B", "C"]);
    expect(button("Angre")).toBeUndefined();
  });

  it("closes at once when nothing changed", async () => {
    await escape();
    expect(onClose).toHaveBeenCalled();
    expect(confirmShown()).toBe(false);
  });

  it("asks before throwing away changes", async () => {
    await remove(20);
    await escape();
    expect(confirmShown()).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    await click(button("Behold"));
    expect(confirmShown()).toBe(false);
    await escape();
    await click(button("Forkast"));
    expect(onClose).toHaveBeenCalled();
  });
});
