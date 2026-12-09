// Keeps <meta name="theme-color"> in sync with the active theme and language, so
// the Android status bar and navigation bar match the app background instead of
// the static colour from the manifest.
const FALLBACK = "#091526";

export function syncSystemBars() {
  const root = document.documentElement;
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim() || FALLBACK;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  if (meta.getAttribute("content") !== bg) meta.setAttribute("content", bg);
}

export function installSystemBars() {
  syncSystemBars();
  new MutationObserver(syncSystemBars).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-lang"],
  });
}
