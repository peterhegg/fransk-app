import React, { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import WordsScreen from "./WordsScreen.jsx";

vi.mock("../tts.js", () => ({ speak: vi.fn() }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const start = [
  { id: 1, fr: "le casque", no: "hjelmen", cat: "Andre ord", catLocked: true, points: 3 },
  { id: 2, fr: "le bidon", no: "flasken", cat: "Andre ord", catLocked: true, points: 5 },
];

let root, container, current;
function Harness() {
  const [words, setWords] = useState(start);
  current = words;
  return <WordsScreen words={words} setWords={setWords} onBack={() => {}} onNav={() => {}} />;
}
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => { root.render(<Harness />); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const click = text => {
  const button = [...container.querySelectorAll("button")].find(b => b.textContent.trim().startsWith(text));
  act(() => { button.click(); });
};
const search = value => {
  const input = container.querySelector('input[aria-label="Søk i ordbanken"]');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => { set.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); });
};

describe("WordsScreen search", () => {
  it("shows only matching words without opening a category first", () => {
    search("flaske");
    expect(container.textContent).toContain("le bidon");
    expect(container.textContent).not.toContain("le casque");
    expect(current).toEqual(start);
  });

  it("says when nothing matches", () => {
    search("zzz");
    expect(container.textContent).toContain("Ingen ord passer søket.");
  });
});

describe("WordsScreen select several", () => {
  const pickAll = () => {
    click("Velg flere");
    click("Andre ord");
    for (const box of container.querySelectorAll('[role="checkbox"]')) act(() => { box.click(); });
  };

  it("moves the chosen words and can undo", () => {
    pickAll();
    expect(container.textContent).toContain("2 valgt");
    click("Flytt til");
    click("Tour de France");
    expect(current.map(w => w.cat)).toEqual(["Tour de France", "Tour de France"]);
    expect(current.map(w => w.points)).toEqual([3, 5]);
    expect(container.textContent).toContain("2 ord flyttet til «Tour de France».");
    click("Angre");
    expect(current).toEqual(start);
  });

  it("changes nothing on cancel", () => {
    pickAll();
    click("Avbryt");
    expect(current).toEqual(start);
    expect(container.querySelector('[role="checkbox"]')).toBeNull();
  });
});

describe("WordsScreen import", () => {
  it("explains in words when the text cannot be read", () => {
    click("↑ Import/eksport");
    const area = container.querySelector("textarea");
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    act(() => { set.call(area, "[not json"); area.dispatchEvent(new Event("input", { bubbles: true })); });
    click("Importer ord");
    expect(container.querySelector('[role="alert"]').textContent).toContain("Teksten kunne ikke leses. Skriv ett ord per linje.");
    expect(current).toEqual(start);
  });
});

describe("WordsScreen stored custom categories", () => {
  it("opens with a broken custom category list instead of crashing", () => {
    act(() => root.unmount());
    for (const bad of ["null", '{"a":1}', "[null, 5]"]) {
      localStorage.setItem("fransk-custom-cats", bad);
      root = createRoot(container);
      act(() => { root.render(<Harness />); });
      expect(container.textContent).toContain("Andre ord (2)");
      act(() => root.unmount());
    }
    localStorage.removeItem("fransk-custom-cats");
    root = createRoot(container);
    act(() => { root.render(<Harness />); });
  });
});
