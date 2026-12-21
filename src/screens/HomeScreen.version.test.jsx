import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../components/Tutor/Tutor.jsx", () => ({ default: () => null, TutorAnimated: () => null }));
vi.mock("../build-info.js", () => ({ BUILD_LABEL: "Versjon 21.12. kl. 13:05" }));

const { default: HomeScreen } = await import("./HomeScreen.jsx");
const { canReloadNow } = await import("../sw-update.js");

let root, container;
beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<HomeScreen words={[]} grammarWords={[]} streak={0} onStart={() => {}} onNav={() => {}} />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete document.visibilityState;
});

describe("home screen and updates", () => {
  it("shows which version is running, inside the scrolling page", () => {
    const label = [...container.querySelectorAll(".home-screen div")].find((el) => el.textContent === "Versjon 21.12. kl. 13:05");
    expect(label).toBeTruthy();
  });

  it("is marked as the home screen, so an idle one can reload for a new build", () => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    expect(container.querySelector("[data-home-screen]")).not.toBeNull();
    expect(canReloadNow(document)).toBe(true);
  });
});
