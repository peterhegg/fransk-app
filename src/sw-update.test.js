import { describe, it, expect, vi, afterEach } from "vitest";
import { installUpdateReload, canReloadNow } from "./sw-update.js";

const teardowns = [];
function setVisibility(state) {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
}
function setup({ controller = {}, update = vi.fn(() => Promise.resolve()) } = {}) {
  const listeners = {};
  const nav = {
    serviceWorker: {
      controller,
      addEventListener: (type, fn) => { listeners[type] = fn; },
      removeEventListener: (type) => { delete listeners[type]; },
      getRegistration: vi.fn(() => Promise.resolve({ update })),
    },
  };
  const reload = vi.fn();
  let t = 1_000_000;
  teardowns.push(installUpdateReload({ nav, doc: document, win: { location: { reload } }, now: () => t }));
  return {
    nav, reload, update,
    newBuildTakesOver: () => listeners.controllerchange(),
    advance: (ms) => { t += ms; },
  };
}
const visibilityChanged = () => document.dispatchEvent(new Event("visibilitychange"));
const body = (html) => { document.body.innerHTML = html; };

afterEach(() => {
  teardowns.splice(0).forEach((off) => off());
  delete document.visibilityState;
  document.body.innerHTML = "";
});

describe("a new build and the page it replaces", () => {
  it("never reloads on the first install, when there was no previous worker", () => {
    setVisibility("hidden");
    const { reload, newBuildTakesOver } = setup({ controller: null });
    newBuildTakesOver();
    visibilityChanged();
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads at once while the app is in the background", () => {
    setVisibility("hidden");
    const { reload, newBuildTakesOver } = setup();
    newBuildTakesOver();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads at once on an idle home screen", () => {
    setVisibility("visible");
    body("<div data-home-screen><button>Start</button></div>");
    const { reload, newBuildTakesOver } = setup();
    newBuildTakesOver();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("waits in an exercise, then reloads once when the app goes to the background", () => {
    setVisibility("visible");
    body("<main><input aria-label='svar'></main>");
    const { reload, newBuildTakesOver } = setup();
    newBuildTakesOver();
    expect(reload).not.toHaveBeenCalled();
    setVisibility("hidden");
    visibilityChanged();
    visibilityChanged();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("waits on the home screen while a sheet is open", () => {
    setVisibility("visible");
    body("<div data-home-screen></div><div role='dialog'>Aktivitetshistorikk</div>");
    const { reload, newBuildTakesOver } = setup();
    newBuildTakesOver();
    expect(reload).not.toHaveBeenCalled();
  });

  it("waits on the home screen while something is being typed", () => {
    setVisibility("visible");
    body("<div data-home-screen><input id='search'></div>");
    document.getElementById("search").focus();
    expect(canReloadNow(document)).toBe(false);
    const { reload, newBuildTakesOver } = setup();
    newBuildTakesOver();
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("looking for a new build", () => {
  it("asks for one when the app returns to the foreground, at most every 30 seconds", async () => {
    setVisibility("visible");
    const { nav, update, advance } = setup();
    visibilityChanged();
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    visibilityChanged();
    advance(29_000);
    visibilityChanged();
    expect(nav.serviceWorker.getRegistration).toHaveBeenCalledTimes(1);
    advance(2_000);
    visibilityChanged();
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  });

  it("does not look while the app goes to the background", () => {
    setVisibility("hidden");
    const { nav } = setup();
    visibilityChanged();
    expect(nav.serviceWorker.getRegistration).not.toHaveBeenCalled();
  });

  it("shrugs off a failed check, such as when offline", async () => {
    setVisibility("visible");
    const update = vi.fn(() => Promise.reject(new Error("offline")));
    setup({ update });
    visibilityChanged();
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    await Promise.resolve();
  });

  it("does nothing without service worker support", () => {
    const off = installUpdateReload({ nav: {}, doc: document, win: {} });
    expect(off).toBeTypeOf("function");
    off();
  });
});
