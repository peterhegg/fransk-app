import { describe, it, expect } from "vitest";
import sentence from "./SentenceTranslationScreen.jsx?raw";
import build from "./ByggSetningenScreen.jsx?raw";
import scramble from "./OrdstokkenScreen.jsx?raw";

const sources = { sentence, build, scramble };

describe("writing exercises follow the active language", () => {
  it.each(Object.keys(sources))("%s has no hardcoded French text or flag", (name) => {
    expect(sources[name]).not.toMatch(/fransk(?!-)|franske|🇫🇷|passé composé|imparfait|subjonctif/i);
  });
});

describe("Oversett setningen asks the AI in the active language", () => {
  it("sends a German prompt with no French in it when German is active", async () => {
    const { vi } = await import("vitest");
    const { act, createElement } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const sent = [];
    vi.resetModules();
    vi.doMock("../api.js", () => ({
      proxyFetch: vi.fn(async (body) => { sent.push(body); return { ok: true, json: async () => ({ content: [{ text: "[]" }] }) }; }),
      apiErrorText: () => "", SERVICE_UNREACHABLE_MSG: "",
    }));
    localStorage.setItem("sprakappen-lang", "de-CH");
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    try {
      const { default: Screen } = await import("./SentenceTranslationScreen.jsx");
      const container = document.createElement("div");
      const root = createRoot(container);
      const words = [{ fr: "das Haus", no: "huset" }, { fr: "gehen", no: "å gå" }];
      await act(async () => { root.render(createElement(Screen, { words, grammarWords: [], isOnline: true, onBack() {}, speak() {}, onNav() {} })); });
      act(() => root.unmount());
      expect(sent.length).toBeGreaterThan(0);
      const text = JSON.stringify(sent[0]);
      expect(text).toMatch(/German|tysk/i);
      expect(text).not.toMatch(/fransk|French|français|passé composé|imparfait|subjonctif/i);
    } finally {
      localStorage.removeItem("sprakappen-lang");
      vi.doUnmock("../api.js");
      vi.resetModules();
    }
  });
});
