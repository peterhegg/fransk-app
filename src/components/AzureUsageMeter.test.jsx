import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import AzureUsageMeter from "./AzureUsageMeter.jsx";
import { resetAzureUsageForTests } from "../pronunciation/usage.js";

globalThis.React = React; // vitest.config has no React plugin; components rely on the automatic runtime
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root, container;
const usageReply = (todaySeconds, monthSeconds, status = 200) => new Response(JSON.stringify({
  today: { calls: 2, seconds: todaySeconds, callsLimit: 400, secondsLimit: 1800 },
  month: { calls: 9, seconds: monthSeconds, secondsLimit: 16200 },
}), { status });
const mount = async (props = {}) => {
  await act(async () => { root.render(<AzureUsageMeter {...props} />); });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
};

beforeEach(() => {
  resetAzureUsageForTests();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

describe("AzureUsageMeter", () => {
  it("shows this month and today as text, with bars hidden from screen readers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => usageReply(180, 4320)));
    await mount();
    const group = container.querySelector('[role="group"]');
    expect(group.getAttribute("aria-label")).toBe("Bruk av uttalemåleren");
    expect(group.textContent).toContain("Azure denne måneden: 1,2 av 4,5 t");
    expect(group.textContent).toContain("I dag: 3 av 30 min");
    expect(group.textContent).toContain("Kan avvike litt fra Azure");
    expect(group.textContent).not.toContain("Snart");
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });

  it("renders nothing against a Worker without the route, or when offline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "Bad Request" }), { status: 400 })));
    await mount();
    expect(container.innerHTML).toBe("");
    resetAzureUsageForTests();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    await mount();
    expect(container.innerHTML).toBe("");
  });

  it("with onlyWhenLow stays hidden until a limit is close, then says so in words", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => usageReply(180, 4320)));
    await mount({ onlyWhenLow: true });
    expect(container.innerHTML).toBe("");

    resetAzureUsageForTests();
    vi.stubGlobal("fetch", vi.fn(async () => usageReply(180, 14000)));
    await act(async () => { root.unmount(); });
    root = createRoot(container);
    await mount({ onlyWhenLow: true });
    expect(container.textContent).toContain("3,9 av 4,5 t");
    expect(container.textContent).toContain("Snart brukt opp");
  });

  it("announces a used-up month", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => usageReply(180, 16200)));
    await mount();
    expect(container.textContent).toContain("⛔ Brukt opp");
    expect(container.querySelector('[role="status"]').textContent).toContain("Azure-kvoten for måneden er brukt");
  });
});
