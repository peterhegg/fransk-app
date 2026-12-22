import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { keyFromHash, keyFromText, pairingLink } from "./deviceKeyFormat.js";

const newKey = () => randomBytes(32).toString("base64url");
const KEY = newKey();
const LEGACY = "legacy-test-token"; // vitest.config.js
const refused = () => Response.json({ error: "Device key required", code: "device_key_required" }, { status: 401 });

let m; // fresh modules: they remember a refused key and a closed notice
let fetch;
beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  fetch = vi.fn(async () => Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetch);
  m = { ...(await import("./deviceKey.js")), ...(await import("./workerPost.js")), ...(await import("./keyRequired.js")), ...(await import("../api.js")) };
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });
const sent = (i = 0) => fetch.mock.calls[i][1].headers["X-App-Token"];

describe("format", () => {
  it("takes the key from the link or alone, and nothing that is not exactly one key", () => {
    const link = pairingLink("https://peterhegg.github.io/fransk-app/", KEY);
    expect([link, ` ${KEY}\n`].map(keyFromText)).toEqual([KEY, KEY]);
    for (const bad of [null, "", "x", KEY + "A", KEY.slice(1), `javascript:x#koble=${KEY}`, `https://a.example/?koble=${KEY}`, `${link}&x=1`]) expect(keyFromText(bad)).toBeNull();
    for (const bad of ["", "#nav", `#widget=${KEY}`, "#koble=", `#koble=${KEY}%20`]) expect(keyFromHash(bad)).toBeNull();
  });
});

describe("storage", () => {
  it("saves, reads and removes a whole key only", () => {
    expect(m.saveDeviceKey("short")).toBe(false);
    expect(m.saveDeviceKey(KEY)).toBe(true);
    expect(m.getDeviceKey()).toBe(KEY);
    m.removeDeviceKey();
    expect(m.getDeviceKey()).toBeNull();
    localStorage.setItem("sprakappen-device-key", "half");
    expect(m.getDeviceKey()).toBeNull();
  });

  it("does not call full storage a success", () => {
    vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(m.saveDeviceKey(KEY)).toBe(false);
  });

  it("is the same key after a switch of language", async () => {
    m.saveDeviceKey(KEY);
    const real = window.localStorage;
    real.setItem("sprakappen-lang", "de-CH");
    vi.resetModules();
    try {
      await import("../storage-namespace.js");
      window.localStorage.setItem("fransk-streak", "3");
      expect(real.getItem("de-CH:fransk-streak")).toBe("3"); // the switch is real
      expect((await import("./deviceKey.js")).getDeviceKey()).toBe(KEY);
      expect(real.getItem("de-CH:sprakappen-device-key")).toBeNull();
    } finally {
      Object.defineProperty(window, "localStorage", { value: real, configurable: true, writable: true });
    }
  });
});

describe("calls to the Worker", () => {
  it("send the old token without a key, and only the key with one, never in the address", async () => {
    await m.proxyFetch({ messages: [] }, { path: "/tts" });
    m.saveDeviceKey(KEY);
    await m.proxyFetch({ messages: [] }, { path: "/tts" });
    expect([sent(0), sent(1)]).toEqual([LEGACY, KEY]);
    for (const [url, init] of fetch.mock.calls) {
      expect(url).toBe("https://worker.test/tts");
      expect(init.body).not.toContain(KEY);
    }
  });

  it("ask nobody when there is neither key nor token, and show the message", async () => {
    vi.stubEnv("VITE_APP_TOKEN", "");
    const res = await m.workerPost("/tts", {});
    expect(fetch).not.toHaveBeenCalled();
    expect(res.status).toBe(401);
    expect(m.apiErrorText(await res.json(), 401)).toBe(m.KEY_REQUIRED_TEXT);
    expect(m.keyView.get()).toBe("notice");
  });

  it("do not send a refused key again at once, but send a new one", async () => {
    fetch.mockImplementation(async () => refused());
    m.saveDeviceKey(KEY);
    for (let i = 0; i < 5; i++) expect((await (await m.workerPost("", {})).json()).code).toBe("device_key_required");
    expect(fetch).toHaveBeenCalledTimes(1);
    const next = newKey();
    m.saveDeviceKey(next);
    expect(m.keyView.get()).toBeNull();
    await m.workerPost("", {});
    expect(sent(1)).toBe(next);
  });

  it("show the message once for calls nobody asked for, and again for the user's own", async () => {
    fetch.mockImplementation(async () => refused());
    await m.workerPost("/widget/sync", {}, { background: true });
    expect(m.keyView.get()).toBe("notice");
    m.closeKeyView();
    await m.workerPost("/widget/sync", {}, { background: true });
    expect(m.keyView.get()).toBeNull();
    await m.workerPost("", {});
    expect(m.keyView.get()).toBe("notice");
  });

  it("leave other errors alone", async () => {
    fetch.mockImplementation(async () => Response.json({ error: "Too Many Requests", code: "rate_limited" }, { status: 429 }));
    expect((await m.workerPost("", {})).status).toBe(429);
    fetch.mockRejectedValue(new TypeError("offline"));
    await expect(m.workerPost("", {})).rejects.toThrow("offline");
    expect(m.keyView.get()).toBeNull();
  });
});

