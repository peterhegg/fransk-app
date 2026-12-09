import { useState, useEffect, useCallback } from "react";
import { PROXY_URL, APP_TOKEN } from "../constants.js";
import { loadUserProfile, getOrCreateWidgetUUID } from "../utils.jsx";
import { brand } from "../content.js";

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || "";
const STORAGE_KEY = "fransk-push-enabled";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

// POSTs the subscription with the current reminder time. Called on subscribe,
// on app start (refreshes the server-side 90-day TTL) and after profile saves
// (so a changed reminder time actually reaches the server).
async function postSubscription(sub) {
  await fetch(`${PROXY_URL}/push/subscribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-App-Token": APP_TOKEN },
    body: JSON.stringify({
      ...sub.toJSON(),
      scheduledTime: loadUserProfile().pushTime || "20:00",
      widgetUuid: getOrCreateWidgetUUID(),
      brand,
    }),
  });
}

export async function syncPushSubscription() {
  try {
    if (localStorage.getItem(STORAGE_KEY) !== "true" || !("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await postSubscription(sub);
  } catch {}
}

const TEST_MESSAGES = {
  sent: "Sendt. Varselet skal dukke opp om et øyeblikk.",
  no_vapid: "Serveren mangler VAPID-nøklene (Worker-secrets).",
  not_subscribed: "Serveren kjenner ikke denne telefonen. Slå påminnelser av og på igjen.",
  expired: "Abonnementet var utløpt. Slå påminnelser av og på igjen.",
  push_rejected: "Push-tjenesten avviste varselet. Nøklene i appen og serveren passer trolig ikke sammen.",
  send_failed: "Kunne ikke sende varselet.",
};

// Asks the Worker to push one notification now; resolves to a Norwegian status line.
export async function sendTestPush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return "Ingen aktivt abonnement på denne telefonen. Slå påminnelser av og på igjen.";
    if (typeof Notification !== "undefined" && Notification.permission !== "granted") return "Varsler er ikke tillatt for appen i telefonens innstillinger.";
    const res = await fetch(`${PROXY_URL}/push/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-App-Token": APP_TOKEN },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
    const d = await res.json().catch(() => ({}));
    const base = TEST_MESSAGES[d.code] || `Uventet svar fra serveren (${res.status}).`;
    return d.status ? `${base} (kode ${d.status})` : base;
  } catch { return "Fikk ikke kontakt med serveren."; }
}

export function usePushSubscription() {
  const [error, setError] = useState(null);
  const [enabled, setEnabled] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");
  const [loading, setLoading] = useState(false);
  const supported = "serviceWorker" in navigator && "PushManager" in window && !!VAPID_PUBLIC_KEY;

  const subscribe = useCallback(async () => {
    if (!supported) return;
    setLoading(true);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
      await postSubscription(sub);
      localStorage.setItem(STORAGE_KEY, "true");
      setEnabled(true);
    } catch (err) {
      console.error("Push subscribe failed:", err);
      setError(err?.name === "NotAllowedError"
        ? "Varsler er blokkert. Tillat varsler for appen i telefonens innstillinger."
        : "Kunne ikke slå på påminnelser. Prøv igjen.");
    } finally {
      setLoading(false);
    }
  }, [supported]);

  const unsubscribe = useCallback(async () => {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch(`${PROXY_URL}/push/unsubscribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-App-Token": APP_TOKEN },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      localStorage.removeItem(STORAGE_KEY);
      setEnabled(false);
    } catch (err) {
      console.error("Push unsubscribe failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const toggle = useCallback(() => {
    if (enabled) unsubscribe();
    else subscribe();
  }, [enabled, subscribe, unsubscribe]);

  useEffect(() => {
    if (!supported || !enabled) return;
    navigator.serviceWorker.ready.then((reg) =>
      reg.pushManager.getSubscription().then((sub) => {
        if (!sub) {
          localStorage.removeItem(STORAGE_KEY);
          setEnabled(false);
        } else {
          postSubscription(sub).catch(() => {});
        }
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-sync the stored subscription once on mount, not on every toggle
  }, []);

  return { enabled, loading, supported, error, toggle };
}
