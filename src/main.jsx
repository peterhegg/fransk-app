import "./device-key/pairingLink.js"; // MUST be first — takes the key out of the address before anything reads it
import "./storage-namespace.js"; // MUST come before every module that stores something — namespaces localStorage before any app module reads it
import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { MotionConfig } from "framer-motion";
import "./design-system.css";
// Self-hosted fonts (precached by the service worker → work offline).
import "@fontsource/dm-sans/latin-300.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/playfair-display/latin-400.css";
import "@fontsource/playfair-display/latin-400-italic.css";
import "@fontsource/playfair-display/latin-500.css";
import "@fontsource/playfair-display/latin-500-italic.css";
import "@fontsource/spectral/latin-400.css";
import "@fontsource/spectral/latin-400-italic.css";
import "@fontsource/spectral/latin-500-italic.css";
import "@fontsource-variable/lexend/wght.css";
import App from "./App.jsx";
import DeviceKeyHost from "./device-key/DeviceKeyHost.jsx";
import WidgetCopyNotice from "./components/WidgetCopyNotice.jsx";
import { installFeedbackAnnouncer } from "./a11y-live.js";
import { installSystemBars } from "./system-bars.js";
import ErrorBoundary, { installGlobalErrorLog } from "./components/ErrorBoundary.jsx";
import { loadActiveLangId } from "./languages/index.js";
import { loadUserProfile, applyReadingMode } from "./utils.jsx";
import { applyEffectsMode } from "./components/frame/effects.js";
import { installUpdateReload } from "./sw-update.js";
import { shouldReloadForPreloadError } from "./preload-guard.js";
import { BUILD_ID } from "./build-info.js";

// Theme the document for the active language (CSS [data-lang="…"]).
document.documentElement.setAttribute("data-lang", loadActiveLangId());
applyReadingMode(loadUserProfile().readingMode);
applyEffectsMode(loadUserProfile());
installSystemBars();

// A new build reloads the page when that is safe, and is looked for whenever the app returns to the foreground.
installUpdateReload();

// A lazy screen whose chunk vanished after an update: reload once for the new build.
// At most one reload per build per session, so a chunk that is missing for another reason cannot loop.
window.addEventListener("vite:preloadError", (e) => {
  if (!shouldReloadForPreloadError(BUILD_ID)) return;
  e.preventDefault();
  window.location.reload();
});

// Ask the browser not to evict localStorage under storage pressure.
try { navigator.storage?.persist?.(); } catch {}

installGlobalErrorLog();
installFeedbackAnnouncer();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <Suspense fallback={<div style={{ minHeight: "100dvh", background: "var(--app-bg, var(--bg))" }} />}>
          <App />
          <WidgetCopyNotice />
          <DeviceKeyHost />
        </Suspense>
      </MotionConfig>
    </ErrorBoundary>
  </React.StrictMode>
);
