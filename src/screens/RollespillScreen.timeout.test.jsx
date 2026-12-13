// A request the proxy gives up on must end in the error state, not load forever.
// api.js is the real one here: its timeout is what is being tested.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import RollespillScreen from "./RollespillScreen.jsx";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const TIMEOUT_MS = 45000;
const reply = (body) => ({ ok: true, json: async () => ({ content: [{ type: "text", text: JSON.stringify(body) }] }) });
const greeting = () => Promise.resolve(reply({ reply_fr: "Bonjour !", reply_no: "hei", options: [{ fr: "Un café.", no: "En kaffe." }], done: false }));
// Never answers; rejects like the browser's fetch when its signal is aborted.
const silence = (_, { signal }) => new Promise((_resolve, reject) => {
  signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
});

let root, container, fetchMock;
beforeEach(async () => {
  vi.useFakeTimers();
  localStorage.clear();
  fetchMock = vi.fn(silence);
  vi.stubGlobal("fetch", fetchMock);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<RollespillScreen words={[]} onBack={() => {}} speak={() => {}} screen="rollespill" onNav={() => {}} />);
  });
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const button = (label) => [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
const click = (label) => act(async () => { button(label).click(); });
const wait = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe("RollespillScreen timeout", () => {
  it("shows the error with retry and a way out when the first line never comes", async () => {
    await click("På kafeen");
    await wait(TIMEOUT_MS);
    expect(container.textContent).toContain("Kunne ikke koble til");
    expect(button("Velg scenario")).toBeTruthy();
    fetchMock.mockImplementation(greeting);
    await click("Prøv igjen");
    expect(container.textContent).toContain("Bonjour !");
  });

  it("shows the failed turn and resends it when a reply never comes", async () => {
    fetchMock.mockImplementationOnce(greeting);
    await click("På kafeen");
    await click("En kaffe.");
    await wait(TIMEOUT_MS);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Fikk ikke svar");
    expect(button("Avslutt")).toBeTruthy();
    fetchMock.mockImplementation(greeting);
    await click("Prøv igjen");
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent).toContain("2/6");
  });

  it("stays quiet when the player leaves while loading", async () => {
    await click("På kafeen");
    await act(async () => root.render(null));
    await wait(TIMEOUT_MS);
    expect(container.textContent).toBe("");
  });
});
