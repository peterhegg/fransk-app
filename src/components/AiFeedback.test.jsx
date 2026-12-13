import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("../api.js", () => ({ proxyFetch: vi.fn(), apiErrorText: () => "Daglig grense er nådd." }));

const { proxyFetch } = await import("../api.js");
const { default: AiFeedback } = await import("./AiFeedback.jsx");

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Roots are unmounted after each test so React never commits once the test
// environment is gone (slow CI runs otherwise throw "window is not defined").
const roots = [];
afterEach(() => { act(() => roots.splice(0).forEach((r) => r.unmount())); });

async function ask(response) {
  proxyFetch.mockReturnValueOnce(response);
  const container = document.createElement("div");
  const root = createRoot(container);
  roots.push(root);
  act(() => root.render(<AiFeedback isOnline resetKey="a" buildPrompt={() => "p"} />));
  await act(async () => { container.querySelector("button").click(); });
  return container;
}

describe("AiFeedback errors", () => {
  it("says so in plain Norwegian when nothing comes back, and keeps the button", async () => {
    const c = await ask(Promise.reject(new Error("Failed to fetch")));
    expect(c.querySelector("[role=alert]").textContent).toBe("Fikk ikke svar. Prøv igjen.");
    expect(c.querySelector("button")).not.toBeNull();
  });

  it("explains an error answer from the service", async () => {
    const c = await ask(Promise.resolve({ ok: false, status: 429, json: async () => ({}) }));
    expect(c.querySelector("[role=alert]").textContent).toBe("Daglig grense er nådd.");
  });

  const reply = (text) => Promise.resolve({ ok: true, json: async () => ({ content: [{ type: "text", text }] }) });

  it("shows a hint whose text contains a closing brace", async () => {
    const c = await ask(reply('{"forklaring":"Bruk {le} foran hankjønn.","huskeregel":"le = han"}'));
    expect(c.textContent).toContain("Bruk {le} foran hankjønn.");
    expect(c.textContent).toContain("le = han");
  });

  it("never renders non-text fields from the AI as content", async () => {
    const c = await ask(reply('{"forklaring":{"x":1},"huskeregel":["a"]}'));
    expect(c.querySelector("[role=alert]").textContent).toBe("Fikk ikke svar. Prøv igjen.");
  });
});
