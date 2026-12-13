import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import RollespillScreen from "./RollespillScreen.jsx";
import { proxyFetch } from "../api.js";
import { logGameSession } from "../utils.jsx";

vi.mock("../api.js", () => ({ proxyFetch: vi.fn(), SERVICE_UNREACHABLE_MSG: "unreachable" }));
vi.mock("../utils.jsx", () => ({ loadUserProfile: () => ({}), logGameSession: vi.fn(), logDailyAnswer: vi.fn() }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const reply = (body) => ({ ok: true, json: async () => ({ content: [{ type: "text", text: JSON.stringify(body) }] }) });
const turnReply = (text) => reply({ reply_fr: text, reply_no: "hei", options: [{ fr: "Un café.", no: "En kaffe." }], done: false });

let root, container, speak;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  speak = vi.fn();
  proxyFetch.mockReset();
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.clearAllMocks(); });

const button = (label) => [...container.querySelectorAll("button")].find(b => b.getAttribute("aria-label") === label || b.textContent.includes(label));
const click = async (label) => { await act(async () => { button(label).click(); }); };
const sentMessages = (call) => proxyFetch.mock.calls[call][0].messages;

async function startCafe() {
  proxyFetch.mockResolvedValueOnce(turnReply("Bonjour !"));
  await act(async () => {
    root.render(<RollespillScreen words={[]} onBack={() => {}} speak={speak} screen="rollespill" onNav={() => {}} />);
  });
  await click("På kafeen");
}

describe("RollespillScreen", () => {
  it("speaks the AI line and an option without picking the option", async () => {
    await startCafe();
    await click("Hør: Bonjour !");
    await click("Hør: Un café.");
    expect(speak).toHaveBeenLastCalledWith("Un café.", 0.85);
    expect(proxyFetch).toHaveBeenCalledTimes(1);
  });

  it("says when the reply fails and resends the same turn", async () => {
    await startCafe();
    proxyFetch.mockRejectedValueOnce(new Error("offline"));
    await click("En kaffe.");
    expect(container.querySelector('[role="alert"]').textContent).toContain("Fikk ikke svar");
    proxyFetch.mockResolvedValueOnce(turnReply("Voilà."));
    await click("Prøv igjen");
    expect(sentMessages(2)).toEqual(sentMessages(1));
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent.split("Un café.")).toHaveLength(3); // user bubble + new option
    expect(container.textContent).toContain("2/6");
  });

  it("treats an early done without a reply as a failed turn", async () => {
    await startCafe();
    proxyFetch.mockResolvedValueOnce(reply({ done: true, score: 5, comment: "Bra" }));
    await click("En kaffe.");
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(button("Hør: …")).toBeUndefined();
    expect(container.textContent).toContain("1/6");
    expect(logGameSession).not.toHaveBeenCalled();
  });
});
