// Regression tests for the round 2 review fixes in cloudflare-worker.js.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { createECDH } from "node:crypto";
import worker, { resetMemoryLimits, clientKey, handlePushTest } from "./cloudflare-worker.js";

const ORIGIN = "https://peterhegg.github.io";
const P256DH = "BDUfFdbi9y40ULLhxkMYE654XNOd1fz3yuq1cAqvzG9B2wnkXsPcU2dfKaW3QhMXQJbrvyO8jTETXv73YBlHJeI";
const AUTH = "-N3nTOVptAeRGngMtZZirw";

// KV with list metadata, like the real one.
function makeKV() {
  const m = new Map();
  const meta = new Map();
  return {
    get: async (k) => (m.has(k) ? m.get(k) : null),
    put: async (k, v, o) => { m.set(k, v); meta.set(k, o?.metadata); (makeKV.puts ||= []).push([k, o]); },
    delete: async (k) => { m.delete(k); meta.delete(k); },
    list: async ({ prefix = "", limit = 1000 } = {}) => ({
      keys: [...m.keys()].filter(k => k.startsWith(prefix)).slice(0, limit).map(name => ({ name, metadata: meta.get(name) })),
      list_complete: true,
    }),
    _m: m, _meta: meta,
  };
}

const ctx = { waitUntil: (p) => p };
const makeEnv = (kv = makeKV()) => ({ CLIENT_TOKEN: "tok", ANTHROPIC_API_KEY: "key", RATE_LIMIT_KV: kv });
const post = (path, body, headers = {}) => new Request(`https://w.example${path}`, {
  method: "POST",
  headers: { Origin: ORIGIN, "X-App-Token": "tok", "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});
const answer = (text) => new Response(JSON.stringify({ content: [{ type: "text", text }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200 });

let upstream;
beforeEach(() => {
  resetMemoryLimits();
  makeKV.puts = [];
  upstream = vi.fn(async () => answer(JSON.stringify({ reply: "Hallo!", correction: null })));
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe("clientKey", () => {
  it("gives IPv4-mapped addresses their IPv4 key and loopback its own", () => {
    expect(clientKey("::ffff:203.0.113.5")).toBe("203.0.113.5");
    expect(clientKey("::FFFF:198.51.100.7")).toBe("198.51.100.7");
    expect(clientKey("::1")).toBe("::1");
    expect(clientKey("::ffff:203.0.113.5")).not.toBe(clientKey("::ffff:198.51.100.7"));
  });
});

describe("/voice plain text", () => {
  it("accepts a plain reply that starts with a bracket", async () => {
    upstream.mockResolvedValue(answer("[Pierre] Bonjour !"));
    const res = await worker.fetch(post("/voice", { userMessage: "salut" }), makeEnv(), ctx);
    expect(res.status).toBe(200);
    expect((await res.json()).reply).toBe("[Pierre] Bonjour !");
  });
  it("still refuses a cut-off JSON reply", async () => {
    upstream.mockResolvedValue(answer('{"reply": "Bonjour, comment'));
    const res = await worker.fetch(post("/voice", { userMessage: "salut" }), makeEnv(), ctx);
    expect(res.status).toBe(502);
  });
});

describe("Anthropic status mapping", () => {
  const ask = () => worker.fetch(post("/", { messages: [{ role: "user", content: "hi" }] }), makeEnv(), ctx);
  it.each([401, 403, 429])("maps upstream %i to 502", async (status) => {
    upstream.mockResolvedValue(new Response(JSON.stringify({ error: { message: "x" } }), { status }));
    expect((await ask()).status).toBe(502);
  });
  it("keeps other 4xx validation errors", async () => {
    upstream.mockResolvedValue(new Response(JSON.stringify({ error: { message: "bad" } }), { status: 400 }));
    expect((await ask()).status).toBe(400);
  });
});

describe("upstream body cap", () => {
  it("refuses a reply larger than the cap instead of buffering it", async () => {
    upstream.mockResolvedValue(new Response("x".repeat(1_100_000), { status: 200 }));
    const res = await worker.fetch(post("/", { messages: [{ role: "user", content: "hi" }] }), makeEnv(), ctx);
    expect(res.status).toBe(502);
  });
});

describe("push subscriptions", () => {
  const sub = (n, keys = { p256dh: P256DH, auth: AUTH }) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys });
  const subscribe = (body, i = 0) => worker.fetch(post("/push/subscribe", body, { "CF-Connecting-IP": `7.7.${i}.1` }), env, ctx);
  let env;
  beforeEach(() => { env = makeEnv(makeKV()); });

  it("rejects keys that are not a P-256 point and a 16 byte secret", async () => {
    expect((await subscribe(sub(1, { p256dh: "AAAA", auth: AUTH }))).status).toBe(400);
    expect((await subscribe(sub(2, { p256dh: P256DH, auth: "AAAA" }))).status).toBe(400);
    expect((await subscribe(sub(3, { p256dh: "A".repeat(87), auth: AUTH }))).status).toBe(400); // 65 bytes, not a curve point
    expect((await subscribe(sub(4))).status).toBe(200);
  });

  it("at the cap the oldest subscription is removed, not the newest", async () => {
    for (let i = 0; i < 20; i++) expect((await subscribe(sub(i), i)).status).toBe(200);
    // Age them: sub 5 is the oldest, the rest are newer.
    let at = 1_000_000;
    for (const k of env.RATE_LIMIT_KV._m.keys()) env.RATE_LIMIT_KV._meta.set(k, { at: at += 10 });
    const oldest = [...env.RATE_LIMIT_KV._m.keys()][5];
    env.RATE_LIMIT_KV._meta.set(oldest, { at: 1 });
    expect((await subscribe(sub(99), 99)).status).toBe(200);
    const keys = [...env.RATE_LIMIT_KV._m.keys()];
    expect(keys).toHaveLength(20);
    expect(keys).not.toContain(oldest);
  });

  it("does not store a subscription when the list cannot be read", async () => {
    env.RATE_LIMIT_KV.list = async () => { throw new Error("down"); };
    expect((await subscribe(sub(1))).status).toBe(503);
    expect(env.RATE_LIMIT_KV._m.size).toBe(0);
  });

  it("does not follow redirects when sending a push", async () => {
    const kv = makeKV(), e = { ...makeEnv(kv) };
    const k = createECDH("prime256v1"); k.generateKeys();
    e.VAPID_PUBLIC_KEY = k.getPublicKey().toString("base64url");
    e.VAPID_PRIVATE_KEY = k.getPrivateKey().toString("base64url");
    const endpoint = "https://fcm.googleapis.com/fcm/send/abc";
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)));
    const key = `push:sub:${btoa(String.fromCharCode(...hash)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "")}`;
    await kv.put(key, JSON.stringify({ endpoint, keys: { p256dh: P256DH, auth: AUTH } }));
    upstream.mockResolvedValue(new Response(null, { status: 201 }));
    await handlePushTest({ endpoint }, e, {});
    expect(upstream).toHaveBeenCalled();
    expect(upstream.mock.calls[0][1].redirect).toBe("manual");
  });
});

describe("widget owner post", () => {
  const [mine, widgetId] = ["a".repeat(24), "c".repeat(24)];
  it("is renewed by every sync of the app that owns it", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    await worker.fetch(post("/widget/sync", { uuid: mine, streak: 1, link: widgetId }), env, ctx);
    makeKV.puts.length = 0;
    await worker.fetch(post("/widget/sync", { uuid: mine, streak: 2, widgets: [widgetId] }), env, ctx);
    const renewal = makeKV.puts.find(([k]) => k === `widget:${widgetId}`);
    expect(renewal?.[1].expirationTtl).toBeGreaterThan(60 * 60 * 24 * 300);
    expect(JSON.parse(kv._m.get(`widget:${widgetId}`))).toEqual({ owner: mine });
  });
  it("is not renewed by an app that does not own it", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    await worker.fetch(post("/widget/sync", { uuid: "b".repeat(24), streak: 1, link: widgetId }), env, ctx);
    makeKV.puts.length = 0;
    await worker.fetch(post("/widget/sync", { uuid: mine, streak: 2, widgets: [widgetId] }), env, ctx);
    expect(makeKV.puts.find(([k]) => k === `widget:${widgetId}`)).toBeUndefined();
  });
});

