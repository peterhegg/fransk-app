// The pairing script without Cloudflare: a fake wrangler, Worker and terminal.

// @vitest-environment node
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import qrcode from "qrcode-generator";
import { beforeEach, test } from "vitest";
import worker, { resetMemoryLimits } from "../cloudflare-worker.js";
import { keyFromText } from "../src/device-key/deviceKeyFormat.js";
import { APP_URL, Stop, pairPhone, qrLines, secretName, workerUrlFrom } from "./koble-telefon.mjs";

const KEY = /[A-Za-z0-9_-]{43}/;
const PROXY = "https://fransk-proxy.someone.workers.dev";
const PAGE = `<meta content="default-src 'none'; connect-src 'self' ${PROXY} ; base-uri 'none'">`;
beforeEach(resetMemoryLimits);
const LOGGED_OUT = "In a non-interactive environment, it's necessary to set a CLOUDFLARE_API_TOKEN environment variable";

/** Everything around the script. `env` is the live Worker's; `wrangler secret put` writes to it. */
function world({ env = { CLIENT_TOKEN: "old" }, answers = [], loggedIn = true, oldWorker = false, putFails = false, ...terminal } = {}) {
  const w = { env, said: [], shown: null, wranglerArgs: [], stdin: [], asked: [] };
  w.deps = {
    name: "telefon",
    sleep: async () => {},
    fetch: async (url, options) => {
      if (url === APP_URL) return new Response(PAGE);
      assert.ok(url.startsWith(`${PROXY}/`), url);
      if (oldWorker) return Response.json({ error: "Invalid token" }, { status: 403 });
      return worker.fetch(new Request(url, options), w.env, { waitUntil() {} });
    },
    wrangler: async (args, stdin = "") => {
      w.wranglerArgs.push(args);
      w.stdin.push(stdin);
      const result = (code, output) => ({ code, output, version: "1.2.3" });
      if (!loggedIn) return result(1, LOGGED_OUT);
      if (args[1] === "list") return result(0, `notice\n${JSON.stringify(Object.keys(w.env).map((name) => ({ name })))}`);
      if (putFails) return result(1, `could not store ${stdin}`);
      w.env = { ...w.env, [args[2]]: stdin };
      return result(0, "Success");
    },
    terminal: {
      interactive: true,
      columns: () => 100,
      rows: () => 50,
      say: (line) => w.said.push(line),
      ask: async (q) => (w.asked.push(q), answers.shift() ?? true),
      showOnce: async (lines) => void (w.shown = lines),
      ...terminal,
    },
  };
  w.run = () => pairPhone(w.deps);
  return w;
}

/** Turns the terminal lines back into modules, one row per string, "#" for dark. */
const modules = (lines) => lines.flatMap((line) => {
  const cells = [...line.matchAll(/38;5;(\d+);48;5;(\d+)m▀/g)];
  return [1, 2].map((side) => cells.map((c) => (c[side] === "16" ? "#" : ".")).join(""));
});

/** The same code drawn straight from the library, with the four empty modules around it. */
function expected(text) {
  const qr = qrcode(0, "L");
  qr.addData(text, "Byte");
  qr.make();
  const n = qr.getModuleCount();
  const rows = Array.from({ length: n + 8 }, (_, r) =>
    Array.from({ length: n + 8 }, (_, c) => (r >= 4 && c >= 4 && r < n + 4 && c < n + 4 && qr.isDark(r - 4, c - 4) ? "#" : ".")).join(""));
  if (rows.length % 2) rows.push(".".repeat(n + 8));
  return rows;
}

test("the key goes to wrangler on stdin and to the screen as a code the app can scan, nowhere else", async () => {
  const w = world();
  await w.run();
  const key = w.env.DEVICE_KEY_TELEFON;
  assert.match(key, new RegExp(`^${KEY.source}$`));
  assert.deepEqual(w.stdin, ["", key]);
  assert.deepEqual(w.wranglerArgs[1], ["secret", "put", "DEVICE_KEY_TELEFON", "--name", "fransk-proxy"]);
  for (const text of [...w.said, ...w.asked, ...w.shown, ...w.wranglerArgs.flat()]) assert.ok(!text.includes(key));

  const link = `${APP_URL}#koble=${key}`;
  assert.deepEqual(modules(w.shown.filter((l) => l.includes("▀"))), expected(link));
  assert.equal(keyFromText(link), key);
});

test("a Worker from before device keys stops the script before anything is made", async () => {
  const w = world({ oldWorker: true });
  await assert.rejects(w.run(), (e) => e instanceof Stop && /støtter ikke nøkler ennå/.test(e.message));
  assert.deepEqual(w.wranglerArgs, []);
});

test("not logged in: says how, with the pinned version, and changes nothing", async () => {
  const w = world({ loggedIn: false });
  await assert.rejects(w.run(), (e) => e instanceof Stop && /npx wrangler@1\.2\.3 login/.test(e.message));
  assert.equal(w.wranglerArgs.length, 1);
});

test("the first key asks whether the app is updated, a second name does not, a known name asks first", async () => {
  const first = world({ answers: [false] });
  await assert.rejects(first.run(), /Ingenting er endret/);
  assert.deepEqual(Object.keys(first.env), ["CLIENT_TOKEN"]);

  const second = world({ env: { DEVICE_KEY_NETTBRETT: "x".repeat(43) } });
  await second.run();
  assert.deepEqual(second.asked, []);
  assert.equal(second.env.DEVICE_KEY_NETTBRETT, "x".repeat(43));

  const old = "y".repeat(43);
  const again = world({ env: { DEVICE_KEY_TELEFON: old }, answers: [false] });
  await assert.rejects(again.run(), /Ingenting er endret/);
  assert.equal(again.env.DEVICE_KEY_TELEFON, old);
});

test("a failed put never shows the key", async () => {
  const w = world({ putFails: true });
  await assert.rejects(w.run(), (e) => e instanceof Stop && e.message.includes("[nøkkel]") && !KEY.test(e.message));
  assert.equal(w.shown, null);
});

test("no terminal, or one too small for the code: stops before anything is made", async () => {
  for (const terminal of [{ interactive: false }, { columns: () => 40 }, { rows: () => 20 }]) {
    const w = world(terminal);
    await assert.rejects(w.run(), Stop);
    assert.deepEqual(w.wranglerArgs, []);
  }
});

test("names become secret names, and odd ones are refused", () => {
  assert.equal(secretName("telefon"), "DEVICE_KEY_TELEFON");
  assert.equal(secretName("Telefon-2"), "DEVICE_KEY_TELEFON_2");
  for (const bad of ["", "min telefon", "--force", "a_b", "nøkkel", "x".repeat(31)]) assert.throws(() => secretName(bad), Stop);
});

test("only our own Worker is accepted from the page", () => {
  assert.equal(workerUrlFrom(PAGE), PROXY);
  assert.equal(workerUrlFrom(`connect-src 'self' https://evil.workers.dev https://fransk-proxy.evil.com;`), null);
  assert.equal(workerUrlFrom("<html>"), null);
});

test("the code fits an ordinary terminal window", () => {
  const { lines, width } = qrLines(`${APP_URL}#koble=${"A".repeat(43)}`);
  assert.ok(width <= 60 && lines.length <= 30, `${width} × ${lines.length}`);
});

test("the wrangler version is written in the deploy workflow", async () => {
  const workflow = await readFile(new URL("../.github/workflows/deploy-worker.yml", import.meta.url), "utf8");
  assert.match(workflow, /wranglerVersion: "\d+\.\d+\.\d+"/);
});
