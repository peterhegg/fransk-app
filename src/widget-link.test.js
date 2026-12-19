import { describe, it, expect, beforeEach } from "vitest";
import { widgetIdFromHash, widgetIdFromUrl, loadWidgetLinks, addWidgetLink, removeWidgetLink, takePendingWidgetId, takePendingWidget, isEmptyCopy, chromeLink, browserName, isWebView, tryOpenInChrome, widgetNotice, showWidgetNotice } from "./widget-link.js";

const id = (c) => c.repeat(24);

describe("widget link", () => {
  beforeEach(() => { localStorage.clear(); });

  it("reads the widget id from the hash, and nothing else", () => {
    expect(widgetIdFromHash(`#widget=${id("a")}`)).toBe(id("a"));
    expect(widgetIdFromHash("#nav")).toBeNull();
    expect(widgetIdFromHash("")).toBeNull();
    expect(widgetIdFromHash(`#widget=${id("a")}0`)).toBeNull();
    expect(widgetIdFromHash("#widget=<script>")).toBeNull();
    expect(widgetIdFromHash(`#widget=${id("A")}`)).toBeNull();
  });

  it("keeps the two newest ids, each once", () => {
    expect(loadWidgetLinks()).toEqual([]);
    addWidgetLink(id("a"));
    addWidgetLink(id("b"));
    expect(addWidgetLink(id("a"))).toEqual([id("b"), id("a")]);
    expect(addWidgetLink(id("c"))).toEqual([id("a"), id("c")]);
    expect(loadWidgetLinks()).toEqual([id("a"), id("c")]);
  });

  it("ignores ids that are not 24 hex characters, and broken storage", () => {
    expect(addWidgetLink("nope")).toEqual([]);
    localStorage.setItem("fransk-widget-links", JSON.stringify(["x", id("d"), 7]));
    expect(loadWidgetLinks()).toEqual([id("d")]);
    localStorage.setItem("fransk-widget-links", "{broken");
    expect(loadWidgetLinks()).toEqual([]);
  });

  it("has no pending id when the app was opened without a widget link", () => {
    expect(takePendingWidgetId()).toBeNull();
  });

  it("reads the id from the hash or from the query of the link to Chrome", () => {
    expect(widgetIdFromUrl({ hash: `#widget=${id("a")}`, search: "" })).toBe(id("a"));
    expect(widgetIdFromUrl({ hash: "", search: `?widget=${id("b")}` })).toBe(id("b"));
    expect(widgetIdFromUrl({ hash: "#nav", search: `?x=1&widget=${id("c")}` })).toBe(id("c"));
    expect(widgetIdFromUrl({ hash: "", search: "?widget=nope" })).toBeNull();
    expect(widgetIdFromUrl({ hash: "", search: "" })).toBeNull();
    expect(widgetIdFromUrl()).toBeNull();
  });

  it("removes a linked id", () => {
    addWidgetLink(id("a"));
    addWidgetLink(id("b"));
    expect(removeWidgetLink(id("a"))).toEqual([id("b")]);
    expect(removeWidgetLink(id("c"))).toEqual([id("b")]);
    expect(loadWidgetLinks()).toEqual([id("b")]);
  });

  it("knows an empty copy of the app from one with earlier days of practice", () => {
    const today = "2026-12-19";
    const store = (items) => ({ length: Object.keys(items).length, key: (i) => Object.keys(items)[i], getItem: (k) => items[k] ?? null });
    const log = (...dates) => JSON.stringify(dates.map((date) => ({ date, answers: 3 })));
    expect(isEmptyCopy(today, store({}))).toBe(true);
    expect(isEmptyCopy(today, store({ theme: "dark", "fransk-activity-log": log(today) }))).toBe(true);
    expect(isEmptyCopy(today, store({ "fransk-activity-log": log("2026-12-18", today) }))).toBe(false);
    // Another language's history counts too.
    expect(isEmptyCopy(today, store({ "fransk-activity-log": "[]", "de-CH:fransk-activity-log": log("2026-11-02") }))).toBe(false);
    // When in doubt it is the person's own app: the notice must not show there.
    expect(isEmptyCopy(today, store({ "fransk-activity-log": "{broken" }))).toBe(false);
    expect(isEmptyCopy(today, null)).toBe(false);
  });

  it("builds a link that Android opens in Chrome, with the id in the query", () => {
    expect(chromeLink(id("a"), { host: "peterhegg.github.io", pathname: "/fransk-app/" }))
      .toBe(`intent://peterhegg.github.io/fransk-app/?widget=${id("a")}#Intent;scheme=https;package=com.android.chrome;end`);
  });

  it("names the browser of a copy, and knows a WebView", () => {
    const android = "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) ";
    expect(browserName(android + "SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36")).toBe("Samsung Internet");
    expect(browserName("Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0")).toBe("Firefox");
    expect(browserName(android + "Chrome/131.0.0.0 Mobile Safari/537.36")).toBe("");
    expect(browserName()).toBe("");
    const webView = "Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
    expect(isWebView(webView)).toBe(true);
    expect(browserName(webView)).toBe("en innebygd nettleser");
    expect(isWebView(android + "Chrome/131.0.0.0 Mobile Safari/537.36")).toBe(false);
  });

  it("leaves for Chrome by itself only on Android, and never from a WebView", () => {
    const android = "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36";
    const loc = () => ({ host: "peterhegg.github.io", pathname: "/fransk-app/", href: "start" });
    const phone = loc();
    expect(tryOpenInChrome(id("a"), android, phone)).toBe(true);
    expect(phone.href).toBe(`intent://peterhegg.github.io/fransk-app/?widget=${id("a")}#Intent;scheme=https;package=com.android.chrome;end`);
    const mac = loc();
    expect(tryOpenInChrome(id("a"), "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131.0.0.0 Safari/537.36", mac)).toBe(false);
    expect(mac.href).toBe("start");
    const inApp = loc();
    expect(tryOpenInChrome(id("a"), android.replace("SM-S911B)", "SM-S911B; wv)"), inApp)).toBe(false);
    expect(inApp.href).toBe("start");
  });

  it("has no pending widget when the app was opened without a widget link", () => {
    expect(takePendingWidget()).toBeNull();
  });

  it("tells the notice's reader when the notice changes", () => {
    let calls = 0;
    const stop = widgetNotice.subscribe(() => { calls++; });
    showWidgetNotice({ id: id("a") });
    expect(widgetNotice.get()).toEqual({ id: id("a") });
    showWidgetNotice(null);
    expect(widgetNotice.get()).toBeNull();
    stop();
    showWidgetNotice({ id: id("b") });
    expect(calls).toBe(2);
    showWidgetNotice(null);
  });
});
