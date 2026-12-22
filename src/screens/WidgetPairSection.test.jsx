import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const syncPush = vi.fn();
vi.mock("../hooks/usePushSubscription.js", () => ({
  usePushSubscription: () => ({ enabled: false, loading: false, supported: true, error: "", toggle: () => {} }),
  syncPushSubscription: () => syncPush(),
  sendTestPush: async () => "",
}));
vi.mock("../components/Tutor/Tutor.jsx", () => ({ default: () => null, TutorAnimated: () => null }));

const { WidgetPairSection } = await import("./HomeScreen.jsx");
const { getOrCreateWidgetUUID } = await import("../utils.jsx");
const { addWidgetLink, loadWidgetLinks, setWidgetSync } = await import("../widget-link.js");

const widget = "e".repeat(24);
let root, container, calls, answer, synced;

beforeEach(async () => {
  localStorage.clear();
  calls = [];
  synced = [];
  answer = () => new Response(JSON.stringify({ ok: true }), { status: 200 });
  vi.stubGlobal("fetch", vi.fn(async (url, init) => { calls.push({ url: String(url), body: JSON.parse(init.body) }); return answer(); }));
  setWidgetSync(() => synced.push(getOrCreateWidgetUUID()));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(<WidgetPairSection />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  setWidgetSync(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const button = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent === text);
const click = (el) => act(async () => el.click());
const status = () => container.querySelector("[role=status]").textContent;

describe("Koble fra alle widgeter", () => {
  it("asks first, and does nothing on Avbryt", async () => {
    const before = getOrCreateWidgetUUID();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await click(button("Koble fra alle widgeter"));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0][0]).toMatch(/^Koble fra alle widgeter\?/);
    expect(calls).toEqual([]);
    expect(getOrCreateWidgetUUID()).toBe(before);
  });

  it("has the Worker forget the app, then goes on under a new id", async () => {
    const before = getOrCreateWidgetUUID();
    addWidgetLink(widget);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await click(button("Koble fra alle widgeter"));

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toMatch(/\/widget\/pair$/);
    expect(calls[0].body).toEqual({ uuid: before, forget: true, widgets: [widget] });
    const after = getOrCreateWidgetUUID();
    expect(after).toMatch(/^[a-f0-9]{24}$/);
    expect(after).not.toBe(before);
    expect(loadWidgetLinks()).toEqual([]);
    // The new id gets its data at once, and the reminders follow it.
    expect(synced).toEqual([after]);
    expect(syncPush).toHaveBeenCalled();
    expect(status()).toMatch(/Alle widgeter er koblet fra/);
    expect(button("Koble widget").disabled).toBe(false);
  });

  it("keeps the old id when the Worker cannot be reached", async () => {
    const before = getOrCreateWidgetUUID();
    addWidgetLink(widget);
    answer = () => new Response("{}", { status: 503 });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await click(button("Koble fra alle widgeter"));
    expect(getOrCreateWidgetUUID()).toBe(before);
    expect(loadWidgetLinks()).toEqual([widget]);
    expect(synced).toEqual([]);
    expect(status()).toBe("Fikk ikke kontakt. Prøv igjen.");
  });

  it("says that the phone needs a device key, instead of asking again and again", async () => {
    answer = () => new Response(JSON.stringify({ error: "Device key required", code: "device_key_required" }), { status: 401 });
    const button = [...container.querySelectorAll("button")].find((b) => b.textContent.includes("Koble widget"));
    await act(async () => button.click());
    expect(container.textContent).toContain("Telefonen er ikke koblet til. Koble til under Brukerprofil.");
    expect(button.disabled).toBe(false);
  });
});
