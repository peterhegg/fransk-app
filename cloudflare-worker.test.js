import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import worker, { handlePushTest, dayIsDone, reminderBody, daysToGoal, resetMemoryLimits } from "./cloudflare-worker.js";

const ORIGIN = "https://peterhegg.github.io";

function makeKV() {
  const m = new Map();
  return {
    get: async (k) => (m.has(k) ? m.get(k) : null),
    put: async (k, v) => { m.set(k, v); },
    delete: async (k) => { m.delete(k); },
    list: async ({ prefix = "" } = {}) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true }),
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

let upstream;
beforeEach(() => {
  resetMemoryLimits();
  upstream = vi.fn(async () => new Response(JSON.stringify({
    content: [{ type: "text", text: JSON.stringify({ reply: "Hallo!", correction: null }) }],
    usage: { input_tokens: 10, output_tokens: 5 },
  }), { status: 200 }));
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => vi.unstubAllGlobals());

describe("access control", () => {
  it("rejects unknown origins", async () => {
    const res = await worker.fetch(new Request("https://w.example/voice", { method: "POST", headers: { Origin: "https://evil.example" }, body: "{}" }), makeEnv(), ctx);
    expect(res.status).toBe(403);
  });
  it("rejects a wrong token", async () => {
    const res = await worker.fetch(post("/voice", {}, { "X-App-Token": "nope" }), makeEnv(), ctx);
    expect(res.status).toBe(403);
  });
  it("answers preflight with a max-age", async () => {
    const res = await worker.fetch(new Request("https://w.example/voice", { method: "OPTIONS", headers: { Origin: ORIGIN } }), makeEnv(), ctx);
    expect(res.headers.get("Access-Control-Max-Age")).toBe("86400");
  });
});

describe("/voice", () => {
  it("uses the German prompt for de-CH and the French one otherwise", async () => {
    await worker.fetch(post("/voice", { userMessage: "Hallo", history: [], language: "de-CH" }), makeEnv(), ctx);
    expect(JSON.parse(upstream.mock.calls[0][1].body).system).toContain("Schweizer Hochdeutsch");
    await worker.fetch(post("/voice", { userMessage: "Bonjour", history: [] }), makeEnv(), ctx);
    expect(JSON.parse(upstream.mock.calls[1][1].body).system).toContain("française");
  });
  it("rejects empty messages", async () => {
    const res = await worker.fetch(post("/voice", { userMessage: "  " }), makeEnv(), ctx);
    expect(res.status).toBe(400);
  });
});

describe("rate limiting", () => {
  it("returns 429 after the per-minute cap and does not touch upstream", async () => {
    const env = makeEnv();
    let last;
    for (let i = 0; i < 21; i++) last = await worker.fetch(post("/voice", { userMessage: "Hi" }, { "CF-Connecting-IP": "1.2.3.4" }), env, ctx);
    expect(last.status).toBe(429);
    expect(upstream).toHaveBeenCalledTimes(20);
  });
  it("does not crash when KV reads throw", async () => {
    const kv = makeKV();
    kv.get = async () => { throw new Error("kv down"); };
    const res = await worker.fetch(post("/voice", { userMessage: "Hi" }), makeEnv(kv), ctx);
    expect(res.status).toBe(200);
  });
});

describe("KV quota protection", () => {
  const ip = { "CF-Connecting-IP": "9.9.9.9" };
  const subBody = { endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "BDUfFdbi9y40ULLhxkMYE654XNOd1fz3yuq1cAqvzG9B2wnkXsPcU2dfKaW3QhMXQJbrvyO8jTETXv73YBlHJeI", auth: "-N3nTOVptAeRGngMtZZirw" } };
  const countingKV = () => {
    const kv = makeKV();
    const put = kv.put; kv.puts = 0;
    kv.put = async (k, v, o) => { kv.puts++; return put(k, v, o); };
    return kv;
  };

  it("caps push and widget writes per IP before they reach KV", async () => {
    const kv = countingKV(), env = makeEnv(kv);
    let last;
    for (let i = 0; i < 31; i++) last = await worker.fetch(post("/push/subscribe", subBody, ip), env, ctx);
    expect(last.status).toBe(429);
    expect(kv.puts).toBe(30);
    const sync = await worker.fetch(post("/widget/sync", { uuid: "a".repeat(24) }, ip), env, ctx);
    expect(sync.status).toBe(429);
    expect(kv.puts).toBe(30);
    const other = await worker.fetch(post("/widget/sync", { uuid: "a".repeat(24) }, { "CF-Connecting-IP": "8.8.8.8" }), env, ctx);
    expect(other.status).toBe(200);
  });

  it("caps public widget data reads per IP", async () => {
    const kv = makeKV(); let gets = 0;
    await kv.put(`widget:${"b".repeat(24)}`, JSON.stringify({ streak: 3, updatedAt: Date.now() }));
    const get = kv.get; kv.get = async (k) => { gets++; return get(k); };
    const read = () => worker.fetch(new Request(`https://w.example/widget/${"b".repeat(24)}`, { headers: ip }), makeEnv(kv), ctx);
    for (let i = 0; i < 60; i++) expect((await read()).status).toBe(200);
    expect((await read()).status).toBe(429);
    expect(gets).toBe(120); // each read asks for the widget's record and the pairing window
  });

  it("serves the synced widget data as JSON, and says waiting for an unknown id", async () => {
    const kv = makeKV(), env = makeEnv(kv), id = "c".repeat(24);
    const read = (uuid) => worker.fetch(new Request(`https://w.example/widget/${uuid}`), env, ctx);
    const unknown = await read(id);
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual({ waiting: true });
    const sync = await worker.fetch(post("/widget/sync", {
      uuid: id, streak: 7, todayAnswers: 12, dailyGoal: 40, sessionDone: true,
      date: "2026-12-19", lastDate: "2026-12-18", freezeWeek: "2026-W51", log: "0044120", extra: "<b>",
    }), env, ctx);
    expect(sync.status).toBe(200);
    const res = await read(id);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toMatch(/application\/json/);
    const data = await res.json();
    expect(data).toMatchObject({ streak: 7, todayAnswers: 12, dailyGoal: 40, sessionDone: true, date: "2026-12-19", lastDate: "2026-12-18", freezeWeek: "2026-W51", log: "0044120" });
    expect(data.extra).toBeUndefined();
  });

  it("answers the widget's sample link with made-up data, without touching KV", async () => {
    const kv = makeKV(); let gets = 0;
    const get = kv.get; kv.get = async (k) => { gets++; return get(k); };
    const res = await worker.fetch(new Request("https://w.example/widget/0123456789abcdef01234567"), makeEnv(kv), ctx);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data).toMatchObject({ streak: 12, todayAnswers: 12, dailyGoal: 40, sessionDone: false });
    expect(data.lastDate < data.date).toBe(true);
    expect(gets).toBe(0);
  });

  it("mirrors a sync to the linked home screen widgets, two at most", async () => {
    const kv = makeKV(), env = makeEnv(kv), own = "e".repeat(24), w1 = "1".repeat(24), w2 = "2".repeat(24), w3 = "3".repeat(24);
    await worker.fetch(post("/widget/sync", { uuid: own, streak: 5, widgets: [w1, "bad", own, w1, w2, w3, "0123456789abcdef01234567"] }), env, ctx);
    const read = async (id) => (await worker.fetch(new Request(`https://w.example/widget/${id}`), env, ctx)).json();
    expect((await read(own)).streak).toBe(5);
    expect((await read(w1)).streak).toBe(5);
    expect((await read(w2)).streak).toBe(5);
    expect(await read(w3)).toEqual({ waiting: true });
    expect([...kv._m.keys()].filter((k) => k.startsWith("widget:")).sort()).toEqual([`widget:${w1}`, `widget:${w2}`, `widget:${own}`]);
  });

  it("drops malformed dates from a widget sync", async () => {
    const kv = makeKV(), env = makeEnv(kv), id = "d".repeat(24);
    await worker.fetch(post("/widget/sync", { uuid: id, streak: 2, date: "today", lastDate: "<script>", freezeWeek: "week 51", log: "0149" }), env, ctx);
    const data = await (await worker.fetch(new Request(`https://w.example/widget/${id}`), env, ctx)).json();
    expect(data.lastDate).toBeNull();
    expect(data.freezeWeek).toBeNull();
    expect(data.log).toBeNull();
    expect(data.date).toMatch(/^\d{4}-\d{2}-\d{2}$/); // falls back to the day of the sync
  });

  it("pairs the next widget that asks with the app that opened a pairing window", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    const app = "a".repeat(24), copy = "c".repeat(24), widget = "e".repeat(24), other = "f".repeat(24);
    const read = async (id) => (await worker.fetch(new Request(`https://w.example/widget/${id}`), env, ctx)).json();
    const pair = async (body) => (await worker.fetch(post("/widget/pair", body), env, ctx)).json();
    // An empty copy of the app in another browser linked the widget first.
    await worker.fetch(post("/widget/sync", { uuid: copy, streak: 0, widgets: [widget] }), env, ctx);
    await worker.fetch(post("/widget/sync", { uuid: app, streak: 31, todayAnswers: 9 }), env, ctx);
    expect((await read(widget)).streak).toBe(0);
    expect(await pair({ uuid: app, check: true })).toEqual({ open: false, paired: false });

    expect(await pair({ uuid: app })).toMatchObject({ open: true, paired: false });
    expect(await pair({ uuid: app, check: true })).toEqual({ open: true, paired: false });
    expect(await pair({ uuid: copy, check: true })).toEqual({ open: false, paired: false });
    expect((await read(widget)).streak).toBe(31);
    expect(await pair({ uuid: app, check: true })).toEqual({ open: false, paired: true });
    // The window took one widget: a later one is not linked.
    expect(await read(other)).toEqual({ waiting: true });

    // The copy still lists the widget, but can no longer write its data.
    await worker.fetch(post("/widget/sync", { uuid: copy, streak: 0, widgets: [widget] }), env, ctx);
    expect((await read(widget)).streak).toBe(31);
    // The widget follows the app's own record from now on.
    await worker.fetch(post("/widget/sync", { uuid: app, streak: 32, todayAnswers: 40 }), env, ctx);
    expect(await read(widget)).toMatchObject({ streak: 32, todayAnswers: 40 });
    expect(JSON.parse(kv._m.get(`widget:${widget}`))).toEqual({ owner: app });
  });

  it("leaves a paired widget with its app when someone else opens a pairing window", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    const app = "a".repeat(24), stranger = "c".repeat(24), widget = "e".repeat(24), fresh = "f".repeat(24);
    const read = async (id) => (await worker.fetch(new Request(`https://w.example/widget/${id}`), env, ctx)).json();
    const pair = async (body) => (await worker.fetch(post("/widget/pair", body), env, ctx)).json();
    await worker.fetch(post("/widget/sync", { uuid: app, streak: 31 }), env, ctx);
    await worker.fetch(post("/widget/sync", { uuid: stranger, streak: 9999 }), env, ctx);
    await pair({ uuid: app });
    expect((await read(widget)).streak).toBe(31);

    // Anyone with the public token can open a window: the widget's next request must not move it.
    await pair({ uuid: stranger });
    expect((await read(widget)).streak).toBe(31);
    expect(JSON.parse(kv._m.get(`widget:${widget}`))).toEqual({ owner: app });
    expect(await pair({ uuid: stranger, check: true })).toEqual({ open: true, paired: false });
    // The window is still there for a widget that nobody holds.
    expect((await read(fresh)).streak).toBe(9999);

    // The app's own window on its own widget: nothing to move, and the app hears that it is linked.
    await pair({ uuid: app });
    expect((await read(widget)).streak).toBe(31);
    expect(await pair({ uuid: app, check: true })).toEqual({ open: false, paired: true });

    // An app that has not synced for 14 days has no record left: its widget is free again.
    kv._m.delete(`widget:${app}`);
    await pair({ uuid: stranger });
    expect((await read(widget)).streak).toBe(9999);
  });

  it("lets every widget go when the app forgets them, a stranger's too", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    const app = "a".repeat(24), next = "b".repeat(24), other = "c".repeat(24);
    const widget = "e".repeat(24), taken = "f".repeat(24), old = "1".repeat(24), theirs = "2".repeat(24);
    const read = async (id) => (await worker.fetch(new Request(`https://w.example/widget/${id}`), env, ctx)).json();
    const pair = (body) => worker.fetch(post("/widget/pair", body), env, ctx);
    // The app's own widget, a stranger's that took a pairing window, one from an older
    // link (the data itself under the widget's id), and one that another app holds.
    await worker.fetch(post("/widget/sync", { uuid: app, streak: 31, widgets: [old], launch: { ref: "", mode: "standalone" } }), env, ctx);
    await worker.fetch(post("/widget/sync", { uuid: other, streak: 2, link: theirs }), env, ctx);
    await pair({ uuid: app }); await read(widget);
    await pair({ uuid: app }); await read(taken);
    expect((await read(taken)).streak).toBe(31);
    expect((await read(old)).streak).toBe(31);

    expect((await pair({ uuid: app, forget: "yes" })).status).toBe(400);
    expect((await read(widget)).streak).toBe(31);
    const res = await pair({ uuid: app, forget: true, widgets: [old, theirs, "nope"] });
    expect(await res.json()).toEqual({ ok: true });
    for (const id of [widget, taken, old, app]) expect(await read(id)).toEqual({ waiting: true });
    expect(kv._m.has(`widget-launch:${app}`)).toBe(false);
    expect((await read(theirs)).streak).toBe(2); // another app's widget is not this app's to drop

    // The app goes on under a new id, and its widget can be paired to that.
    await worker.fetch(post("/widget/sync", { uuid: next, streak: 32 }), env, ctx);
    await pair({ uuid: next });
    expect((await read(widget)).streak).toBe(32);
    expect(await read(taken)).toEqual({ waiting: true });
  });

  it("does not report a forget as done when the storage fails", async () => {
    const kv = makeKV();
    kv.delete = async () => { throw new Error("quota"); };
    const res = await worker.fetch(post("/widget/pair", { uuid: "a".repeat(24), forget: true }), makeEnv(kv), ctx);
    expect(res.status).toBe(503);
  });

  it("gives a widget to the app that confirms its link, and rejects a bad pairing call", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    const app = "a".repeat(24), copy = "c".repeat(24), widget = "e".repeat(24);
    const read = async (id) => (await worker.fetch(new Request(`https://w.example/widget/${id}`), env, ctx)).json();
    await worker.fetch(post("/widget/sync", { uuid: copy, streak: 1, widgets: [widget] }), env, ctx);
    await worker.fetch(post("/widget/sync", { uuid: app, streak: 7, widgets: [widget], link: widget }), env, ctx);
    expect((await read(widget)).streak).toBe(7);
    await worker.fetch(post("/widget/sync", { uuid: copy, streak: 1, widgets: [widget] }), env, ctx);
    expect((await read(widget)).streak).toBe(7);
    // A widget whose owner has no data yet waits.
    await worker.fetch(post("/widget/sync", { uuid: copy, streak: 1, link: "b".repeat(24) }), env, ctx);
    kv._m.delete(`widget:${copy}`);
    expect(await read("b".repeat(24))).toEqual({ waiting: true });

    // Each copy can ask whose the widget is.
    const ask = async (uuid, id) => (await worker.fetch(post("/widget/pair", { uuid, ask: id }), env, ctx)).json();
    expect(await ask(app, widget)).toEqual({ owner: "me" });
    expect(await ask(copy, widget)).toEqual({ owner: "other", app: null });
    // The owner tells how it was started: an installed app names its package, and it stays known.
    const pkg = "org.chromium.webapk.a1b2c3d4e5f6_v2";
    await worker.fetch(post("/widget/sync", { uuid: app, streak: 7, launch: { ref: `android-app://${pkg}/`, mode: "standalone" } }, { "User-Agent": "TestPhone/1.0" }), env, ctx);
    expect(await ask(copy, widget)).toEqual({ owner: "other", app: pkg });
    expect(JSON.parse(kv._m.get(`widget-launch:${app}`))).toMatchObject({ ref: `android-app://${pkg}/`, mode: "standalone", ua: "TestPhone/1.0", app: pkg });
    await worker.fetch(post("/widget/sync", { uuid: app, streak: 7, launch: { ref: "https://example.com/", mode: "browser" } }), env, ctx);
    expect(await ask(copy, widget)).toEqual({ owner: "other", app: pkg });
    // Another app's referrer is no installed web app, and the public GET never serves any of it.
    await worker.fetch(post("/widget/sync", { uuid: copy, streak: 1, launch: { ref: "android-app://com.example.mail/", mode: "browser" } }), env, ctx);
    expect(JSON.parse(kv._m.get(`widget-launch:${copy}`)).app).toBeNull();
    expect(Object.keys(await read(widget))).not.toEqual(expect.arrayContaining(["ua", "ref", "app", "launch"]));
    // The trail keeps what happened, newest last: asks, opens and a copy's own notes.
    expect((await worker.fetch(post("/widget/pair", { uuid: copy, note: "auto-app" }), env, ctx)).status).toBe(200);
    expect((await worker.fetch(post("/widget/pair", { uuid: copy, note: "Not A Note!" }), env, ctx)).status).toBe(400);
    const trail = [...kv._m.keys()].filter((k) => k.startsWith("widget-trail:")).map((k) => JSON.parse(kv._m.get(k)));
    expect(trail.some((e) => e.ev === "auto-app" && e.who === copy.slice(0, 6))).toBe(true);
    expect(trail.some((e) => e.ev === "open" && e.who === app.slice(0, 6) && e.mode === "standalone")).toBe(true);
    expect(trail.some((e) => e.ev === "ask" && e.owner === "other" && e.app === true)).toBe(true);
    expect(trail.every((e) => typeof e.at === "number")).toBe(true);
    expect(await ask(app, "9".repeat(24))).toEqual({ owner: "none" });
    expect((await worker.fetch(post("/widget/pair", { uuid: app, ask: "nope" }), env, ctx)).status).toBe(400);

    const bad = await worker.fetch(post("/widget/pair", { uuid: "nope" }), env, ctx);
    expect(bad.status).toBe(400);
    expect(kv._m.has("widget-pair")).toBe(false);
  });

  it("still limits Claude calls per minute when KV writes fail (quota used up)", async () => {
    const kv = makeKV();
    kv.put = async () => { throw new Error("quota"); };
    let last;
    for (let i = 0; i < 21; i++) last = await worker.fetch(post("/voice", { userMessage: "Hi" }, ip), makeEnv(kv), ctx);
    expect(last.status).toBe(429);
    expect(upstream).toHaveBeenCalledTimes(20);
  });

  // KV's daily quota used up: reads give nothing and writes throw. Anyone can get it
  // there with the public token, so the caps must hold without KV.
  const deadKV = () => {
    const kv = makeKV();
    kv.get = async () => { throw new Error("quota"); };
    kv.put = async () => { throw new Error("quota"); };
    return kv;
  };
  const oslo = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
  const costly = () => new Response(JSON.stringify({ content: [{ type: "text", text: "x" }], usage: { input_tokens: 100_000, output_tokens: 3000 } }), { status: 200 });
  const chat = (n) => worker.fetch(post("/", { model: "claude-sonnet-4-6", messages: [{ role: "user", content: "Hi" }] }, { "CF-Connecting-IP": `7.7.7.${n}` }), makeEnv(deadKV()), ctx);

  it("keeps the daily Claude budget when KV can neither be read nor written", async () => {
    upstream.mockImplementation(async () => costly()); // $0.345 a call on Sonnet
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push((await chat(i)).status);
    // Three calls pass $1; the budget is checked before a call, so the fourth is the first to stop.
    expect(statuses).toEqual([200, 200, 200, 429, 429]);
    expect(upstream).toHaveBeenCalledTimes(3);
  });

  it("goes on from the budget KV last showed when writes start to fail", async () => {
    const kv = makeKV();
    kv._m.set(`budget:${oslo()}`, "0.90");
    kv.put = async () => { throw new Error("quota"); };
    upstream.mockImplementation(async () => costly());
    const call = () => worker.fetch(post("/", { model: "claude-sonnet-4-6", messages: [{ role: "user", content: "Hi" }] }), makeEnv(kv), ctx);
    expect((await call()).status).toBe(200); // 0.90 + 0.345 is over
    expect((await call()).status).toBe(429);
    expect(kv._m.get(`budget:${oslo()}`)).toBe("0.90"); // KV itself never got the new total
  });

  it("writes the higher of KV's and its own budget total", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    const call = () => worker.fetch(post("/voice", { userMessage: "Hi" }), env, ctx);
    await call();
    const one = parseFloat(kv._m.get(`budget:${oslo()}`));
    expect(one).toBeCloseTo(10 * 2e-6 + 5 * 10e-6, 10);
    kv._m.delete(`budget:${oslo()}`); // a write that was lost
    await call();
    expect(parseFloat(kv._m.get(`budget:${oslo()}`))).toBeCloseTo(2 * one, 10);
    kv._m.set(`budget:${oslo()}`, "0.5"); // another isolate has spent more
    await call();
    expect(parseFloat(kv._m.get(`budget:${oslo()}`))).toBeCloseTo(0.5 + one, 10);
  });

  it("counts a call that times out at its highest cost, so timed-out calls cannot spend unseen", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    upstream.mockImplementation(async () => { throw new DOMException("timed out", "TimeoutError"); });
    const big = { model: "claude-sonnet-4-6", max_tokens: 3000, system: "s".repeat(6000), messages: Array.from({ length: 20 }, () => ({ role: "user", content: "x".repeat(4000) })) };
    const call = (n) => worker.fetch(post("/", big, { "CF-Connecting-IP": `6.6.6.${n}` }), env, ctx);
    // One call = two attempts of 86 000 characters and 3000 tokens out: about $0.26.
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await call(i)).status);
    expect(statuses).toEqual([502, 502, 502, 502, 429, 429]);
    expect(upstream).toHaveBeenCalledTimes(8);
    expect(parseFloat(kv._m.get(`budget:${oslo()}`))).toBeGreaterThan(1);
  });

  it("counts a failed attempt at its ceiling and the retry's answer at its real use", async () => {
    const kv = makeKV(), env = makeEnv(kv);
    upstream.mockImplementationOnce(async () => { throw new TypeError("network"); });
    const res = await worker.fetch(post("/voice", { userMessage: "Hi" }), env, ctx);
    expect(res.status).toBe(200);
    // The failed attempt is counted at its ceiling (400 tokens out), the answer at its real use.
    const spent = parseFloat(kv._m.get(`budget:${oslo()}`));
    expect(spent).toBeGreaterThan(400 * 15e-6);
    expect(spent).toBeLessThan(0.02);
  });

  it("keeps the daily cap per IP when KV writes fail", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-06-10T10:00:00Z"));
      const kv = makeKV();
      kv.put = async () => { throw new Error("quota"); };
      const env = makeEnv(kv);
      let last, ok = 0;
      for (let i = 0; i < 205; i++) {
        if (i % 20 === 0) vi.setSystemTime(Date.now() + 61_000); // a new minute for the per-minute cap
        last = await worker.fetch(post("/voice", { userMessage: "Hi" }, ip), env, ctx);
        if (last.status === 200) ok++;
      }
      expect(ok).toBe(200);
      expect(last.status).toBe(429);
      expect((await last.json()).error).toMatch(/Daily limit/);
      // Another IP is not held back by it.
      expect((await worker.fetch(post("/voice", { userMessage: "Hi" }, { "CF-Connecting-IP": "8.8.4.4" }), env, ctx)).status).toBe(200);
    } finally { vi.useRealTimers(); }
  });

  it("rejects oversized push keys", async () => {
    const res = await worker.fetch(post("/push/subscribe", { ...subBody, keys: { p256dh: "p".repeat(5000), auth: "a" } }, ip), makeEnv(), ctx);
    expect(res.status).toBe(400);
  });
});

