import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../components/Tutor/Tutor.jsx", () => ({ default: () => null, TutorAnimated: () => null }));

const { default: HomeScreen } = await import("./HomeScreen.jsx");
const { logWordAnswer } = await import("../utils.jsx");

let root, container;
const click = (el) => act(async () => el.click());
const button = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const capitals = () => [...container.querySelectorAll("[style]")].filter((el) => el.style.textTransform === "uppercase");

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  logWordAnswer("la maison", "huset", "", 0, 1, "correct");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(
    <HomeScreen words={[]} grammarWords={[]} streak={0} onStart={() => {}} onNav={() => {}} noWordsMsg="Ingen ord i ordbanken ennå." />
  ));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("home screen readability", () => {
  it("keeps the no-words message out of the scroll area", () => {
    const msg = [...container.querySelectorAll("[role=status]")].find((el) => el.textContent.startsWith("Ingen ord"));
    expect(msg.style.position).toBe("fixed");
    expect(msg.closest(".home-screen")).toBeNull();
  });

  it("has the search field above the stats, so it is visible without scrolling", () => {
    const search = container.querySelector('input[placeholder^="Søk"]');
    const stats = container.querySelector(".home-stat");
    expect(search.compareDocumentPosition(stats) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has no capitalised headings", () => {
    expect(capitals()).toEqual([]);
  });

  it("lets the word under today's answers be heard and wrap", async () => {
    await click(button("Svar i dag"));
    const word = container.querySelector('button[aria-label="Hør: la maison"]');
    expect(word).not.toBeNull();
    expect(word.style.whiteSpace).not.toBe("nowrap");
  });

  it("marks the chosen profile value with more than colour", async () => {
    await click(container.querySelector('button[aria-label="Profil"]'));
    expect(capitals()).toEqual([]);
    expect(button("A1/A2").classList.contains("home-choice")).toBe(true);
    expect(container.querySelectorAll('.home-choice[aria-pressed="true"]').length).toBeGreaterThan(0);
  });
});
