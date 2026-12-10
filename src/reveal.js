// Callback ref: when an element mounts (e.g. the "Neste" button that appears after
// checking an answer), scroll it into view so the user never has to scroll down to
// continue. "nearest" means no scroll if it is already fully visible; the CSS class
// .reveal-target keeps it clear of the fixed bottom nav.
export function revealOnMount(node) {
  if (!node || typeof node.scrollIntoView !== "function") return;
  node.classList.add("reveal-target");
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  requestAnimationFrame(() => node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }));
}