describe("checking a key", () => {
  it("reads each answer of the Worker", async () => {
    const cases = [
      [() => Response.json({ deviceKeys: true, valid: true }), "valid"],
      [() => Response.json({ deviceKeys: true, valid: false }), "rejected"],
      [() => Response.json({ code: "device_key_required", deviceKeys: true, valid: false }, { status: 401 }), "rejected"],
      [() => Response.json({ error: "Invalid token" }, { status: 403 }), "unsupported"],
      [() => Response.json({}, { status: 429 }), "rate_limited"],
      [() => new Response("oops", { status: 500 }), "other"],
      [() => { throw new TypeError("offline"); }, "network"],
    ];
    for (const [answer, result] of cases) {
      fetch.mockImplementation(async () => answer());
      expect(await m.checkDeviceKey(KEY)).toBe(result);
    }
    expect(fetch.mock.calls.every(([url]) => url === "https://worker.test/device-key")).toBe(true);
    expect(sent()).toBe(KEY);
  });
});

describe("pairing link", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  // First: every import of the module adds its own listeners to the same window.
  it("opened while the app runs, does not count as the back button", async () => {
    const link = await import("./pairingLink.js");
    const back = vi.fn();
    window.addEventListener("popstate", back);
    window.addEventListener("hashchange", back);
    try {
      window.history.replaceState({ fransNav: true }, "", `/#koble=bad`);
      window.dispatchEvent(new PopStateEvent("popstate"));
      window.dispatchEvent(new HashChangeEvent("hashchange", { newURL: `https://x.example/#koble=bad` }));
      expect(back).not.toHaveBeenCalled();
      expect(link.takePairingLink()).toEqual({ key: null });
      expect([window.location.hash, window.history.state]).toEqual(["#nav", { fransNav: true }]);
      window.dispatchEvent(new PopStateEvent("popstate"));
      expect(back).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("popstate", back);
      window.removeEventListener("hashchange", back);
    }
  });

  it("is taken out of the address at once, and handed over one time", async () => {
    window.history.replaceState(null, "", `/fransk-app/?x=1#koble=${KEY}`);
    const link = await import("./pairingLink.js");
    expect(window.location.href).toMatch(/\/fransk-app\/\?x=1$/);
    expect(link.takePairingLink()).toEqual({ key: KEY });
    expect(link.takePairingLink()).toBeNull();
  });

  it("leaves the widget's link and #nav alone", async () => {
    for (const hash of [`#widget=${"a".repeat(24)}`, "#nav"]) {
      window.history.replaceState(null, "", "/" + hash);
      vi.resetModules();
      expect((await import("./pairingLink.js")).takePairingLink()).toBeNull();
      expect(window.location.hash).toBe(hash);
    }
  });

  it("is read before anything else in main.jsx", () => {
    const first = readFileSync("src/main.jsx", "utf8").split("\n").find((line) => line.startsWith("import"));
    expect(first).toContain("./device-key/pairingLink.js");
  });
});
