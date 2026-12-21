// When a freshly installed service worker may reload the page, and when to look for one.
//
// The worker calls skipWaiting()/clients.claim(), so a new build takes control of a
// page that is already open, and that page's own JS no longer matches the cached
// files. The page must reload to get the matching build. It only does so where
// nothing is lost:
//   - while the app is in the background, or
//   - on the home screen with nothing open and nothing being typed.
// Never on a first install: there is no previous controller, and reloading would
// wipe onboarding.
//
// An installed app that is resumed from the background does not navigate, so the
// browser never looks for a new build by itself. Ask for one whenever the app
// comes back to the foreground.

const HOME_SELECTOR = "[data-home-screen]";
const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
const CHECK_EVERY_MS = 30 * 1000;

function isTyping(doc) {
  const el = doc.activeElement;
  if (!el) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable === true;
}

export function canReloadNow(doc) {
  if (doc.visibilityState === "hidden") return true;
  return !!doc.querySelector(HOME_SELECTOR) && !doc.querySelector(DIALOG_SELECTOR) && !isTyping(doc);
}

export function installUpdateReload({ nav = navigator, doc = document, win = window, now = Date.now } = {}) {
  const container = nav.serviceWorker;
  if (!container) return () => {};
  const hadController = !!container.controller;
  let reloading = false;
  let waiting = false;
  let lastCheck = -Infinity;

  const reload = () => {
    if (reloading) return;
    reloading = true;
    win.location.reload();
  };

  const onControllerChange = () => {
    if (!hadController || reloading || waiting) return;
    if (canReloadNow(doc)) reload();
    else waiting = true; // reload as soon as the app goes to the background
  };

  const onVisibilityChange = () => {
    if (doc.visibilityState === "hidden") {
      if (waiting) reload();
      return;
    }
    const t = now();
    if (t - lastCheck < CHECK_EVERY_MS) return;
    lastCheck = t;
    Promise.resolve(container.getRegistration?.()).then(reg => reg?.update?.()).catch(() => {});
  };

  container.addEventListener("controllerchange", onControllerChange);
  doc.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    container.removeEventListener?.("controllerchange", onControllerChange);
    doc.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
