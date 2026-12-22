// What the app says when the Worker wants a device key. One message for the whole app,
// shown by DeviceKeyHost.jsx, with a button to the settings.
import { DEVICE_KEY_EVENT, getDeviceKey } from "./deviceKey.js";

export const KEY_REQUIRED = "device_key_required";
export const isKeyRequired = (data) => data?.code === KEY_REQUIRED;

// For the places that show their own line where an answer would have been.
export const KEY_REQUIRED_TEXT = "Telefonen er ikke koblet til. Koble til under Brukerprofil.";
export const keyRequiredError = () => Object.assign(new Error(KEY_REQUIRED), { code: KEY_REQUIRED, userText: KEY_REQUIRED_TEXT });

// What DeviceKeyHost shows: null, "notice" or "settings".
let view = null;
let closed = false; // the person has closed the notice since the app started
const listeners = new Set();
const show = (next) => {
  if (next === view) return;
  view = next;
  listeners.forEach((fn) => fn());
};
export const keyView = {
  get: () => view,
  subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
};

// `background`: nobody asked for this call (widget sync, fetching ahead). It may show the
// message once, but not bring it back after it was closed, and not without network.
export function reportKeyRequired({ background = false } = {}) {
  if (view || (background && (closed || navigator.onLine === false))) return;
  show("notice");
}
export const openKeySettings = () => show("settings");
export function closeKeyView() {
  closed = true;
  show(null);
}

globalThis.window?.addEventListener(DEVICE_KEY_EVENT, () => {
  if (!getDeviceKey()) return;
  closed = false; // a new key: if that one is refused, it is news again
  if (view === "notice") show(null);
});
