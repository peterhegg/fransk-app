import "./storage-namespace.js"; // MUST be first — namespaces localStorage before any app module reads it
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
import WidgetCopyNotice from "./components/WidgetCopyNotice.jsx";
import { installFeedbackAnnouncer } from "./a11y-live.js";
import { installSystemBars } from "./system-bars.js";
import ErrorBoundary, { installGlobalErrorLog } from "./components/ErrorBoundary.jsx";
import { loadActiveLangId } from "./languages/index.js";
import { loadUserProfile, applyReadingMode } from "./utils.jsx";
import { applyEffectsMode } from "./components/frame/effects.js";
import { installUpdateReload } from "./sw-update.js";

// Theme the document for the active language (CSS [data-lang="…"]).
document.documentElement.setAttribute("data-lang", loadActiveLangId());
applyReadingMode(loadUserProfile().readingMode);
applyEffectsMode(loadUserProfile());
installSystemBars();

// A new build reloads the page when that is safe, and is looked for whenever the app returns to the foreground.
installUpdateReload();

// A lazy screen whose chunk vanished after an update: reload once for the new build.
// The session flag stops a reload loop when the chunk is missing for another reason.
window.addEventListener("vite:preloadError", (e) => {
  try {
    if (sessionStorage.getItem("fransk-preload-reloaded")) return;
    sessionStorage.setItem("fransk-preload-reloaded", "1");
  } catch { return; }
  e.preventDefault();
  window.location.reload();
});
setTimeout(() => { try { sessionStorage.removeItem("fransk-preload-reloaded"); } catch {} }, 15000);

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
        </Suspense>
      </MotionConfig>
    </ErrorBoundary>
  </React.StrictMode>
);
