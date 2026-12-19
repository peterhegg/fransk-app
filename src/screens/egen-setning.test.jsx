import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const calls = [];
let answer;
vi.mock("../api.js", async (load) => ({
  ...(await load()),
  proxyFetch: vi.fn((body, options) => {
    calls.push({ body, signal: options.signal });
    return answer(body);
  }),
}));

import EgenSetningScreen from "./EgenSetningScreen.jsx";
import { loadActivityLog } from "../utils.jsx";
import { SERVICE_UNREACHABLE_MSG } from "../api.js";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const respond = (text, status = 200) => Promise.resolve(new Response(JSON.stringify({ content: [{ type: "text", text }] }), { status }));
const reply = (fixed, ok = true, why = "Fordi det er slik.") => () => respond(JSON.stringify({ errors: ok ? [] : ["x"], fixed, ok, why }));
const bank = [
  ...["manger", "parler", "chanter"].map((w, i) => ({ id: i + 1, fr: w, no: `å ${i}`, points: 4 })),
  ...["pomme", "chien", "vélo"].map((w, i) => ({ id: i + 10, fr: w, no: `tingen ${i}`, points: 4, forms: [[`le ${w}`, "n"]] })),
];

let root, container;
const button = label => [...container.querySelectorAll("button")].find(b => b.textContent === label);
const click = label => act(async () => { button(label).click(); });
const field = () => container.querySelector("textarea");
const type = value => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field(), value);
  field().dispatchEvent(new Event("input", { bubbles: true }));
});
const enter = () => act(async () => { field().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
const feedback = () => [...container.querySelectorAll("[data-feedback]")].map(n => n.dataset.feedback);
const render = (words, isOnline = true) => act(async () => {
  root.render(<EgenSetningScreen words={words} grammarWords={[]} isOnline={isOnline} speak={() => {}} onBack={() => {}} onNav={() => {}} />);
});

beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  answer = reply("Je mange une pomme.");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe("Min egen setning", () => {
  it("shows the real number when too few words fit", async () => {
    await render(bank.slice(0, 2));
    expect(container.textContent).toContain("Du trenger minst 6 enkeltord. Nå har du 2.");
  });

  it("shows two words, sends with Enter and shows what was approved", async () => {
    const before = JSON.stringify(bank);
    await render(bank);
    expect(container.querySelectorAll("[data-word]")).toHaveLength(2);
    expect(button("Sjekk svar").disabled).toBe(true);
    expect(field().getAttribute("spellcheck")).toBe("false");
    await type("je mange une pomme");
    await enter();
    expect(calls).toHaveLength(1);
    expect(feedback()).toEqual(["correct"]);
    expect(container.textContent).toContain("Du svarte: je mange une pomme");
    expect(container.textContent).toContain("Godkjent: Je mange une pomme.");
    expect(container.querySelector("[data-why]").textContent).toBe("Fordi det er slik.");
    expect(field()).toBeNull();
    expect(loadActivityLog()[0].sentences).toBe(1);
    expect(JSON.stringify(bank)).toBe(before);
    expect(button("Neste")).toBeTruthy();
  });

  it("has the correction typed once more, without changing the score", async () => {
    answer = reply("Je mange une pomme.", true);
    await render(bank);
    await type("Je manges une pomme");
    await click("Sjekk svar");
    expect(feedback()).toEqual(["wrong"]);
    expect(button("Neste")).toBeFalsy();
    await type("Je manges une pomme");
    await click("Sjekk svar");
    expect(feedback()).toEqual(["wrong", "retry"]);
    await type("je mange une pomme");
    await enter();
    expect(container.textContent).toContain("Riktig skrevet!");
    expect(button("Neste")).toBeTruthy();
    expect(loadActivityLog()[0]?.sentences).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  it.each([
    ["broken JSON", () => respond("oi"), "Svaret kunne ikke leses. Prøv igjen."],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch")), SERVICE_UNREACHABLE_MSG],
    ["a timeout", () => Promise.reject(new DOMException("late", "AbortError")), SERVICE_UNREACHABLE_MSG],
    ["the daily limit", () => Promise.resolve(new Response('{"error":"Daily budget reached"}', { status: 429 })), "Daglig grense er nådd."],
  ])("keeps the sentence after %s", async (_, failure, message) => {
    answer = failure;
    await render(bank);
    await type("Je mange une pomme");
    await click("Sjekk svar");
    expect(container.querySelector("[role=alert]").textContent).toContain(message);
    expect(field().value).toBe("Je mange une pomme");
    expect(feedback()).toEqual([]);
    answer = reply("Je mange une pomme.");
    await click("Prøv igjen");
    expect(feedback()).toEqual(["correct"]);
  });

  it("does not call anything offline", async () => {
    await render(bank, false);
    await type("Je mange");
    await click("Sjekk svar");
    expect(calls).toHaveLength(0);
    expect(container.textContent).toContain("Ingen internettforbindelse.");
    expect(field().value).toBe("Je mange");
  });

  it("sends once while waiting and aborts when leaving", async () => {
    answer = () => new Promise(() => {});
    await render(bank);
    await type("Je mange");
    await enter();
    await enter();
    expect(calls).toHaveLength(1);
    expect(button("Sjekker…").disabled).toBe(true);
    expect(field().readOnly).toBe(true);
    await act(async () => { root.unmount(); });
    expect(calls[0].signal.aborted).toBe(true);
    root = createRoot(container);
  });

  it("ends after five tasks and logs the session", async () => {
    await render(bank);
    for (let i = 0; i < 5; i++) {
      await type("Je mange une pomme");
      await click("Sjekk svar");
      await click(i === 4 ? "Se resultat" : "Neste");
    }
    expect(container.textContent).toContain("Runden er ferdig!");
    expect(loadActivityLog()[0].games).toBe(5);
    expect(loadActivityLog()[0].sentences).toBe(5);
  });
});

describe("Min egen setning: the rewrite field stays visible", () => {
  let scrolled;
  beforeEach(() => {
    scrolled = [];
    Element.prototype.scrollIntoView = function (options) { scrolled.push({ node: this, options }); };
  });
  afterEach(() => { delete Element.prototype.scrollIntoView; });
  const rewriteScrolls = () => scrolled.filter(s => s.node.hasAttribute("data-rewrite"));

  it("scrolls the new field up inside the scroll area after a wrong answer and after a failed rewrite", async () => {
    answer = reply("Je mange une pomme.", false);
    await render(bank);
    await type("je manger pomme");
    await enter();
    expect(rewriteScrolls()).toHaveLength(1);
    expect(rewriteScrolls()[0].options).toEqual({ block: "end" });
    const block = container.querySelector("[data-rewrite]");
    expect(block.querySelector("textarea")).toBe(field());
    // The button row is outside the scroll area, so it cannot cover the field.
    expect(block.closest("main")).toBeTruthy();
    expect(container.querySelector("[data-action-bar]").closest("main")).toBeNull();
    await type("feil igjen");
    expect(rewriteScrolls()).toHaveLength(1);
    await enter();
    expect(rewriteScrolls()).toHaveLength(2);
  });

  it("keeps the focused field in view when the screen keyboard resizes the view", async () => {
    const viewport = new EventTarget();
    Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
    try {
      await render(bank);
      const resize = () => act(async () => { viewport.dispatchEvent(new Event("resize")); });
      await resize();
      expect(scrolled).toHaveLength(0);
      field().focus();
      await resize();
      // "nearest": no scroll while the field is already in sight, so the screen does not jump.
      expect(scrolled.at(-1)).toEqual({ node: field(), options: { block: "nearest" } });
    } finally {
      delete window.visualViewport;
    }
  });
});
