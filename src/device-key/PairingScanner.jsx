import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { keyFromText } from "./deviceKeyFormat.js";
import { plainButton } from "./styles.js";
import { useDialog } from "./useDialog.js";

// Reads the QR code with the browser's own BarcodeDetector (Chrome on Android). Where
// that is missing there is no scan button; the link and pasting remain.
export async function canScan() {
  try {
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) return false;
    return (await window.BarcodeDetector.getSupportedFormats()).includes("qr_code");
  } catch { return false; }
}

const LOOK_MS = 200;
const HELP_AFTER_MS = 8000;
const MAX_FAILS = 10; // in a row: the detector itself does not work
const AIM = "Hold koblingskoden innenfor rammen";
const HELP = "Får du den ikke lest? Hold telefonen 20–30 cm fra skjermen, med hele koden i rammen. Skru opp lyset på skjermen.";
const WRONG_CODE = "Dette er ikke en koblingskode. Bruk koden fra «npm run koble-telefon».";
const OTHER_WAY = "Du kan også lukke og lime inn koblingslenken.";
const ERROR_TEXT = {
  NotAllowedError: `Appen har ikke lov til å bruke kameraet. Gi tillatelse for siden i nettleseren. ${OTHER_WAY}`,
  NotFoundError: `Fant ikke noe kamera. ${OTHER_WAY}`,
  NotReadableError: "Kameraet er opptatt av en annen app. Lukk den, og prøv igjen.",
  stopped: "Kameraet stoppet. Prøv igjen.",
  detector: `Kodeleseren virker ikke her. ${OTHER_WAY}`,
};

// Full-screen. Calls onDetected(text) once with a pairing code, then onClose().
export default function PairingScanner({ onDetected, onClose }) {
  const dialogRef = useDialog(onClose);
  const videoRef = useRef(null);
  const handlers = useRef({ onDetected, onClose });
  useEffect(() => { handlers.current = { onDetected, onClose }; });
  const [hint, setHint] = useState(AIM);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    let stream = null;
    let timer = null;
    let helpTimer = null;
    let fails = 0;
    const stop = () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(helpTimer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    const fail = (kind) => {
      if (!live) return;
      stop();
      setError(ERROR_TEXT[kind] ?? `Kameraet startet ikke. ${OTHER_WAY}`);
    };
    const look = async (detector) => {
      if (!live) return;
      try {
        const codes = videoRef.current?.readyState >= 2 ? await detector.detect(videoRef.current) : [];
        if (!live) return;
        fails = 0;
        const hit = codes.find((code) => keyFromText(code.rawValue));
        if (hit) {
          stop();
          try { navigator.vibrate?.(60); } catch {}
          handlers.current.onDetected(hit.rawValue);
          handlers.current.onClose();
          return;
        }
        if (codes.length) setHint(WRONG_CODE);
      } catch {
        if (++fails >= MAX_FAILS) { fail("detector"); return; }
      }
      if (live) timer = setTimeout(() => look(detector), LOOK_MS);
    };
    (async () => {
      try {
        const opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        stream = opened;
        if (!live) { stop(); return; }
        opened.getVideoTracks()[0]?.addEventListener("ended", () => fail("stopped"));
        videoRef.current.srcObject = opened;
        await videoRef.current.play();
        if (!live) return;
        helpTimer = setTimeout(() => setHint((h) => (h === AIM ? HELP : h)), HELP_AFTER_MS);
        look(new window.BarcodeDetector({ formats: ["qr_code"] }));
      } catch (e) { fail(e?.name); }
    })();
    // The camera must not stay on behind another app.
    const onHidden = () => { if (document.hidden) fail("stopped"); };
    document.addEventListener("visibilitychange", onHidden);
    return () => { document.removeEventListener("visibilitychange", onHidden); stop(); };
  }, [attempt]);

  const retry = () => { setError(""); setHint(AIM); setAttempt((n) => n + 1); };
  // Kept from the profile sheet, which is dragged shut by touch: React passes events
  // from a portal on to the component that opened it.
  const keep = (e) => e.stopPropagation();
  return createPortal(
    <div ref={dialogRef} data-key-dialog="" role="dialog" aria-modal="true" aria-label="Skann koblingskode" tabIndex={-1}
      onTouchStart={keep} onTouchMove={keep} onTouchEnd={keep} onClick={keep}
      style={{ position: "fixed", inset: 0, zIndex: 1080, background: "#000", color: "#fff", display: "flex", flexDirection: "column", fontFamily: "var(--font-body)", outline: "none" }}>
      <div style={{ padding: "20px 20px 12px", fontSize: "var(--ex-instruction-size, 18px)", fontWeight: 600 }}>Skann koblingskode</div>
      <div style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden" }}>
        <video ref={videoRef} muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", display: error ? "none" : "block" }} />
        {!error && <div aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", width: "min(70vw, 45vh)", aspectRatio: "1", transform: "translate(-50%, -50%)", border: "3px solid #fff", borderRadius: 18 }} />}
      </div>
      <div style={{ padding: "16px 20px 28px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div role={error ? "alert" : "status"} style={{ fontSize: "var(--ex-body-size, 16px)", lineHeight: 1.5, minHeight: 48 }}>{error || hint}</div>
        {error && <button type="button" onClick={retry} style={plainButton}>Prøv igjen</button>}
        <button type="button" onClick={onClose} style={plainButton}>Lukk</button>
      </div>
    </div>,
    document.body,
  );
}