describe("push subscribe", () => {
  const sub = (endpoint) => ({ endpoint, keys: { p256dh: "BDUfFdbi9y40ULLhxkMYE654XNOd1fz3yuq1cAqvzG9B2wnkXsPcU2dfKaW3QhMXQJbrvyO8jTETXv73YBlHJeI", auth: "-N3nTOVptAeRGngMtZZirw" }, scheduledTime: "07:00" });
  it("rejects endpoints that are not real push services", async () => {
    const res = await worker.fetch(post("/push/subscribe", sub("https://evil.example/x")), makeEnv(), ctx);
    expect(res.status).toBe(400);
  });
  it("stores only validated fields for an FCM endpoint", async () => {
    const kv = makeKV();
    const res = await worker.fetch(post("/push/subscribe", { ...sub("https://fcm.googleapis.com/fcm/send/abc"), junk: "x", scheduledTime: "07:30" }), makeEnv(kv), ctx);
    expect(res.status).toBe(200);
    const stored = JSON.parse([...kv._m.values()][0]);
    expect(stored.scheduledTime).toBe("20:00"); // 07:30 is not an on-the-hour slot
    expect(stored.junk).toBeUndefined();
  });
});

describe("malformed input", () => {
  it("answers 400, not 500, for a JSON null body", async () => {
    for (const path of ["/", "/voice"]) {
      const res = await worker.fetch(post(path, null), makeEnv(), ctx);
      expect(res.status).toBe(400);
    }
    expect(upstream).not.toHaveBeenCalled();
  });
  it("keeps the French tutor prompt when /voice gets a prototype key as language", async () => {
    for (const language of ["constructor", "toString", "__proto__"]) {
      upstream.mockClear();
      await worker.fetch(post("/voice", { userMessage: "Bonjour", language }), makeEnv(), ctx);
      expect(JSON.parse(upstream.mock.calls[0][1].body).system).toContain("française");
    }
  });
  it("only stores push endpoints on the FCM host, not any googleapis.com host", async () => {
    const keys = { p256dh: "BDUfFdbi9y40ULLhxkMYE654XNOd1fz3yuq1cAqvzG9B2wnkXsPcU2dfKaW3QhMXQJbrvyO8jTETXv73YBlHJeI", auth: "-N3nTOVptAeRGngMtZZirw" };
    const bad = await worker.fetch(post("/push/subscribe", { endpoint: "https://storage.googleapis.com/bucket/x", keys }), makeEnv(), ctx);
    expect(bad.status).toBe(400);
    const good = await worker.fetch(post("/push/subscribe", { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys }), makeEnv(), ctx);
    expect(good.status).toBe(200);
  });
  it("ignores null entries in history and messages", async () => {
    const res = await worker.fetch(post("/voice", { userMessage: "Hi", history: [null, { role: "user", content: "a" }] }), makeEnv(), ctx);
    expect(res.status).toBe(200);
    const res2 = await worker.fetch(post("/", { messages: [null, { role: "user", content: "x" }] }), makeEnv(), ctx);
    expect(res2.status).toBe(200);
  });
});

