/* global __BUILD_TIME__ */
// Build time of the running bundle (set by Vite's `define`), shown on the home
// screen so it is clear which version a phone is running.
const RAW = typeof __BUILD_TIME__ === "string" ? __BUILD_TIME__ : "";

export const BUILD_ID = RAW;

export function formatBuildLabel(iso = RAW) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const pad = n => String(n).padStart(2, "0");
  return `Versjon ${d.getDate()}.${d.getMonth() + 1}. kl. ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const BUILD_LABEL = formatBuildLabel();
