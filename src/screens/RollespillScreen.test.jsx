import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import RollespillScreen from "./RollespillScreen.jsx";
import { handleBackPress } from "../components/frame/backGuard.js";
import { proxyFetch } from "../api.js";
import { logSpeakingAnswer } from "../utils.jsx";

vi.mock("../api.js", () => ({ proxyFetch: vi.fn(), SERVICE_UNREACHABLE_MSG: "unreachable" }));
vi.mock("../utils.jsx", () => ({ loadUserProfile: () => ({}), logSpeakingAnswer: vi.fn() }));

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const reply = (body) => ({ ok: true, json: async () => ({ content: [{ type: "text", text: JSON.stringify(body) }] }) });
const turnReply = (text) => reply({ reply_fr: text, reply_no: "hei", options: [{ fr: "Un café.", no: "En kaffe." }], done: false });

let root, container, speak, onBack;
beforeEach(() => {
  onBack = vi.fn();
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
    root.render(<RollespillScreen words={[]} onBack={onBack} speak={speak} screen="rollespill" onNav={() => {}} />);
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
    expect(logSpeakingAnswer).toHaveBeenCalledTimes(1); // the failed try is not counted
  });

  it("treats an early done without a reply as a failed turn", async () => {
    await startCafe();
    proxyFetch.mockResolvedValueOnce(reply({ done: true, score: 5, comment: "Bra" }));
    await click("En kaffe.");
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(button("Hør: …")).toBeUndefined();
    expect(container.textContent).toContain("1/6");
    expect(logSpeakingAnswer).not.toHaveBeenCalled();
  });
});

const back = () => act(async () => { expect(handleBackPress()).toBe(true); });
const dialog = () => container.querySelector('[role="alertdialog"]');
const onList = () => container.textContent.includes("Velg en situasjon");

describe("RollespillScreen back button", () => {
  it("leaves directly from the scenario list and before anything is said", async () => {
    await act(async () => {
      root.render(<RollespillScreen words={[]} onBack={onBack} speak={speak} screen="rollespill" onNav={() => {}} />);
    });
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
    proxyFetch.mockResolvedValueOnce(turnReply("Bonjour !"));
    await click("På kafeen");
    await back();
    expect(dialog()).toBeNull();
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  it("asks after a reply, from the phone and on screen alike", async () => {
    await startCafe();
    proxyFetch.mockResolvedValueOnce(turnReply("Voilà."));
    await click("En kaffe.");
    await back();
    expect(dialog().textContent).toContain("Vil du avslutte øvelsen?");
    expect(dialog().textContent).toContain("Runden blir ikke lagret.");
    await back();
    expect(dialog()).toBeNull();
    await click("← Avslutt");
    expect(dialog()).not.toBeNull();
    expect(onBack).not.toHaveBeenCalled();
    await act(async () => { [...dialog().querySelectorAll("button")].find(b => b.textContent === "Avslutt").click(); });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("goes back to the scenario list while loading and drops the request", async () => {
    proxyFetch.mockReturnValueOnce(new Promise(() => {}));
    await act(async () => {
      root.render(<RollespillScreen words={[]} onBack={onBack} speak={speak} screen="rollespill" onNav={() => {}} />);
    });
    await click("På kafeen");
    await back();
    expect(onList()).toBe(true);
    expect(proxyFetch.mock.calls[0][1].signal.aborted).toBe(true);
    expect(onBack).not.toHaveBeenCalled();
  });

  it("goes from the result to the scenario list without asking", async () => {
    await startCafe();
    for (let i = 0; i < 4; i++) {
      proxyFetch.mockResolvedValueOnce(turnReply(`Oui ${i}.`));
      await click("En kaffe.");
    }
    proxyFetch.mockResolvedValueOnce(turnReply("Encore."));
    await click("En kaffe.");
    proxyFetch.mockResolvedValueOnce(reply({ done: true, score: 5, comment: "Bra" }));
    await click("En kaffe.");
    expect(container.textContent).toContain("5 / 6");
    await back();
    expect(dialog()).toBeNull();
    expect(onList()).toBe(true);
    expect(onBack).not.toHaveBeenCalled();
  });
});