// ── Pronunciation assessment ──────────────────────────────────────────────

function makeWavB64(seconds, { rate = 16000, channels = 1, declaredDataBytes } = {}) {
  const dataBytes = Math.round(seconds * rate) * 2 * channels;
  const buf = new Uint8Array(44 + dataBytes);
  const v = new DataView(buf.buffer);
  const tag = (o, s) => [...s].forEach((c, i) => { buf[o + i] = c.charCodeAt(0); });
  tag(0, "RIFF"); v.setUint32(4, 36 + dataBytes, true); tag(8, "WAVE");
  tag(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2 * channels, true); v.setUint16(32, 2 * channels, true); v.setUint16(34, 16, true);
  tag(36, "data"); v.setUint32(40, declaredDataBytes ?? dataBytes, true);
  let bin = "";
  for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
  return btoa(bin);
}

const AZURE_OK = {
  RecognitionStatus: "Success",
  DisplayText: "Bonjour.",
  NBest: [{
    Display: "Bonjour.",
    AccuracyScore: 71, FluencyScore: 90, CompletenessScore: 100, PronScore: 78,
    Words: [{ Word: "bonjour", Offset: 5_000_000, Duration: 7_250_000, AccuracyScore: 71, ErrorType: "None", Phonemes: [{ Phoneme: "", AccuracyScore: 50 }] }],
  }],
};

