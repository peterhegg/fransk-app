// Regression tests for the round 1 review fixes in cloudflare-worker.js.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import worker, { resetMemoryLimits, clientKey, normalizeMessages } from "./cloudflare-worker.js";

const ORIGIN = "https://peterhegg.github.io";

function makeKV() {
  const m = new Map();
  return {
    get: async (k) => (m.has(k) ? m.get(k) : null),
    put: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
    list: async ({ prefix = "", limit = 1000 } = {}) => ({
      keys: [...m.keys()].filter(k => k.startsWith(prefix)).slice(0, limit).map(name => ({ name })),
      list_complete: true,
    }),
    _m: m,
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
const sent = (n = 0) => JSON.parse(upstream.mock.calls[n][1].body);

beforeEach(() => {
  resetMemoryLimits();
  upstream = vi.fn(async () => answer(JSON.stringify({ reply: "Hallo!", correction: null })));
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe("message normalization", () => {
  it("drops empty turns and a leading assistant turn", () => {
    expect(normalizeMessages([
      { role: "assistant", content: "a" }, { role: "user", content: "" }, { role: "assistant", content: "b" },
      { role: "user", content: "c" }, { role: "assistant", content: "d" },
    ])).toEqual([{ role: "user", content: "c" }, { role: "assistant", content: "d" }]);
    expect(normalizeMessages([{ role: "assistant", content: "only" }])).toEqual([]);
  });
  it("/voice starts the conversation with a user turn after history is cut", async () => {
    const history = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? "user" : "assistant", content: `m${i}` }));
    await worker.fetch(post("/voice", { userMessage: "salut", history }), makeEnv(), ctx);
    const messages = sent().messages;
    expect(messages[0].role).toBe("user");
    expect(messages.at(-1)).toEqual({ role: "user", content: "salut" });
  });
  it("the general route starts with a user turn too, and refuses a list with none", async () => {
    const messages = Array.from({ length: 21 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `m${i}` }));
    messages.push({ role: "user", content: "last" });
    const res = await worker.fetch(post("/", { messages }), makeEnv(), ctx);
    expect(res.status).toBe(200);
    expect(sent().messages[0].role).toBe("user");
    const none = await worker.fetch(post("/", { messages: [{ role: "assistant", content: "x" }] }), makeEnv(), ctx);
    expect(none.status).toBe(400);
  });
});