describe("limits shared with the client", () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  const num = (src, name) => Number(new RegExp(`${name}\\s*=\\s*(\\d+)`).exec(src)?.[1]);
  it("DEFAULT_DAILY_GOAL is the same in the Worker and the app", () => {
    const w = num(read("./cloudflare-worker.js"), "DEFAULT_DAILY_GOAL");
    expect(w).toBeGreaterThan(0);
    expect(w).toBe(num(read("./src/constants.js"), "DEFAULT_DAILY_GOAL"));
  });
  it("PROXY_LIMITS in the app match what the Worker keeps", () => {
    const src = read("./cloudflare-worker.js");
    const api = read("./src/api.js");
    const m = /PROXY_LIMITS = \{ messages: (\d+), content: (\d+), system: (\d+) \}/.exec(api);
    expect(m.slice(1).map(Number)).toEqual([num(src, "MAX_MESSAGES"), num(src, "MAX_CONTENT_LENGTH"), num(src, "MAX_SYSTEM_LENGTH")]);
  });
});

describe("Azure usage", () => {
  const wav = (seconds) => {
    const dataBytes = Math.round(seconds * 16000) * 2;
    const buf = new Uint8Array(44 + dataBytes);
    const v = new DataView(buf.buffer);
    const tag = (o, s) => [...s].forEach((c, i) => { buf[o + i] = c.charCodeAt(0); });
    tag(0, "RIFF"); v.setUint32(4, 36 + dataBytes, true); tag(8, "WAVE");
    tag(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    tag(36, "data"); v.setUint32(40, dataBytes, true);
    let bin = "";
    for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
    return btoa(bin);
  };
  const OK = { RecognitionStatus: "Success", NBest: [{ PronScore: 70, AccuracyScore: 70, Words: [{ Word: "bonjour", AccuracyScore: 70, ErrorType: "None" }] }] };
  it("counts the retry after a 5xx as a second call", async () => {
    const kv = makeKV();
    const env = { ...makeEnv(kv), AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "westeurope" };
    const azure = vi.fn()
      .mockResolvedValueOnce(new Response("boom", { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(OK), { status: 200 }));
    vi.stubGlobal("fetch", vi.fn((url, init) => (String(url).includes("stt.speech") ? azure(url, init) : upstream(url, init))));
    const res = await worker.fetch(post("/pronounce", { referenceText: "bonjour", audio: wav(1.5) }), env, ctx);
    expect(res.status).toBe(200);
    expect(azure).toHaveBeenCalledTimes(2);
    const usage = await (await worker.fetch(post("/pronounce/usage", {}), env, ctx)).json();
    expect(usage.today.calls).toBe(2);
  });
});