const azureEnv = (kv) => ({ ...makeEnv(kv), AZURE_SPEECH_KEY: "azkey", AZURE_SPEECH_REGION: "westeurope" });
const pronBody = (over = {}) => ({ referenceText: "bonjour", audio: makeWavB64(1.5), ...over });
const isAzure = (url) => String(url).includes("stt.speech.microsoft.com");
const sentParams = (call) => JSON.parse(atob(call[1].headers["Pronunciation-Assessment"]));

describe("/pronounce", () => {
  let azure;
  beforeEach(() => {
    azure = vi.fn(async () => new Response(JSON.stringify(AZURE_OK), { status: 200 }));
    vi.stubGlobal("fetch", vi.fn((url, init) => (isAzure(url) ? azure(url, init) : upstream(url, init))));
  });

  it("forwards audio to Azure with the assessment header and normalizes the result", async () => {
    const res = await worker.fetch(post("/pronounce", pronBody({ referenceText: "où est la gare ?" })), azureEnv(), ctx);
    expect(res.status).toBe(200);
    const [url, init] = azure.mock.calls[0];
    expect(url).toContain("https://westeurope.stt.speech.microsoft.com/");
    expect(url).toContain("language=fr-FR");
    expect(init.headers["Ocp-Apim-Subscription-Key"]).toBe("azkey");
    expect(init.headers["Content-Type"]).toContain("samplerate=16000");
    const params = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(init.headers["Pronunciation-Assessment"]), c => c.charCodeAt(0))));
    expect(params).toMatchObject({ ReferenceText: "où est la gare ?", GradingSystem: "HundredMark", Granularity: "Phoneme" });
    const data = await res.json();
    expect(data.scores).toEqual({ pron: 78, accuracy: 71, fluency: 90, completeness: 100 });
    expect(data.words).toEqual([{ word: "bonjour", accuracy: 71, error: "None", phonemes: null, start: 0.5, dur: 0.73 }]); // empty phoneme names dropped
    expect(data.hasPhonemes).toBe(false);
    expect(data.durationSec).toBe(1.5);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
  });

  it("keeps phoneme data when Azure returns names", async () => {
    azure.mockResolvedValueOnce(new Response(JSON.stringify({
      ...AZURE_OK,
      NBest: [{ ...AZURE_OK.NBest[0], Words: [{ Word: "rue", AccuracyScore: 40, ErrorType: "Mispronunciation", Phonemes: [{ Phoneme: "ʁ", AccuracyScore: 30 }, { Phoneme: "y", AccuracyScore: 50 }] }] }],
    })));
    const data = await (await worker.fetch(post("/pronounce", pronBody({ referenceText: "rue" })), azureEnv(), ctx)).json();
    expect(data.hasPhonemes).toBe(true);
    expect(data.words[0].phonemes).toEqual([{ ph: "ʁ", accuracy: 30 }, { ph: "y", accuracy: 50 }]);
  });

  it("requires origin and token like the other routes", async () => {
    const bad = await worker.fetch(post("/pronounce", pronBody(), { "X-App-Token": "nope" }), azureEnv(), ctx);
    expect(bad.status).toBe(403);
    const noOrigin = await worker.fetch(new Request("https://w.example/pronounce", { method: "POST", body: "{}" }), azureEnv(), ctx);
    expect(noOrigin.status).toBe(403);
    expect(azure).not.toHaveBeenCalled();
  });

  it("returns a JSON azure_unconfigured error when the secret or region is missing", async () => {
    const res = await worker.fetch(post("/pronounce", pronBody()), makeEnv(), ctx);
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("azure_unconfigured");
    const badRegion = await worker.fetch(post("/pronounce", pronBody()), { ...azureEnv(), AZURE_SPEECH_REGION: "evil.example/x" }, ctx);
    expect((await badRegion.json()).code).toBe("azure_unconfigured");
    expect(azure).not.toHaveBeenCalled();
  });

  it("rejects bad input without calling Azure", async () => {
    const cases = [
      [{ referenceText: "" }, 400, "bad_request"],
      [{ referenceText: "x".repeat(301) }, 400, "bad_request"],
      [{ audio: undefined }, 400, "bad_request"],
      [{ audio: "!!!not-base64!!!" }, 400, "audio_invalid"],
      [{ audio: btoa("RIFF....not a wav at all, just text padding padding padding") }, 400, "audio_invalid"],
      [{ audio: makeWavB64(1, { rate: 44100 }) }, 400, "audio_invalid"],
      [{ audio: makeWavB64(1, { channels: 2 }) }, 400, "audio_invalid"],
      [{ audio: makeWavB64(0.1) }, 400, "audio_too_short"],
      [{ audio: makeWavB64(20.5) }, 413, "audio_too_long"],
      [{ audio: makeWavB64(20.5, { declaredDataBytes: 32000 }) }, 413, "audio_too_long"], // header understates its size
    ];
    for (const [over, status, code] of cases) {
      const res = await worker.fetch(post("/pronounce", pronBody(over)), azureEnv(), ctx);
      expect([res.status, (await res.json()).code]).toEqual([status, code]);
    }
    expect(azure).not.toHaveBeenCalled();
  });

  it("stops reading a chunked body without Content-Length at the cap", async () => {
    let pulled = 0;
    const stream = new ReadableStream({
      pull(c) { pulled++; c.enqueue(new Uint8Array(100_000).fill(65)); if (pulled > 200) c.close(); },
    });
    const req = new Request("https://w.example/pronounce", { method: "POST", headers: { Origin: ORIGIN, "X-App-Token": "tok" }, body: stream, duplex: "half" });
    const res = await worker.fetch(req, azureEnv(), ctx);
    expect(res.status).toBe(413);
    expect(pulled).toBeLessThan(30); // ~1.1 MB cap, not the whole 20 MB stream
  });

  it("rejects oversized payloads with 413 before parsing", async () => {
    const res = await worker.fetch(post("/pronounce", { referenceText: "a", audio: "A".repeat(1_200_000) }), azureEnv(), ctx);
    expect(res.status).toBe(413);
    const big = await worker.fetch(post("/voice", { userMessage: "x".repeat(1_200_000) }), azureEnv(), ctx);
    expect(big.status).toBe(413);
    // Long chat histories (sliced server-side) must still get through.
    const longChat = await worker.fetch(post("/", { messages: Array.from({ length: 300 }, () => ({ role: "user", content: "x".repeat(1000) })) }), azureEnv(), ctx);
    expect(longChat.status).toBe(200);
  });

  it("enforces its own daily audio-seconds cap and leaves the Claude budget alone", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    let last;
    for (let i = 0; i < 13; i++) last = await worker.fetch(post("/pronounce", pronBody({ audio: makeWavB64(15) }), { "CF-Connecting-IP": `9.9.9.${i}` }), env, ctx);
    // 1800 s cap / 15 s = 120 calls; 13 are fine
    expect(last.status).toBe(200);
    const usageKey = [...kv._m.keys()].find(k => k.startsWith("azure:"));
    kv._m.set(usageKey, "5,1790.00");
    const over = await worker.fetch(post("/pronounce", pronBody({ audio: makeWavB64(15) })), env, ctx);
    expect(over.status).toBe(429);
    expect((await over.json()).code).toBe("azure_daily_limit");
    expect([...kv._m.keys()].some(k => k.startsWith("budget:"))).toBe(false);
  });

  it("still works when the Claude daily budget is exhausted", async () => {
    const kv = makeKV();
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
    kv._m.set(`budget:${d}`, "5");
    const res = await worker.fetch(post("/pronounce", pronBody()), azureEnv(kv), ctx);
    expect(res.status).toBe(200);
  });

  it("keeps the Azure caps when KV writes fail (quota used up)", async () => {
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
    const call = (kv, n) => worker.fetch(post("/pronounce", pronBody({ audio: makeWavB64(15) }), { "CF-Connecting-IP": `5.5.5.${n}` }), azureEnv(kv), ctx);
    // Daily calls: KV last showed 399 of 400, and no later call can be written.
    const day = makeKV();
    day._m.set(`azure:${d}`, "399,10.00");
    day._m.set(`azure-month:${d.slice(0, 7)}`, "399,10.00");
    day.put = async () => { throw new Error("quota"); };
    expect((await call(day, 1)).status).toBe(200);
    const over = await call(day, 2);
    expect(over.status).toBe(429);
    expect((await over.json()).code).toBe("azure_daily_limit");
    expect(day._m.get(`azure:${d}`)).toBe("399,10.00");

    // Monthly seconds: 20 s left of 4.5 h, one take of 15 s fits, the next does not.
    resetMemoryLimits();
    const month = makeKV();
    month._m.set(`azure-month:${d.slice(0, 7)}`, "900,16180.00");
    month.put = async () => { throw new Error("quota"); };
    expect((await call(month, 3)).status).toBe(200);
    const full = await call(month, 4);
    expect(full.status).toBe(429);
    expect((await full.json()).code).toBe("azure_monthly_limit");
  });

  it("has its own per-minute bucket that does not eat the Claude one", async () => {
    const env = azureEnv();
    const from = { "CF-Connecting-IP": "5.5.5.5" };
    let last;
    for (let i = 0; i < 30; i++) last = await worker.fetch(post("/pronounce", pronBody(), from), env, ctx);
    expect(last.status).toBe(200);
    last = await worker.fetch(post("/pronounce", pronBody(), from), env, ctx);
    expect([last.status, (await last.json()).code]).toEqual([429, "rate_limited"]);
    const voice = await worker.fetch(post("/voice", { userMessage: "Hi" }, from), env, ctx);
    expect(voice.status).toBe(200);
  });

  it("scores a single word against the reference (no miscue, interactive mode)", async () => {
    await worker.fetch(post("/pronounce", pronBody({ referenceText: "train" })), azureEnv(), ctx);
    const [url] = azure.mock.calls[0];
    expect(url).toContain("/speech/recognition/interactive/");
    expect(sentParams(azure.mock.calls[0])).toMatchObject({ ReferenceText: "train", EnableMiscue: false });
  });

  it("retries a sentence against the reference when Azure matched nothing", async () => {
    const words = [{ Word: "la", PronunciationAssessment: { AccuracyScore: 80, ErrorType: "None" } }, { Word: "rue", PronunciationAssessment: { AccuracyScore: 60, ErrorType: "None" } }];
    azure.mockResolvedValueOnce(new Response(JSON.stringify({ RecognitionStatus: "NoMatch" }), { status: 200 }));
    azure.mockResolvedValueOnce(new Response(JSON.stringify({ RecognitionStatus: "Success", NBest: [{ PronScore: 70, AccuracyScore: 70, Words: words }] }), { status: 200 }));
    const res = await worker.fetch(post("/pronounce", pronBody({ referenceText: "la rue" })), azureEnv(), ctx);
    expect(res.status).toBe(200);
    expect((await res.json()).words.map(w => w.word)).toEqual(["la", "rue"]);
    expect(azure).toHaveBeenCalledTimes(2);
    expect(sentParams(azure.mock.calls[0]).EnableMiscue).toBe(true);
    expect(sentParams(azure.mock.calls[1]).EnableMiscue).toBe(false);
  });

  it("maps no-speech, auth failures and upstream errors to JSON codes", async () => {
    azure.mockResolvedValueOnce(new Response(JSON.stringify({ RecognitionStatus: "NoMatch" }), { status: 200 }));
    let res = await worker.fetch(post("/pronounce", pronBody()), azureEnv(), ctx);
    expect(await res.json()).toMatchObject({ code: "no_speech", recognitionStatus: "NoMatch" });
    expect(res.status).toBe(422);

    azure.mockResolvedValueOnce(new Response("denied", { status: 401 }));
    res = await worker.fetch(post("/pronounce", pronBody()), azureEnv(), ctx);
    expect([res.status, (await res.json()).code]).toEqual([503, "azure_unconfigured"]);

    azure.mockResolvedValue(new Response("boom", { status: 500 }));
    res = await worker.fetch(post("/pronounce", pronBody()), azureEnv(), ctx);
    expect([res.status, (await res.json()).code]).toEqual([502, "azure_error"]);

    azure.mockRejectedValue(new Error("network"));
    res = await worker.fetch(post("/pronounce", pronBody()), azureEnv(), ctx);
    expect([res.status, (await res.json()).code]).toEqual([502, "azure_error"]);
  });
});

