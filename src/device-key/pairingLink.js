// The pairing link, <app>#koble=<key>. Imported first in main.jsx, so the key is out of
// the address before anything else reads it (widget-link.js reads it too). It is kept in
// memory only, until the app has checked it with the Worker (DeviceKeyHost.jsx).
import { isPairingHash, keyFromHash } from "./deviceKeyFormat.js";

let pending = null; // { key } — key is null when the link was not a whole one
const listeners = new Set();

function capture(running) {
  const { hash, pathname, search } = window.location;
  if (!isPairingHash(hash)) return false;
  // While the app runs, its back-button guard (App.jsx) expects to stand on "#nav".
  if (running) window.history.replaceState({ fransNav: true }, "", pathname + search + "#nav");
  else window.history.replaceState(null, "", pathname + search);
  pending = { key: keyFromHash(hash) };
  for (const listener of listeners) listener();
  return true;
}

capture(false);

// The link opened in a window where the app already runs only changes the hash. App.jsx
// takes both events for the phone's back button, so they stop here. By the time
// "hashchange" comes, the address is already cleaned: the event itself says what it was.
const cameFromLink = (e) => {
  try { return isPairingHash(new URL(e.newURL).hash); } catch { return false; }
};
window.addEventListener("popstate", (e) => { if (capture(true)) e.stopImmediatePropagation(); });
window.addEventListener("hashchange", (e) => { if (capture(true) || cameFromLink(e)) e.stopImmediatePropagation(); });

// Hands over the link's content once: { key }, or null when there is none.
export function takePairingLink() {
  const link = pending;
  pending = null;
  return link;
}

export function onPairingLink(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
