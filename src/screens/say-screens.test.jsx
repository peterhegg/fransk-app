import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

globalThis.React = React; // vitest.config has no React plugin; components rely on the automatic runtime
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// No microphone, no Azure, no AI: recording is reported as unsupported (Web Speech
// fallback), recognition and the proxy are fakes.
const mic = { transcript: "" };
const proxyFetch = vi.fn();
vi.mock("../pronunciation/support.js", () => ({ recordingSupported: () => false }));
vi.mock("../hooks/useVoiceRecognition.jsx", () => ({
  micErrorText: () => "",
  useVoiceRecognition: () => ({ status: "idle", error: null, startListening: (onResult) => onResult(mic.transcript, { error: null }) }),
}));
vi.mock("../api.js", () => ({ proxyFetch: (...a) => proxyFetch(...a) }));
vi.mock("../tts.js", () => ({ speak: vi.fn(), stop: vi.fn(), isSpeaking: () => false, isSpeakingText: () => false }));

let root, container;
beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
  proxyFetch.mockReset();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const flush = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
const click = (label) => {
  const el = [...container.querySelectorAll("button")].find(b => b.textContent.includes(label));
  expect(el, `button "${label}"`).toBeTruthy();
  act(() => { el.click(); });
};
const feedback = () => container.querySelector("[data-feedback]")?.getAttribute("data-feedback");
const progress = () => container.querySelector('[role="progressbar"]').getAttribute("aria-valuetext");

async function renderScreen(file, lang, props) {
  localStorage.setItem("sprakappen-lang", lang);
  const { default: Screen } = await import(file);
  await act(async () => { root.render(<Screen onBack={() => {}} onNav={() => {}} speak={() => {}} isOnline {...props} />); });
  await flush();
}

describe("SayWordScreen", () => {
  it.each([
    ["fr", "fransk", "des amis", "amis"],
    ["de-CH", "tysk", "das Haus", "Haus"],
  ])("%s: names the language and ignores the article", async (lang, name, word, said) => {
    await renderScreen("./SayWordScreen.jsx", lang, { words: [{ id: 1, fr: word, no: "test" }] });
    expect(container.textContent).toContain(`Si ordet høyt på ${name}.`);
    mic.transcript = said;
    click("Si ordet");
    expect(feedback()).toBe("correct");
    expect(progress()).toBe("1 av 1");
    click("Se resultat");
    expect(container.textContent).toContain("Du har øvd på 1 ord.");
  });

  it("asks before leaving once a try is made", async () => {
    const onBack = vi.fn();
    await renderScreen("./SayWordScreen.jsx", "fr", { words: [{ id: 1, fr: "bonjour", no: "hei" }], onBack });
    mic.transcript = "zzzzzzzzzzzz";
    click("Si ordet");
    expect(feedback()).toBe("wrong");
    click("Tilbake");
    expect(onBack).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alertdialog"]')).toBeTruthy();
  });
});

describe("SaySentenceScreen", () => {
  const words = [{ fr: "Haus", no: "hus" }];
  const reply = (fr) => ({ json: async () => ({ content: [{ type: "text", text: JSON.stringify([{ no: "Norsk setning", fr }]) }] }) });

  it.each([
    ["fr", "A2/B1", "You are a French sentence generator.", ["fransktutor", "disse franske ordene", "høyt på fransk", "Passé composé, imparfait, konjunksjoner", "korrekt fransk oversettelse"]],
    ["de-CH", "A2/B1", "You are a Standard German as written in Switzerland (Schweizer Hochdeutsch), no dialect, no ß sentence generator.", ["tysktutor", "disse tyske ordene", "høyt på tysk", "Perfekt, Präteritum, konjunksjoner", "korrekt tysk oversettelse"]],
  ])("%s: asks for sentences in the active language", async (lang, level, system, parts) => {
    const { loadActiveLangId } = await import("../languages/index.js");
    localStorage.setItem("sprakappen-lang", lang);
    expect(loadActiveLangId()).toBe(lang);
    const { saveUserProfile, loadUserProfile } = await import("../utils.jsx");
    saveUserProfile({ ...loadUserProfile(), level });
    proxyFetch.mockResolvedValue(reply("Das Haus ist gross."));
    await renderScreen("./SaySentenceScreen.jsx", lang, { words, grammarWords: [] });
    const body = proxyFetch.mock.calls[0][0];
    expect(body.system).toBe(`${system} Respond only with a valid JSON array, no markdown.`);
    for (const part of parts) expect(body.messages[0].content).toContain(part);
    if (lang !== "fr") expect(body.messages[0].content).not.toMatch(/[Ff]ransk|[Pp]assé|[Ii]mparfait/);
  });

  it("counts a recognised sentence and shows the result", async () => {
    proxyFetch.mockResolvedValue(reply("Je suis ici"));
    await renderScreen("./SaySentenceScreen.jsx", "fr", { words, grammarWords: [] });
    expect(progress()).toBe("0 av 1");
    mic.transcript = "je suis ici";
    click("Si setningen");
    expect(feedback()).toBe("correct");
    expect(progress()).toBe("1 av 1");
    click("Se resultat");
    expect(container.textContent).toContain("Riktige");
  });
});