describe("Azure usage: monthly counter and /pronounce/usage", () => {
  let azure;
  beforeEach(() => {
    azure = vi.fn(async () => new Response(JSON.stringify(AZURE_OK), { status: 200 }));
    vi.stubGlobal("fetch", vi.fn((url, init) => (isAzure(url) ? azure(url, init) : upstream(url, init))));
  });
  const keyOf = (kv, prefix) => [...kv._m.keys()].find(k => k.startsWith(prefix));
  const usageOf = async (env) => (await worker.fetch(post("/pronounce/usage", {}), env, ctx)).json();

  it("counts calls and audio seconds per day and per month (Oslo time)", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    await worker.fetch(post("/pronounce", pronBody()), env, ctx);
    await worker.fetch(post("/pronounce", pronBody({ audio: makeWavB64(2) })), env, ctx);
    const oslo = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
    expect(kv._m.get(`azure:${oslo}`)).toBe("2,3.50");
    expect(kv._m.get(`azure-month:${oslo.slice(0, 7)}`)).toBe("2,3.50");
  });

  it("starts the month counter from today's count when it does not exist yet", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    const oslo = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
    kv._m.set(`azure:${oslo}`, "10,120.00"); // counted before the month counter existed
    expect((await usageOf(env)).month).toMatchObject({ calls: 10, seconds: 120 });
    await worker.fetch(post("/pronounce", pronBody()), env, ctx);
    expect(kv._m.get(`azure-month:${oslo.slice(0, 7)}`)).toBe("11,121.50");
  });

  it("counts failed calls but not their seconds, and debug probes as calls", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    azure.mockResolvedValueOnce(new Response("bad", { status: 400 }));
    await worker.fetch(post("/pronounce", pronBody()), env, ctx);
    expect(kv._m.get(keyOf(kv, "azure-month:"))).toBe("1,0.00");
    azure.mockResolvedValueOnce(new Response("bad", { status: 400 }));
    azure.mockResolvedValueOnce(new Response("bad", { status: 400 }));
    await worker.fetch(post("/pronounce", pronBody({ debug: true })), env, ctx); // 1 call + 2 probes, the second one works
    expect(kv._m.get(keyOf(kv, "azure-month:"))).toBe("4,1.50");
    expect(kv._m.get(keyOf(kv, "azure:"))).toBe("4,1.50");
  });

  it("stops debug probes at the daily call cap and counts each one before it is made", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    const oslo = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
    kv._m.set(`azure:${oslo}`, "398,0.00");
    azure.mockResolvedValue(new Response("bad", { status: 400 }));
    const data = await (await worker.fetch(post("/pronounce", pronBody({ debug: true })), env, ctx)).json();
    expect(data.debug.probes).toHaveLength(1);
    expect(kv._m.get(`azure:${oslo}`)).toBe("400,0.00");
  });

  it("stops at the monthly limit with its own code, before calling Azure", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    await worker.fetch(post("/pronounce", pronBody()), env, ctx);
    kv._m.set(keyOf(kv, "azure-month:"), "900,16199.00"); // 4.5 h = 16200 s
    azure.mockClear();
    const res = await worker.fetch(post("/pronounce", pronBody()), env, ctx);
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("azure_monthly_limit");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(azure).not.toHaveBeenCalled();
    expect(kv._m.get(keyOf(kv, "azure-month:"))).toBe("900,16199.00"); // a blocked call is not counted
    // A clip that still fits is let through.
    const short = await worker.fetch(post("/pronounce", pronBody({ audio: makeWavB64(0.5) })), env, ctx);
    expect(short.status).toBe(200);
  });

  it("reports today's and this month's usage with the limits, and nothing else", async () => {
    const env = azureEnv();
    expect(await usageOf(env)).toEqual({
      today: { calls: 0, seconds: 0, callsLimit: 400, secondsLimit: 1800 },
      month: { calls: 0, seconds: 0, secondsLimit: 16200 },
    });
    await worker.fetch(post("/pronounce", pronBody()), env, ctx);
    const res = await worker.fetch(post("/pronounce/usage", {}), env, ctx);
    const text = await res.text();
    expect(text).not.toContain("azkey");
    expect(JSON.parse(text)).toEqual({
      today: { calls: 1, seconds: 1.5, callsLimit: 400, secondsLimit: 1800 },
      month: { calls: 1, seconds: 1.5, secondsLimit: 16200 },
    });
    expect(upstream).not.toHaveBeenCalled(); // never reaches the Claude proxy
  });

  it("needs the token and origin, is rate limited, and ignores the Claude budget", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    const noToken = new Request("https://w.example/pronounce/usage", { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: "{}" });
    expect((await worker.fetch(noToken, env, ctx)).status).toBe(403);
    const badOrigin = await worker.fetch(post("/pronounce/usage", {}, { Origin: "https://evil.example" }), env, ctx);
    expect(badOrigin.status).toBe(403);

    const oslo = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
    kv._m.set(`budget:${oslo}`, "999"); // Claude budget spent
    const from = { "CF-Connecting-IP": "7.7.7.7" };
    let last;
    for (let i = 0; i < 20; i++) last = await worker.fetch(post("/pronounce/usage", {}, from), env, ctx);
    expect(last.status).toBe(200);
    last = await worker.fetch(post("/pronounce/usage", {}, from), env, ctx);
    expect([last.status, (await last.json()).code]).toEqual([429, "rate_limited"]);
    // Own bucket: scoring from the same address still works.
    expect((await worker.fetch(post("/pronounce", pronBody(), from), env, ctx)).status).toBe(200);
  });
});

