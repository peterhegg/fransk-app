import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { default: SortableList, moveItem, dropIndex } = await import("./SortableList.jsx");
const { saveGoalOrder, loadGoalOrder, saveUserProfile, DEFAULT_PROFILE } = await import("../utils.jsx");

// jsdom has no layout: give every row a height of 50.
const ROW = 50;
Object.defineProperty(HTMLLIElement.prototype, "offsetTop", { configurable: true, get() { return [...this.parentElement.children].indexOf(this) * ROW; } });
Object.defineProperty(HTMLLIElement.prototype, "offsetHeight", { configurable: true, get: () => ROW });

const pointer = (target, type, clientY) => act(async () => {
  const event = new MouseEvent(type, { bubbles: true, clientY });
  Object.defineProperty(event, "pointerId", { value: 1 });
  target.dispatchEvent(event);
});
const handle = (i) => container.querySelectorAll("[data-drag-handle]")[i];
const dragRow = async (from, to) => {
  await pointer(handle(from), "pointerdown", 500);
  await pointer(window, "pointermove", 500 + (to - from) * ROW);
  await pointer(window, "pointerup", 500 + (to - from) * ROW);
};

const ids = Array.from({ length: 22 }, (_, i) => `goal-${i + 1}`);
let root, container, saved;

function Harness() {
  const [order, setOrder] = React.useState(ids);
  saved = order;
  return <SortableList items={order} onReorder={setOrder} getLabel={(id) => id} renderItem={(id) => <span>{id}</span>} />;
}

beforeEach(async () => {
  localStorage.clear();
  navigator.vibrate = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<Harness />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete navigator.vibrate;
});

const button = (label) => container.querySelector(`button[aria-label="${label}"]`);
const click = (el) => act(async () => el.click());
describe("moveItem", () => {
  it("moves an item and shifts the ones between", () => {
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
  });
  it("leaves the list alone out of range", () => {
    const list = ["a", "b"];
    expect(moveItem(list, 0, -1)).toBe(list);
    expect(moveItem(list, 1, 2)).toBe(list);
  });
});

describe("SortableList", () => {
  it("moves a row dragged from place 20 to place 2", async () => {
    await dragRow(19, 1);
    expect(saved).toEqual(moveItem(ids, 19, 1));
    expect(container.querySelectorAll("li")[1].textContent).toContain("goal-20");
  });

  it("leaves the order alone when the drag is cancelled", async () => {
    await pointer(handle(5), "pointerdown", 500);
    await pointer(window, "pointermove", 300);
    await pointer(window, "pointercancel", 300);
    await pointer(window, "pointerup", 300);
    expect(saved).toEqual(ids);
  });

  it("moves with the fallback arrow buttons, disabled at the ends", async () => {
    await click(button("Flytt goal-3 opp"));
    expect(saved.slice(0, 3)).toEqual(["goal-1", "goal-3", "goal-2"]);
    await click(button("Flytt goal-3 ned"));
    expect(saved).toEqual(ids);
    expect(button("Flytt goal-1 opp").disabled).toBe(true);
    expect(button("Flytt goal-22 ned").disabled).toBe(true);
    expect(button("Flytt goal-1 opp").style.height).toBe("44px");
  });

  it("ticks on pick-up", async () => {
    await pointer(handle(0), "pointerdown", 100);
    expect(navigator.vibrate).toHaveBeenCalledWith(15);
  });

  it("does not vibrate when vibration is switched off", async () => {
    saveUserProfile({ ...DEFAULT_PROFILE, fxVibration: false });
    await pointer(handle(0), "pointerdown", 100);
    expect(navigator.vibrate).not.toHaveBeenCalled();
  });

  it("keeps the stored goal order as a plain array of ids", async () => {
    await dragRow(19, 1);
    saveGoalOrder(saved);
    expect(localStorage.getItem("vocab-goals-order")).toBe(JSON.stringify(moveItem(ids, 19, 1)));
    expect(loadGoalOrder()).toEqual(saved);
  });
});

describe("dropIndex", () => {
  const rows = [0, 1, 2, 3].map((i) => ({ top: i * ROW, height: ROW }));
  it("takes a place once the leading edge passes its middle", () => {
    expect(dropIndex(rows, 2, -20)).toBe(2);
    expect(dropIndex(rows, 2, -30)).toBe(1);
    expect(dropIndex(rows, 2, -100)).toBe(0);
    expect(dropIndex(rows, 0, 80)).toBe(2);
  });
});
