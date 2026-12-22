import React, { act } from "react";
import { randomBytes } from "node:crypto";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import DeviceKeySettings from "./DeviceKeySettings.jsx";
import DeviceKeyHost from "./DeviceKeyHost.jsx";
import { getDeviceKey, saveDeviceKey, removeDeviceKey } from "./deviceKey.js";
import { closeKeyView, reportKeyRequired } from "./keyRequired.js";
import { handleBackPress } from "../components/frame/backGuard.js";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const newKey = () => randomBytes(32).toString("base64url");

let root, container, good, fetch;
beforeEach(() => {
  removeDeviceKey();
  localStorage.clear();
  good = new Set();
  fetch = vi.fn(async (url, init) => {
    const valid = good.has(init.headers["X-App-Token"]);
    return Response.json({ deviceKeys: true, valid }, { status: valid ? 200 : 401 });
  });
  vi.stubGlobal("fetch", fetch);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => { closeKeyView(); root.unmount(); });
  container.remove();
  delete window.BarcodeDetector;
  delete navigator.mediaDevices;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const wait = (ms = 20) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const show = async (el) => { await act(async () => root.render(el)); await wait(); };
const text = () => document.body.textContent;
const button = (label) => [...document.querySelectorAll("button")].find((b) => b.textContent === label);
const press = async (label) => { await act(async () => button(label).click()); await wait(); };
const paste = async (value) => {
  const input = document.querySelector("#device-key");
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await press("Koble til med lenken");
};

describe("connection card", () => {
  it("connects with a pasted link, and shows no scan button without a scanner", async () => {
    const key = newKey();
    good.add(key);
    await show(<DeviceKeySettings />);
    expect(text()).toContain("Ikke koblet til");
    expect(fetch).not.toHaveBeenCalled();
    expect(button("Skann koblingskode")).toBeUndefined();
    await paste(`https://peterhegg.github.io/fransk-app/#koble=${key}`);
    expect(getDeviceKey()).toBe(key);
    expect(text()).toContain("✓ Koblet til");
    expect(document.documentElement.outerHTML).not.toContain(key);
  });

  it("stores nothing that is refused or is no key", async () => {
    await show(<DeviceKeySettings />);
    await paste("hei");
    expect(text()).toContain("Dette er ikke en koblingskode.");
    await paste(newKey());
    expect(text()).toContain("Koden ble ikke godtatt.");
    expect(getDeviceKey()).toBeNull();
  });

  it("asks before it replaces a key", async () => {
    const [old, next] = [newKey(), newKey()];
    good.add(old).add(next);
    saveDeviceKey(old);
    await show(<DeviceKeySettings />);
    await press("Bytt nøkkel");
    await paste(next);
    expect(text()).toContain("Telefonen har en nøkkel fra før.");
    await press("Behold den gamle");
    expect(getDeviceKey()).toBe(old);
    await paste(next);
    await press("Bytt nøkkel");
    expect(getDeviceKey()).toBe(next);
  });

  it("says when the stored key is no longer good, and removes it when asked twice", async () => {
    saveDeviceKey(newKey());
    await show(<DeviceKeySettings />);
    expect(text()).toContain("Ikke koblet til");
    expect(text()).toContain("godtas ikke lenger");
    await press("Fjern nøkkelen fra denne telefonen");
    expect(getDeviceKey()).not.toBeNull();
    await press("Fjern nøkkelen");
    expect(getDeviceKey()).toBeNull();
  });

  it("scans the code with the camera only, and turns the camera off again", async () => {
    const key = newKey();
    good.add(key);
    const track = { stop: vi.fn(), addEventListener() {} };
    const getUserMedia = vi.fn(async () => ({ getTracks: () => [track], getVideoTracks: () => [track] }));
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
    const seen = [[], [{ rawValue: "https://example.com" }], [{ rawValue: `https://a.example/#koble=${key}` }]];
    window.BarcodeDetector = class {
      static getSupportedFormats = async () => ["qr_code"];
      detect = async () => seen.shift() ?? [];
    };
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
    await show(<DeviceKeySettings />);
    await press("Skann koblingskode");
    expect(getUserMedia.mock.calls[0][0].audio).toBe(false);
    await wait(250);
    expect(text()).toContain("Dette er ikke en koblingskode.");
    await wait(300);
    expect(getDeviceKey()).toBe(key);
    expect(track.stop).toHaveBeenCalled();
    expect(document.querySelector("video")).toBeNull();
  });
});

describe("on top of the app", () => {
  it("shows one message, leads to the settings, and closes with the back button", async () => {
    await show(<DeviceKeyHost />);
    expect(text()).toBe("");
    await act(async () => { reportKeyRequired(); reportKeyRequired(); });
    expect(document.querySelectorAll("[role=alert]")).toHaveLength(1);
    await press("Koble til");
    expect(document.querySelector("[role=dialog] #device-key")).not.toBeNull();
    let handled;
    await act(async () => { handled = handleBackPress(); });
    expect(handled).toBe(true);
    expect(text()).toBe("");
    expect(handleBackPress()).toBe(false);
  });

  it("takes a pairing link opened while the app runs, also under StrictMode", async () => {
    const key = newKey();
    good.add(key);
    await show(<React.StrictMode><DeviceKeyHost /></React.StrictMode>);
    await act(async () => {
      window.history.replaceState(null, "", `/#koble=${key}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await wait();
    expect(getDeviceKey()).toBe(key);
    expect(text()).toContain("Denne nettleseren er koblet til.");
    expect(text()).toContain("Har du appen på hjemskjermen?");
    expect(window.location.hash).toBe("#nav");
    await press("Lukk");
    expect(text()).toBe("");
  });
});