describe("/pronounce debug mode", () => {
  let azure;
  beforeEach(() => {
    azure = vi.fn(async () => new Response(JSON.stringify(AZURE_OK), { status: 200 }));
    vi.stubGlobal("fetch", vi.fn((url, init) => (isAzure(url) ? azure(url, init) : upstream(url, init))));
  });

  it("adds nothing unless asked", async () => {
    const res = await worker.fetch(post("/pronounce", pronBody()), azureEnv(), ctx);
    expect((await res.json()).debug).toBeUndefined();
  });

  it("returns the trimmed raw Azure reply, what it contained and timings, never the key", async () => {
    const res = await worker.fetch(post("/pronounce", pronBody({ debug: true })), azureEnv(), ctx);
    const text = await res.text();
    expect(text).not.toContain("azkey");
    expect(text).not.toContain("Ocp-Apim");
    const data = JSON.parse(text);
    expect(data.ok).toBe(true);
    expect(data.words[0].word).toBe("bonjour");
    const d = data.debug;
    expect(d.azure).toMatchObject({ status: 200, attempts: 1 });
    expect(typeof d.azure.ms).toBe("number");
    expect(typeof d.workerMs).toBe("number");
    expect(d.accepted).toEqual({ phonemeGranularity: true, enableMiscue: true });
    expect(d.sent).toMatchObject({ Granularity: "Phoneme", EnableMiscue: true, language: "fr-FR", region: "westeurope" });
    expect(d.audio).toMatchObject({ seconds: 1.5, validWav: true });
    expect(d.found).toMatchObject({ recognitionStatus: "Success", scoresAt: "NBest[0]", words: 1, wordsWithPhonemes: 1, phonemes: 1, phonemesWithName: 0, phonemesWithScore: 1, errorTypes: ["None"] });
    expect(d.found.wordKeys).toContain("Phonemes");
    expect(d.raw.NBest[0].Words[0].Word).toBe("bonjour");
    expect(d.probes).toEqual([]);
  });

  it("bounds the raw reply", async () => {
    const many = { ...AZURE_OK, NBest: [{ ...AZURE_OK.NBest[0], Display: "x".repeat(500), Words: Array.from({ length: 40 }, (_, i) => ({ Word: `w${i}`, AccuracyScore: 50 })) }] };
    azure.mockResolvedValueOnce(new Response(JSON.stringify(many), { status: 200 }));
    const { debug } = await (await worker.fetch(post("/pronounce", pronBody({ debug: true })), azureEnv(), ctx)).json();
    expect(debug.raw.NBest[0].Words).toHaveLength(9); // 8 + "… +32 more"
    expect(debug.raw.NBest[0].Display.length).toBeLessThan(90);
    expect(debug.found.words).toBe(40);
  });

  it("probes simpler parameters when Azure rejects the request, and reports which one worked", async () => {
    azure.mockResolvedValueOnce(new Response("Invalid Pronunciation-Assessment header", { status: 400 }));
    azure.mockResolvedValueOnce(new Response("still bad", { status: 400 }));
    const res = await worker.fetch(post("/pronounce", pronBody({ debug: true })), azureEnv(), ctx);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.debug.azure).toMatchObject({ status: 400, errorBody: "Invalid Pronunciation-Assessment header" });
    expect(data.debug.probes.map(p => [p.label, p.status])).toEqual([["without EnableMiscue", 400], ["Granularity Word", 200]]);
    expect(data.debug.usedProbe).toBe("Granularity Word");
    expect(data.debug.accepted).toEqual({ phonemeGranularity: false, enableMiscue: true });
    expect(sentParams(azure.mock.calls[1]).EnableMiscue).toBeUndefined();
    expect(sentParams(azure.mock.calls[2])).toMatchObject({ Granularity: "Word", EnableMiscue: true });
  });

  it("does not probe outside debug mode", async () => {
    azure.mockResolvedValue(new Response("bad", { status: 400 }));
    const res = await worker.fetch(post("/pronounce", pronBody()), azureEnv(), ctx);
    expect(res.status).toBe(502);
    expect(azure).toHaveBeenCalledTimes(1);
  });

  it("includes debug on error replies too", async () => {
    azure.mockResolvedValue(new Response("Access denied", { status: 401 }));
    const res = await worker.fetch(post("/pronounce", pronBody({ debug: true })), azureEnv(), ctx);
    const data = await res.json();
    expect([res.status, data.code]).toEqual([503, "azure_unconfigured"]);
    expect(data.debug.azure).toMatchObject({ status: 401, errorBody: "Access denied" });
    expect(data.debug.accepted).toBeNull();

    const bad = await (await worker.fetch(post("/pronounce", pronBody({ debug: true, audio: "AAAA" })), azureEnv(), ctx)).json();
    expect(bad.code).toBe("audio_invalid");
    expect(bad.debug.azure).toBeNull();
    expect(bad.debug.audio.validWav).toBe(false);
  });
});

