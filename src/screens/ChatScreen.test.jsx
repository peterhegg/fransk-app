import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.HTMLElement.prototype.scrollIntoView = () => {};

let root, container;

async function render(lang, mode) {
  localStorage.setItem("sprakappen-lang", lang);
  vi.resetModules();
  const { default: ChatScreen } = await import("./ChatScreen.jsx");
  await act(async () => root.render(
    <ChatScreen mode={{ id: mode, label: "Chat" }} words={[]} setWords={() => {}} isOnline speak={() => {}} setSessionMsgs={() => {}} onNav={() => {}} />
  ));
}

beforeEach(() => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const bubble = () => container.querySelector(".chat-text").textContent;

describe("ChatScreen starter message", () => {
  for (const [lang, name] of [["fr", "fransk"], ["de-CH", "tysk"]]) {
    for (const mode of ["teksthjelp", "fri"]) {
      it(`names ${name} in ${mode} mode`, async () => {
        await render(lang, mode);
        expect(bubble()).toContain(name);
        if (lang !== "fr") expect(bubble()).not.toMatch(/fransk/i);
      });
    }
  }
});

describe("ChatScreen touch targets", () => {
  it("has 44px speak buttons, book toggle and send", async () => {
    await render("de-CH", "teksthjelp");
    const byText = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent.includes(text));
    for (const label of ["Spill av", "Spill av sakte"]) {
      const button = container.querySelector(`button[aria-label="${label}"]`);
      expect(button.style.minHeight).toBe("44px");
      expect(button.style.minWidth).toBe("44px");
    }
    expect(byText("bøkene").style.minHeight).toBe("44px");
    expect(byText("Send").style.minHeight).toBe("44px");
  });
});

describe("ChatScreen older messages and tap to hear", () => {
  it("does not bottom-align the scroll area, which hides older messages", async () => {
    await render("fr", "fri");
    const bubbleBox = container.querySelector(".chat-text").parentElement;
    expect(bubbleBox.style.marginTop).toBe("auto");
    expect(bubbleBox.parentElement.style.justifyContent).toBe("");
  });

  it("can play a book sentence without filling it in", async () => {
    await render("fr", "teksthjelp");
    await act(async () => [...container.querySelectorAll("button")].find((b) => b.textContent.includes("bøkene")).click());
    const hear = container.querySelector('button[aria-label^="Hør: "]');
    await act(async () => hear.click());
    expect(container.querySelector("textarea").value).toBe("");
  });
});
