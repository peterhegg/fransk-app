import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi, afterEach } from "vitest";

globalThis.React = React;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../components/Tutor/Tutor.jsx", () => ({ default: () => null, TutorAnimated: () => null }));

const { default: HomeScreen } = await import("./HomeScreen.jsx");
const { default: OvelserScreen } = await import("./OvelserScreen.jsx");

const MSG = "Ingen ord i ordbanken ennå.";
const screens = {
  Home: (p) => <HomeScreen words={[]} grammarWords={[]} streak={0} onStart={() => {}} onNav={() => {}} {...p} />,
  "Øv": (p) => <OvelserScreen onStart={() => {}} onNav={() => {}} {...p} />,
};

let root, container;
const render = (el) => act(async () => root.render(el));
const notice = () => [...container.querySelectorAll("[role=status]")].find((el) => el.textContent.startsWith(MSG));
const closeButton = () => container.querySelector('button[aria-label="Lukk melding"]');

afterEach(async () => {
  vi.useRealTimers();
  await act(async () => root.unmount());
  container.remove();
});

describe.each(Object.entries(screens))("%s: no-words message", (_name, screen) => {
  const mount = async (props) => {
    localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await render(screen(props));
  };

  it("stays until it is closed", async () => {
    vi.useFakeTimers();
    const onCloseNoWords = vi.fn();
    await mount({ noWordsMsg: MSG, onCloseNoWords });
    await act(async () => { vi.advanceTimersByTime(60000); });
    expect(notice().style.position).toBe("fixed");
    expect(parseInt(closeButton().style.width)).toBeGreaterThanOrEqual(44);
    expect(parseInt(closeButton().style.height)).toBeGreaterThanOrEqual(44);
    await act(async () => closeButton().click());
    expect(notice()).toBeUndefined();
    expect(onCloseNoWords).toHaveBeenCalledTimes(1);
  });

  it("closes without a parent callback and can be shown again", async () => {
    await mount({ noWordsMsg: MSG });
    await act(async () => closeButton().click());
    expect(notice()).toBeUndefined();
    await render(screen({ noWordsMsg: "" }));
    await render(screen({ noWordsMsg: MSG }));
    expect(notice()).toBeDefined();
  });
});