describe("/pronounce/coach", () => {
  const phon = [{ ph: "p", accuracy: 95 }, { ph: "ɔ", accuracy: 90 }, { ph: "ʁ", accuracy: 38 }, { ph: "t", accuracy: 92 }, { ph: "e", accuracy: 80 }];
  const coachBody = { referenceText: "la rue", level: "A1/A2", words: [{ word: "rue", accuracy: 42, error: "Mispronunciation", phonemes: [{ ph: "ʁ", accuracy: 30 }, { ph: "y", accuracy: 55 }] }, { word: "la", accuracy: 95, error: "None" }] };
  const reply = (tips, usage = { input_tokens: 200, output_tokens: 40 }) => new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ tips }) }], usage }));

  it("sends only weak words with their measured sounds and the level, and returns one short tip", async () => {
    upstream.mockResolvedValueOnce(reply([{ word: "rue", tip: "Si r-en bak i halsen, som en lett gurgling." }]));
    const kv = makeKV();
    const res = await worker.fetch(post("/pronounce/coach", coachBody), makeEnv(kv), ctx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ summary: "", tips: [{ word: "rue", focus: "rue", tip: "Si r-en bak i halsen, som en lett gurgling." }] });
    const sent = JSON.parse(upstream.mock.calls[0][1].body);
    expect(sent.model).toBe("claude-haiku-4-5-20251001");
    expect(sent.output_config.format.type).toBe("json_schema");
    expect(sent.output_config.format.schema.properties.tips.items.required).toEqual(["word", "tip"]);
    expect(sent.system).toContain("Aldri råd om trykk");
    expect(sent.messages[0].content).toContain("Nivå: A1/A2. Maks 1 råd.");
    expect(sent.messages[0].content).toContain("rue: 42 lyder [ʁ:30 y:55]");
    expect(sent.messages[0].content).not.toContain("la:");
    expect([...kv._m.keys()].some(k => k.startsWith("budget:"))).toBe(true);
  });

  it("enforces the tip count per level, the 12-word limit and no stress advice, whatever the model says", async () => {
    const body = { referenceText: "porter le livre", level: "A1", words: [{ word: "porter", accuracy: 66, phonemes: phon }, { word: "livre", accuracy: 70, phonemes: phon }] };
    const long = "Legg tungen langt bak og la r-en skrape lett i halsen mens du holder leppene helt avslappet og stille";
    upstream.mockImplementation(async () => reply([{ word: "porter", tip: long }, { word: "porter", tip: "Legg trykk på siste stavelse: por-TÉ." }, { word: "livre", tip: "Ok." }]));
    const a1 = await (await worker.fetch(post("/pronounce/coach", body), makeEnv(), ctx)).json();
    expect(a1.tips).toHaveLength(1);
    expect(a1.tips[0].tip.split(" ").filter(w => w !== "…").length).toBeLessThanOrEqual(12);
    expect(a1.tips[0].tip.endsWith("…")).toBe(true);

    const b1 = await (await worker.fetch(post("/pronounce/coach", { ...body, level: "B1" }), makeEnv(), ctx)).json();
    expect(b1.tips.map(t => t.tip)).not.toContain("Legg trykk på siste stavelse: por-TÉ.");
    expect(b1.tips.length).toBeLessThanOrEqual(3);
    expect(JSON.parse(upstream.mock.calls[1][1].body).messages[0].content).toContain("Maks 3 råd");

    // Unknown level strings fall back to the beginner default.
    await worker.fetch(post("/pronounce/coach", { ...body, level: "<script>" }), makeEnv(), ctx);
    expect(JSON.parse(upstream.mock.calls[2][1].body).messages[0].content).toContain("Nivå: A1/A2. Maks 1 råd.");
  });

  it("does not call the model when no word is weak", async () => {
    const res = await worker.fetch(post("/pronounce/coach", { referenceText: "la", words: [{ word: "la", accuracy: 92 }] }), makeEnv(), ctx);
    expect(await res.json()).toEqual({ summary: "", tips: [] });
    expect(upstream).not.toHaveBeenCalled();
  });

  it("is gated by the Claude budget and rejects empty input", async () => {
    const kv = makeKV();
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" }).format(new Date());
    kv._m.set(`budget:${d}`, "5");
    const res = await worker.fetch(post("/pronounce/coach", coachBody), makeEnv(kv), ctx);
    expect(res.status).toBe(429);
    resetMemoryLimits(); // the next call goes to a Worker with another, empty KV
    const bad = await worker.fetch(post("/pronounce/coach", { referenceText: "x", words: [] }), makeEnv(), ctx);
    expect(bad.status).toBe(400);
  });

  it("retries without structured outputs if the API rejects the parameter", async () => {
    upstream.mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "output_config" } }), { status: 400 }));
    upstream.mockResolvedValueOnce(new Response(JSON.stringify({ content: [{ type: "thinking", thinking: "" }, { type: "text", text: JSON.stringify({ tips: [{ word: "rue", tip: "Si y med runde lepper." }] }) }] })));
    const res = await worker.fetch(post("/pronounce/coach", coachBody), makeEnv(), ctx);
    expect((await res.json()).tips[0].tip).toBe("Si y med runde lepper.");
    const second = JSON.parse(upstream.mock.calls[1][1].body);
    expect(second.output_config).toBeUndefined();
    expect(second.system).toContain("Svar KUN med JSON");
  });

  it("returns empty tips instead of failing when the model output is not JSON", async () => {
    upstream.mockResolvedValueOnce(new Response(JSON.stringify({ content: [{ type: "text", text: "Bra jobbet!" }] })));
    const res = await worker.fetch(post("/pronounce/coach", coachBody), makeEnv(), ctx);
    expect(await res.json()).toEqual({ summary: "", tips: [] });
  });
});

