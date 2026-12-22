// The Worker's gate: personal device keys, and the old token until there is one.
import { randomBytes } from "node:crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import worker, { resetMemoryLimits } from "./cloudflare-worker.js";

const ORIGIN = "https://peterhegg.github.io";
const newKey = () => randomBytes(32).toString("base64url");
const PHONE = newKey();
const TABLET = newKey();
const LEGACY = "old-shared-token";

function makeKV() {
  const m = new Map();
  return {
    get: async (k) => m.get(k) ?? null,
    put: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
    list: async () => ({ keys: [], list_complete: true }),
    _m: m,
  };
}
let kv, legacyOnly, withKeys, upstream;
beforeEach(() => {
  resetMemoryLimits();
  kv = makeKV();
  const base = { ANTHROPIC_API_KEY: "key", RATE_LIMIT_KV: kv };
  legacyOnly = { ...base, CLIENT_TOKEN: LEGACY };
  withKeys = { ...legacyOnly, DEVICE_KEY_TELEFON: PHONE, DEVICE_KEY_NETTBRETT: TABLET };
  upstream = vi.fn(async () => Response.json({ content: [{ type: "text", text: "{}" }], usage: {} }));
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const send = (env, token, { path = "/device-key", method = "POST", body = "{}", headers = {} } = {}) =>
  worker.fetch(new Request(`https://w.example${path}`, {
    method,
    body: method === "POST" ? body : undefined,
    headers: { Origin: ORIGIN, "Content-Type": "application/json", ...(token == null ? {} : { "X-App-Token": token }), ...headers },
  }), env, { waitUntil() {} });
const call = async (...args) => {
  const res = await send(...args);
  return { status: res.status, headers: res.headers, body: await res.json().catch(() => null) };
};
const ROUTES = ["", "/voice", "/pronounce", "/pronounce/usage", "/pronounce/coach", "/tts", "/push/subscribe", "/push/test", "/push/unsubscribe", "/widget/sync", "/widget/pair"];

describe("device keys", () => {
  it("lets the old token in as before while there is no device key", async () => {
    expect((await call(legacyOnly, LEGACY, { path: "/pronounce/usage" })).status).toBe(200);
    expect(await call(legacyOnly, LEGACY)).toMatchObject({ status: 200, body: { deviceKeys: true, valid: false } });
    for (const wrong of [null, "", "x", LEGACY + "x", newKey()]) {
      expect(await call(legacyOnly, wrong, { path: "/pronounce/usage" })).toMatchObject({ status: 401, body: { code: "device_key_required" } });
    }
  });

  it("lets each device key in, and no longer the old token, on every route", async () => {
    for (const path of ROUTES) {
      resetMemoryLimits();
      for (const wrong of [null, "", LEGACY, PHONE.slice(1), PHONE + "A", newKey(), "undefined"]) {
        const { status, body, headers } = await call(withKeys, wrong, { path });
        expect([path, status]).toEqual([path, 401]);
        expect(body).toEqual({ error: "Device key required", code: "device_key_required" });
        expect(headers.get("Cache-Control")).toBe("no-store");
        expect(headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
      }
    }
    expect(upstream).not.toHaveBeenCalled();
    expect(kv._m.size).toBe(0); // a flood of refused calls must not use up the KV quota

    for (const key of [PHONE, TABLET]) {
      expect((await call(withKeys, key, { path: "/pronounce/usage" })).status).toBe(200);
      expect((await call(withKeys, key)).body).toEqual({ deviceKeys: true, valid: true });
    }
  });

  it("still checks the origin of a good key, and needs no key for the preflight", async () => {
    for (const Origin of ["https://evil.example", ""]) {
      expect((await send(withKeys, PHONE, { path: "/voice", headers: { Origin } })).status).toBe(403);
    }
    const preflight = await send(withKeys, null, { method: "OPTIONS", path: "/voice" });
    expect(preflight.status).toBe(200);
    expect(preflight.headers.get("Access-Control-Allow-Headers")).toMatch(/X-App-Token/);
  });

  it("closes the door for a malformed or empty key instead of keeping the old token", async () => {
    for (const bad of ["", "short", PHONE + "="]) {
      const env = { ...legacyOnly, DEVICE_KEY_TELEFON: bad };
      for (const token of [bad, LEGACY, null]) expect((await call(env, token)).status).toBe(401);
    }
  });

  it("lets nobody in without any secret", async () => {
    for (const token of [null, "", "undefined", "null"]) expect((await call({ RATE_LIMIT_KV: kv }, token)).status).toBe(401);
  });

  it("tells anyone that it knows device keys, and limits failed tries per IP, not good keys", async () => {
    const from = (ip) => ({ headers: { "CF-Connecting-IP": ip } });
    expect((await call(withKeys, null, from("1.2.3.4"))).body).toEqual({ error: "Device key required", code: "device_key_required", deviceKeys: true, valid: false });
    let refused = 1;
    while (refused < 100 && (await call(withKeys, newKey(), from("1.2.3.4"))).status === 401) refused++;
    expect(refused).toBe(20);
    expect(await call(withKeys, newKey(), from("1.2.3.4"))).toMatchObject({ status: 429, body: { code: "rate_limited" } });
    expect((await call(withKeys, PHONE, from("1.2.3.4"))).status).toBe(200);
    expect((await call(withKeys, newKey(), from("5.6.7.8"))).status).toBe(401);
  });

  it("compares every key, also after a match", async () => {
    const compare = vi.spyOn(crypto.subtle, "timingSafeEqual");
    for (const token of [PHONE, TABLET, newKey()]) {
      compare.mockClear();
      await call(withKeys, token);
      expect(compare).toHaveBeenCalledTimes(2);
      for (const [a, b] of compare.mock.calls) expect([a.byteLength, b.byteLength]).toEqual([32, 32]);
    }
  });

  it("puts no key in the log or in an answer", async () => {
    const lines = [];
    for (const level of ["log", "warn", "error", "info", "debug"]) vi.spyOn(console, level).mockImplementation((...a) => lines.push(a.join(" ")));
    const wrong = newKey();
    for (const token of [PHONE, wrong]) {
      for (const path of ["/device-key", "/voice", "/nowhere"]) lines.push(JSON.stringify((await call(withKeys, token, { path })).body));
    }
    for (const key of [PHONE, TABLET, wrong, LEGACY]) expect(lines.some((l) => l.includes(key))).toBe(false);
  });

  it("keeps the widget's own request public", async () => {
    const id = "a".repeat(24);
    const get = () => worker.fetch(new Request(`https://w.example/widget/${id}`), withKeys, { waitUntil() {} });
    expect(await (await get()).json()).toEqual({ waiting: true });
    expect((await send(withKeys, PHONE, { path: "/widget/sync", body: JSON.stringify({ uuid: id, streak: 7 }) })).status).toBe(200);
    expect((await (await get()).json()).streak).toBe(7);
  });
});
