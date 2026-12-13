import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const togglePush = vi.fn();
vi.mock("../hooks/usePushSubscription.js", () => ({
  usePushSubscription: () => ({ enabled: false, loading: false, supported: true, error: "", toggle: togglePush }),
  syncPushSubscription: () => {},
  sendTestPush: async () => "",
}));
vi.mock("../components/Tutor/Tutor.jsx", () => ({ default: () => null, TutorAnimated: () => null }));

const { UserProfileModal } = await import("./HomeScreen.jsx");
const { handleBackPress } = await import("../components/frame/backGuard.js");

const tutorPrefs = { tutorPersona: "henri", tutorName: "Henri", tutorVisibility: "all" };
let root, container, onClose, onSave, onChangeTutor;

beforeEach(async () => {
  localStorage.clear();
  onClose = vi.fn();
  onSave = vi.fn();
  onChangeTutor = vi.fn();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(
    <UserProfileModal onClose={onClose} onSave={onSave} tutorPrefs={tutorPrefs} onChangeTutor={onChangeTutor} onToggleTutorVisibility={() => {}} />
  ));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const click = (el) => act(async () => el.click());
const escape = () => act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
const back = () => act(async () => { handleBackPress(); });
const button = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent === text);
const toggle = (label) => click(container.querySelector(`button[aria-label="${label}"]`));
const confirmShown = () => !!container.querySelector("[role=alertdialog]");

describe("profile sheet", () => {
  it("closes at once when nothing changed", async () => {
    await back();
    expect(onClose).toHaveBeenCalled();
    expect(confirmShown()).toBe(false);
  });

  it("does not count push and tutor visibility as unsaved changes", async () => {
    await toggle("Daglig øvelsespåminnelse");
    await toggle("Vis læreren");
    expect(togglePush).toHaveBeenCalled();
    await escape();
    expect(confirmShown()).toBe(false);
    expect(onClose).toHaveBeenCalled();
  });

  it("is clean again when a change is undone", async () => {
    await toggle("Huskehjelp (prøve)");
    await toggle("Huskehjelp (prøve)");
    await click(button("B1"));
    await click(button("A1/A2"));
    await escape();
    expect(confirmShown()).toBe(false);
  });

  it("asks before throwing away changes", async () => {
    await click(button("B1"));
    await back();
    expect(confirmShown()).toBe(true);
    await back();
    expect(confirmShown()).toBe(false);
    await escape();
    expect(confirmShown()).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    await click(button("Forkast"));
    expect(onClose).toHaveBeenCalled();
  });

  it("saves without asking", async () => {
    await click(button("B1"));
    await click(button("Lagre profil"));
    expect(confirmShown()).toBe(false);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ level: "B1" }));
  });

  it("asks before changing tutor with unsaved changes", async () => {
    await click(button("B1"));
    await click(button("Endre →"));
    expect(onChangeTutor).not.toHaveBeenCalled();
    await click(button("Forkast"));
    expect(onChangeTutor).toHaveBeenCalled();
  });
});