describe("pronunciation language", () => {
  let azure;
  beforeEach(() => {
    azure = vi.fn(async () => new Response(JSON.stringify(AZURE_OK), { status: 200 }));
    vi.stubGlobal("fetch", vi.fn((url, init) => (isAzure(url) ? azure(url, init) : upstream(url, init))));
  });
  const pronounce = (over, env = azureEnv()) => worker.fetch(post("/pronounce", pronBody(over)), env, ctx);

  it("is byte-identical for French with and without the field", async () => {
    const without = await (await pronounce({})).text();
    const withFr = await (await pronounce({ language: "fr-FR" })).text();
    expect(withFr).toBe(without);
    expect(without).not.toContain("language");
    const [a, b] = azure.mock.calls;
    expect(b[0]).toBe(a[0]);
    expect(a[0]).toContain("language=fr-FR");
    expect(b[1].headers).toEqual(a[1].headers);
  });

  it("scores de-CH with the de-DE locale, echoes the language and never returns ß", async () => {
    azure.mockResolvedValue(new Response(JSON.stringify({
      ...AZURE_OK,
      NBest: [{ ...AZURE_OK.NBest[0], Display: "Straße.", Words: [{ Word: "straße", AccuracyScore: 80, ErrorType: "None" }] }],
    })));
    const data = await (await pronounce({ language: "de-CH", referenceText: "Strasse" })).json();
    expect(azure.mock.calls[0][0]).toContain("language=de-DE");
    expect(data.language).toBe("de-CH");
    expect(data.recognized).toBe("Strasse.");
    expect(data.words[0].word).toBe("strasse");
  });

  it("uses de-DE on the retry too and names the language on no_speech", async () => {
    azure.mockImplementation(async () => new Response(JSON.stringify({ RecognitionStatus: "NoMatch" })));
    const res = await pronounce({ language: "de-CH", referenceText: "das Haus" });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ code: "no_speech", language: "de-CH" });
    expect(azure.mock.calls).toHaveLength(2);
    for (const [url] of azure.mock.calls) expect(url).toContain("language=de-DE");
  });

  it("rejects languages outside the allowlist without calling Azure", async () => {
    for (const language of ["en-US", "de-DE", "toString", "__proto__", "fr-FR&x=1", "", null, 1, ["de-CH"]]) {
      const res = await pronounce({ language });
      expect(res.status, JSON.stringify(language)).toBe(400);
      expect((await res.json()).code).toBe("bad_request");
    }
    expect(azure).not.toHaveBeenCalled();
  });

  const coachBody = (over) => ({ referenceText: "ich", words: [{ word: "ich", accuracy: 40 }], ...over });
  const coach = (over) => worker.fetch(post("/pronounce/coach", coachBody(over)), makeEnv(), ctx);
  const sentSystem = (i) => JSON.parse(upstream.mock.calls[i][1].body).system;

  it("coaches each language with its own prompt", async () => {
    await coach({});
    await coach({ language: "fr-FR" });
    await coach({ language: "de-CH" });
    expect(sentSystem(1)).toBe(sentSystem(0));
    expect(sentSystem(0)).toContain("lærer fransk");
    expect(sentSystem(2)).toContain("Schweizer Hochdeutsch");
    expect(sentSystem(2)).toContain("aldri «ß»");
    expect(sentSystem(2)).not.toMatch(/fransk|Pierre/);
  });

  it("replaces ß in German tips", async () => {
    upstream.mockResolvedValueOnce(new Response(JSON.stringify({
      content: [{ type: "text", text: JSON.stringify({ tips: [{ word: "Straße", tip: "Si «Straße» med sj." }] }) }],
    })));
    const data = await (await coach({ language: "de-CH" })).json();
    expect(JSON.stringify(data)).not.toContain("ß");
    expect(data.tips[0].word).toBe("Strasse");
  });

  it("rejects an unknown coach language without calling Claude", async () => {
    expect((await coach({ language: "en-US" })).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
});

describe("push test diagnostic", () => {
  const cors = {};
  const ep = "https://fcm.googleapis.com/fcm/send/abc";
  it("reports missing VAPID secrets", async () => {
    const r = await handlePushTest({ endpoint: ep }, makeEnv(), cors);
    expect((await r.json()).code).toBe("no_vapid");
  });
  it("reports an unknown subscription", async () => {
    const env = { ...makeEnv(), VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_KEY: "y" };
    const r = await handlePushTest({ endpoint: ep }, env, cors);
    expect((await r.json()).code).toBe("not_subscribed");
  });
  it("rejects non-push endpoints", async () => {
    const r = await handlePushTest({ endpoint: "https://evil.example/x" }, makeEnv(), cors);
    expect(r.status).toBe(400);
  });
});

describe("push reminder content", () => {
  it("counts days to the Tour de France start", () => {
    expect(daysToGoal("2027-07-01")).toBe(1);
    expect(daysToGoal("2026-12-10")).toBe(204);
    expect(daysToGoal("2026-12-09", "2027-06-05")).toBe(178);
  });
  it("replaces the old interview default with the Tour date", () => {
    expect(reminderBody({ streak: 0, interviewDate: "2027-05-30" }, "2026-12-10")).toContain("204 dager til Tour de France");
    expect(reminderBody({ streak: 0, interviewDate: "2027-07-10" }, "2027-07-01")).toContain("9 dager til Tour de France");
  });
  it("treats a finished session or a reached answer goal as done", () => {
    expect(dayIsDone(null)).toBe(false);
    expect(dayIsDone({ sessionDone: true, todayAnswers: 0, dailyGoal: 40 })).toBe(true);
    expect(dayIsDone({ todayAnswers: 40, dailyGoal: 40 })).toBe(true);
    expect(dayIsDone({ todayAnswers: 5, dailyGoal: 40 })).toBe(false);
  });
  it("mentions the streak on some days and the countdown on others", () => {
    const w = { streak: 9 };
    const bodies = new Set(["2026-12-08", "2026-12-09"].map(d => reminderBody(w, d)));
    expect([...bodies].some(b => b.includes("9 dager"))).toBe(true);
    expect([...bodies].some(b => b.includes("dager til Tour de France"))).toBe(true);
  });
  it("falls back to a plain nudge after the start date", () => {
    expect(reminderBody(null, "2027-07-10")).toBe("Dagens økt venter. 10–15 minutter holder.");
  });
});

describe("/voice correction language", () => {
  it.each(["fr", "de-CH"])("asks for a Norwegian explanation (%s)", async (language) => {
    await worker.fetch(post("/voice", { userMessage: "Hei", history: [], language }), makeEnv(), ctx);
    const sent = JSON.parse(globalThis.fetch.mock.calls.at(-1)[1].body);
    expect(sent.system).toContain("kort forklaring på norsk");
  });
});

// ── Neural speech (/tts) ───────────────────────────────────────────────────

describe("/tts", () => {
  const isTts = (url) => String(url).includes("tts.speech.microsoft.com");
  const mp3 = () => new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
  let azure;
  beforeEach(() => {
    azure = vi.fn(async () => mp3());
    vi.stubGlobal("fetch", vi.fn((url, init) => (isTts(url) ? azure(url, init) : upstream(url, init))));
  });

  it("asks Azure for the clip in the chosen voice and returns the audio", async () => {
    const res = await worker.fetch(post("/tts", { text: "L'écart est d'une minute & <vingt>.", voice: "fr-FR-DeniseNeural" }), azureEnv(), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
    const [url, init] = azure.mock.calls[0];
    expect(url).toBe("https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1");
    expect(init.headers["Ocp-Apim-Subscription-Key"]).toBe("azkey");
    expect(init.headers["X-Microsoft-OutputFormat"]).toContain("mp3");
    expect(init.body).toContain("<voice name='fr-FR-DeniseNeural'>");
    expect(init.body).toContain("L&apos;écart est d&apos;une minute &amp; &lt;vingt&gt;.");
    expect(upstream).not.toHaveBeenCalled(); // never an Anthropic call
  });

  it("uses the first listed voice for an unknown or missing one", async () => {
    await worker.fetch(post("/tts", { text: "Bonjour", voice: "en-US-EvilNeural'><break/>" }), azureEnv(), ctx);
    await worker.fetch(post("/tts", { text: "Bonjour" }), azureEnv(), ctx);
    for (const [, init] of azure.mock.calls) expect(init.body).toContain("<voice name='fr-FR-HenriNeural'>");
  });

  it("rejects bad input without calling Azure", async () => {
    for (const body of [{}, { text: "" }, { text: "   " }, { text: 5 }, { text: "a".repeat(401) }, { text: "Hallo", language: "de-CH" }, { text: "Bonjour", language: 3 }]) {
      const res = await worker.fetch(post("/tts", body), azureEnv(), ctx);
      expect(res.status).toBe(400);
      expect((await res.json()).code).toBe("bad_request");
    }
    expect(azure).not.toHaveBeenCalled();
  });

  it("requires origin and token like the other routes", async () => {
    const bad = await worker.fetch(post("/tts", { text: "Bonjour" }, { "X-App-Token": "nope" }), azureEnv(), ctx);
    expect(bad.status).toBe(403);
    const noOrigin = await worker.fetch(new Request("https://w.example/tts", { method: "POST", body: "{}" }), azureEnv(), ctx);
    expect(noOrigin.status).toBe(403);
    expect(azure).not.toHaveBeenCalled();
  });

  it("answers 503 tts_unconfigured without a key, with a bad region, or when Azure refuses the key", async () => {
    const noKey = await worker.fetch(post("/tts", { text: "Bonjour" }), makeEnv(), ctx);
    expect(noKey.status).toBe(503);
    const badRegion = await worker.fetch(post("/tts", { text: "Bonjour" }), { ...azureEnv(), AZURE_SPEECH_REGION: "evil.example/x" }, ctx);
    expect(badRegion.status).toBe(503);
    expect(azure).not.toHaveBeenCalled();
    azure.mockResolvedValueOnce(new Response("no", { status: 401 }));
    const refused = await worker.fetch(post("/tts", { text: "Bonjour" }), azureEnv(), ctx);
    expect(refused.status).toBe(503);
    expect((await refused.json()).code).toBe("tts_unconfigured");
  });

  it("answers 502 tts_error when Azure fails, and counts the call but no characters", async () => {
    const kv = makeKV();
    azure.mockResolvedValueOnce(new Response("boom", { status: 500 }));
    const res = await worker.fetch(post("/tts", { text: "Bonjour" }), azureEnv(kv), ctx);
    expect(res.status).toBe(502);
    expect((await res.json()).code).toBe("tts_error");
    const day = [...kv._m.entries()].find(([k]) => /^tts:\d{4}-\d{2}-\d{2}$/.test(k));
    expect(day[1]).toBe("1,0");
    azure.mockRejectedValueOnce(new Error("network"));
    const down = await worker.fetch(post("/tts", { text: "Bonjour" }), azureEnv(kv), ctx);
    expect(down.status).toBe(502);
  });

  it("counts characters per day and month and stops at the daily cap", async () => {
    const kv = makeKV(), env = azureEnv(kv);
    const text = "a".repeat(400);
    let last;
    for (let i = 0; i < 50; i++) last = await worker.fetch(post("/tts", { text }, { "CF-Connecting-IP": `7.7.${i}.1` }), env, ctx);
    expect(last.status).toBe(200);
    const keys = [...kv._m.keys()];
    expect(kv._m.get(keys.find(k => /^tts:\d{4}-\d{2}-\d{2}$/.test(k)))).toBe("50,20000");
    expect(kv._m.get(keys.find(k => /^tts-month:\d{4}-\d{2}$/.test(k)))).toBe("50,20000");
    const over = await worker.fetch(post("/tts", { text: "Bonjour" }, { "CF-Connecting-IP": "7.8.1.1" }), env, ctx);
    expect(over.status).toBe(429);
    expect((await over.json()).code).toBe("tts_daily_limit");
    expect(azure).toHaveBeenCalledTimes(50);
  });

  it("stops at the monthly cap", async () => {
    const kv = makeKV();
    const env = azureEnv(kv);
    await worker.fetch(post("/tts", { text: "Bonjour" }), env, ctx); // creates today's keys
    const monthKey = [...kv._m.keys()].find(k => k.startsWith("tts-month:"));
    kv._m.set(monthKey, "900,449998");
    const res = await worker.fetch(post("/tts", { text: "Bonjour" }), env, ctx);
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("tts_monthly_limit");
  });

  it("limits requests per minute from one address", async () => {
    const env = azureEnv();
    const from = { "CF-Connecting-IP": "6.6.6.6" };
    let last;
    for (let i = 0; i < 18; i++) last = await worker.fetch(post("/tts", { text: "Bonjour" }, from), env, ctx);
    expect(last.status).toBe(200);
    last = await worker.fetch(post("/tts", { text: "Bonjour" }, from), env, ctx);
    expect(last.status).toBe(429);
    expect((await last.json()).code).toBe("rate_limited");
  });
});
