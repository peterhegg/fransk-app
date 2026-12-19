import { describe, it, expect, beforeEach } from "vitest";
import { widgetIdFromHash, loadWidgetLinks, addWidgetLink, takePendingWidgetId } from "./widget-link.js";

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
});