describe("max_tokens", () => {
  it.each([0, -5, 1.5, "800", null])("rejects %p", async (value) => {
    const res = await worker.fetch(post("/", { max_tokens: value, messages: [{ role: "user", content: "hi" }] }), makeEnv(), ctx);
    expect(res.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("raises the 800 default to 1000 for Sonnet 5.6 and caps at 3000", async () => {
    await worker.fetch(post("/", { messages: [{ role: "user", content: "hi" }] }), makeEnv(), ctx);
    await worker.fetch(post("/", { max_tokens: 99999, messages: [{ role: "user", content: "hi" }] }), makeEnv(), ctx);
    expect(sent(0).max_tokens).toBe(1000);
    expect(sent(1).max_tokens).toBe(3000);
  });
});

describe("voice reply sanitizing", () => {
  it("keeps a well formed correction and clips its fields", async () => {
    upstream.mockResolvedValueOnce(answer(JSON.stringify({ reply: "Oui", correction: { original: "a", corrected: "b", explanation: "x".repeat(900) } })));
    const data = await (await worker.fetch(post("/voice", { userMessage: "hi" }), makeEnv(), ctx)).json();
    expect(data.correction.original).toBe("a");
    expect(data.correction.explanation).toHaveLength(300);
  });
  it("drops a correction whose parts are not strings", async () => {
    upstream.mockResolvedValueOnce(answer(JSON.stringify({ reply: "Oui", correction: { original: { a: 1 }, corrected: "b", explanation: "c" } })));
    expect((await (await worker.fetch(post("/voice", { userMessage: "hi" }), makeEnv(), ctx)).json()).correction).toBeNull();
  });
  it("answers 502 instead of showing a non-string reply or cut-off JSON", async () => {
    upstream.mockResolvedValueOnce(answer(JSON.stringify({ reply: { x: 1 }, correction: null })));
    expect((await worker.fetch(post("/voice", { userMessage: "hi" }), makeEnv(), ctx)).status).toBe(502);
    upstream.mockResolvedValueOnce(answer('{"reply":"Bonjour, comment all'));
    expect((await worker.fetch(post("/voice", { userMessage: "hi" }), makeEnv(), ctx)).status).toBe(502);
  });
  it("still passes plain text through as the reply", async () => {
    upstream.mockResolvedValueOnce(answer("Bonjour !"));
    expect((await (await worker.fetch(post("/voice", { userMessage: "hi" }), makeEnv(), ctx)).json()).reply).toBe("Bonjour !");
  });
});

describe("Anthropic attempts and errors", () => {
  it("makes at most two calls when the retry after a 502 throws", async () => {
    upstream.mockResolvedValueOnce(new Response("{}", { status: 502 }));
    upstream.mockRejectedValueOnce(new Error("timeout"));
    await worker.fetch(post("/voice", { userMessage: "hi" }), makeEnv(), ctx);
    expect(upstream).toHaveBeenCalledTimes(2);
  });
  it("does not forward Anthropic's 4xx body", async () => {
    upstream.mockResolvedValueOnce(new Response(JSON.stringify({ type: "error", error: { message: "secret detail", request_id: "req_123" } }), { status: 400 }));
    const res = await worker.fetch(post("/", { messages: [{ role: "user", content: "hi" }] }), makeEnv(), ctx);
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(text).not.toContain("secret detail");
    expect(text).not.toContain("req_123");
  });
});

describe("headers and token", () => {
  it("adds Vary: Origin to CORS answers", async () => {
    const res = await worker.fetch(new Request("https://w.example/voice", { method: "OPTIONS", headers: { Origin: ORIGIN } }), makeEnv(), ctx);
    expect(res.headers.get("Vary")).toBe("Origin");
  });
  it("rejects a token that differs in one character, a longer one and an empty one", async () => {
    for (const token of ["toj", "tok2", ""]) {
      expect((await worker.fetch(post("/voice", { userMessage: "hi" }, { "X-App-Token": token }), makeEnv(), ctx)).status).toBe(401);
    }
    expect((await worker.fetch(post("/voice", { userMessage: "hi" }), makeEnv(), ctx)).status).toBe(200);
  });
});

describe("clientKey", () => {
  it("keeps IPv4 and full IPv6 keys, and expands shortened IPv6 before taking the /64", () => {
    expect(clientKey("203.0.113.9")).toBe("203.0.113.9");
    expect(clientKey("2001:db8:1:2:3:4:5:6")).toBe("2001:db8:1:2");
    expect(clientKey("2001:db8::1:2:3:4")).toBe("2001:db8:0:0");
    expect(clientKey("2001:db8:0:0:1:2:3:4")).toBe("2001:db8:0:0");
    expect(clientKey("2001:db8:aaaa::1")).toBe("2001:db8:aaaa:0");
    expect(clientKey("::1")).toBe("::1");
    expect(clientKey("::ffff:192.0.2.1")).toBe("192.0.2.1");
  });
  it("gives the same key to every address inside one /64", () => {
    expect(clientKey("2001:db8:1:2::1")).toBe(clientKey("2001:db8:1:2:ffff:ffff:ffff:ffff"));
  });
  it("falls back instead of throwing on junk", () => {
    expect(() => clientKey("not:an:ip::at::all")).not.toThrow();
  });
});

describe("push subscriptions", () => {
  const sub = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: "BDUfFdbi9y40ULLhxkMYE654XNOd1fz3yuq1cAqvzG9B2wnkXsPcU2dfKaW3QhMXQJbrvyO8jTETXv73YBlHJeI", auth: "-N3nTOVptAeRGngMtZZirw" } });
  it("at the cap the oldest subscription makes room, and a known one may refresh", async () => {
    const env = makeEnv(makeKV());
    for (let i = 0; i < 20; i++) expect((await worker.fetch(post("/push/subscribe", sub(i), { "CF-Connecting-IP": `7.7.${i}.1` }), env, ctx)).status).toBe(200);
    expect((await worker.fetch(post("/push/subscribe", sub(99), { "CF-Connecting-IP": "7.7.99.1" }), env, ctx)).status).toBe(200);
    expect([...env.RATE_LIMIT_KV._m.keys()].filter(k => k.startsWith("push:sub:"))).toHaveLength(20);
    expect((await worker.fetch(post("/push/subscribe", sub(3), { "CF-Connecting-IP": "7.7.98.1" }), env, ctx)).status).toBe(200);
    expect([...env.RATE_LIMIT_KV._m.keys()].filter(k => k.startsWith("push:sub:"))).toHaveLength(20);
  });
});

describe("widget claim", () => {
  const [mine, other, widgetId] = ["a".repeat(24), "b".repeat(24), "c".repeat(24)];
  it("does not take over a widget whose owner still syncs, and gives owner records a TTL", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    const puts = [];
    const put = kv.put;
    kv.put = async (k, v, opts) => { puts.push([k, opts]); return put(k, v, opts); };
    await worker.fetch(post("/widget/sync", { uuid: other, streak: 1 }), env, ctx);
    await worker.fetch(post("/widget/sync", { uuid: other, streak: 1, link: widgetId }), env, ctx);
    expect(JSON.parse(kv._m.get(`widget:${widgetId}`))).toEqual({ owner: other });
    expect(puts.find(([k]) => k === `widget:${widgetId}`)[1].expirationTtl).toBeGreaterThan(60 * 60 * 24 * 14);
    await worker.fetch(post("/widget/sync", { uuid: mine, streak: 2, link: widgetId }), env, ctx);
    expect(JSON.parse(kv._m.get(`widget:${widgetId}`))).toEqual({ owner: other });
  });
  it("lets a new app claim a widget whose owner's data is gone", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    kv._m.set(`widget:${widgetId}`, JSON.stringify({ owner: other }));
    await worker.fetch(post("/widget/sync", { uuid: mine, streak: 2, link: widgetId }), env, ctx);
    expect(JSON.parse(kv._m.get(`widget:${widgetId}`))).toEqual({ owner: mine });
  });
});

describe("speech caps without KV", () => {
  it("/tts keeps its daily character cap when KV reads and writes fail", async () => {
    const kv = makeKV();
    kv.get = async () => { throw new Error("down"); };
    kv.put = async () => { throw new Error("down"); };
    const env = { ...makeEnv(kv), AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "westeurope" };
    upstream.mockImplementation(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "audio/mpeg" } }));
    const text = "a".repeat(400);
    let last;
    for (let i = 0; i < 51; i++) last = await worker.fetch(post("/tts", { text }, { "CF-Connecting-IP": `9.9.${i}.1` }), env, ctx);
    expect(last.status).toBe(429);
    expect((await last.json()).code).toBe("tts_daily_limit");
  });
});
