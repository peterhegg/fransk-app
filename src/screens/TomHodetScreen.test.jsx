import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../tts.js", () => ({
  speak: vi.fn(), stop: vi.fn(), isSpeakingText: () => false,
  isSpeaking: () => false, subscribeSpeaking: () => () => {},
  LISTENING_SPEEDS: [],
}));

const { default: TomHodetScreen, matchRecall } = await import("./TomHodetScreen.jsx");
const { loadActivityLog, todayStr } = await import("../utils.jsx");

const CAT = "Testsykkel";
const mk = (list) => list.map(([fr, no], i) => ({ id: i + 1, fr, no, points: 3, level: 2, nextReview: 1000, cat: CAT, catLocked: true }));
const BANK = mk([["le vélo", "sykkelen"], ["la montée", "bakken"], ["l'échappée", "bruddet"], ["le maillot", "trøya"], ["le peloton", "feltet"]]);

let root, container;
beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const render = (el) => act(() => root.render(el));
const click = (el) => act(() => el.click());
const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const input = () => container.querySelector("input");
const type = (value) => {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
  click(button("Legg til"));
};
const kind = () => container.querySelector("[data-feedback]")?.dataset.feedback;
const gamesToday = () => loadActivityLog().find(e => e.date === todayStr())?.games || 0;
const mount = (words = BANK, props = {}) => render(<TomHodetScreen words={words} onBack={() => {}} speak={() => {}} onNav={() => {}} {...props} />);

describe("matching", () => {
  const hit = (s, found) => matchRecall(s, BANK, found);

  it("ignores case, article, accents and apostrophe style", () => {
    for (const s of ["vélo", "VELO", "le velo", "montee", "echappee", "L’Échappée"]) expect(hit(s).kind).toBe("hit");
    expect(hit("echappee").word.no).toBe("bruddet");
  });

  it("says when a word is already found", () => {
    expect(hit("velo", [BANK[0]]).kind).toBe("already");
  });

  it("asks about the word after a typo, and rejects other words", () => {
    expect(hit("maillo")).toMatchObject({ kind: "close", word: { fr: "le maillot" } });
    expect(hit("fromage")).toEqual({ kind: "miss" });
    expect(hit("xy")).toEqual({ kind: "miss" });
    expect(hit("le ").kind).toBe("miss");
    expect(hit("  ").kind).toBe("empty");
  });

  it("prefers the word with the typed accents, and still finds the other one", () => {
    const pair = mk([["ou", "eller"], ["où", "hvor"]]);
    expect(matchRecall("où", pair).word).toBe(pair[1]);
    expect(matchRecall("ou", pair, [pair[0]]).word).toBe(pair[1]);
  });
});

describe("Tøm hodet screen", () => {
  it("shows NotEnoughWords when no category has 5 words", () => {
    mount(BANK.slice(0, 4));
    expect(container.querySelector("[data-empty]").textContent).toContain("minst 5 ord");
    expect(container.querySelector("[data-category]")).toBeNull();
  });

  it("offers only categories with at least 5 words", () => {
    mount([...BANK, { id: 9, fr: "le chat", no: "katten", cat: "Testdyr", catLocked: true }]);
    expect([...container.querySelectorAll("[data-category]")].map(b => b.dataset.category)).toEqual([CAT]);
  });

  it("counts hits today, lists the forgotten words and leaves the word bank alone", () => {
    const speak = vi.fn();
    localStorage.setItem("fransk-words", JSON.stringify(BANK));
    const copy = JSON.parse(JSON.stringify(BANK));
    mount(BANK, { speak });
    click(container.querySelector("[data-category]"));
    type("velo");
    expect(kind()).toBe("correct");
    type("velo");
    expect(container.textContent).toContain("Den har du allerede.");
    type("maillo");
    expect(kind()).toBe("close");
    expect(input().value).toBe("maillo");
    expect(container.textContent).toContain("Mente du «le maillot»?");
    type("peloton");
    expect(container.querySelectorAll("[data-found] li")).toHaveLength(2);
    click(button("Ferdig"));
    const forgotten = [...container.querySelectorAll("[data-forgotten] li")].map(li => li.textContent);
    expect(forgotten).toHaveLength(3);
    expect(forgotten.join(" ")).toContain("la montée");
    expect(forgotten.join(" ")).not.toContain("peloton");
    click(container.querySelector("[data-forgotten] button"));
    expect(speak).toHaveBeenCalled();
    expect(gamesToday()).toBe(2);
    expect(BANK).toEqual(copy);
    expect(localStorage.getItem("fransk-words")).toBe(JSON.stringify(copy));
  });

  it("lets the suggested word be heard", () => {
    const speak = vi.fn();
    mount(BANK, { speak });
    click(container.querySelector("[data-category]"));
    type("maillo");
    click(container.querySelector("[data-feedback] [aria-label='Hør: le maillot']"));
    expect(speak).toHaveBeenCalledWith("le maillot", 0.85);
  });

  it("adds the word when the question after a typo is answered yes", () => {
    mount();
    click(container.querySelector("[data-category]"));
    type("maillo");
    click(button("Ja, legg til"));
    expect(container.querySelectorAll("[data-found] li")).toHaveLength(1);
    expect(input().value).toBe("");
    expect(kind()).toBe("correct");
  });

  it("ends by itself when all words are found", () => {
    mount();
    click(container.querySelector("[data-category]"));
    ["velo", "montee", "echappee", "maillot", "peloton"].forEach(type);
    expect(container.textContent).toContain("5/5");
    expect(container.querySelector("[data-forgotten]")).toBeNull();
    expect(gamesToday()).toBe(5);
  });

  it("asks before leaving only when something is found", () => {
    const onBack = vi.fn();
    mount(BANK, { onBack });
    click(container.querySelector("[data-category]"));
    type("velo");
    click(button("Tilbake"));
    expect(onBack).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Runden blir ikke lagret.");
  });
});
