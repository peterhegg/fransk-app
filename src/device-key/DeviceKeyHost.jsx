import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import DeviceKeySettings from "./DeviceKeySettings.jsx";
import PairingStatus from "./PairingStatus.jsx";
import { closeKeyView, keyView, openKeySettings } from "./keyRequired.js";
import { onPairingLink, takePairingLink } from "./pairingLink.js";
import { usePairing } from "./usePairing.js";
import { useDialog } from "./useDialog.js";
import { bodyText, plainButton, primaryButton, stack, steps } from "./styles.js";

const installed = () => window.matchMedia?.("(display-mode: standalone)").matches === true;

function Dialog({ title, onClose, children }) {
  const ref = useDialog(onClose);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1060, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div ref={ref} data-key-dialog="" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        style={{ ...stack, gap: 16, background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-feature, 18px)", boxShadow: "var(--shadow-md)", padding: "24px 20px", width: "100%", maxWidth: 400, maxHeight: "85dvh", overflowY: "auto", boxSizing: "border-box", fontFamily: "var(--font-body)", outline: "none" }}>
        <div style={{ fontSize: "var(--ex-instruction-size, 18px)", fontWeight: 600, color: "var(--text)" }}>{title}</div>
        {children}
        <button type="button" onClick={onClose} style={plainButton}>Lukk</button>
      </div>
    </div>
  );
}

// The one message for a phone the Worker does not know, with the way to fix it. It lies
// on top of the screen instead of replacing it: a running exercise is still there.
function Notice() {
  return (
    <div role="alert" style={{ position: "fixed", top: "calc(env(safe-area-inset-top, 0px) + 8px)", left: 8, right: 8, margin: "0 auto", maxWidth: 420, zIndex: 1040, ...stack, background: "var(--surface-solid)", border: "2px solid var(--cream)", borderRadius: "var(--radius-feature, 18px)", boxShadow: "var(--shadow-md)", padding: 16, boxSizing: "border-box", fontFamily: "var(--font-body)" }}>
      <p style={bodyText}><strong>Telefonen er ikke koblet til.</strong><br />AI og opplesing virker ikke før du kobler til. Ordene dine er her som før.</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={openKeySettings} style={primaryButton}>Koble til</button>
        <button type="button" onClick={closeKeyView} style={plainButton}>Lukk</button>
      </div>
    </div>
  );
}

// Shown when the app was opened with a pairing link (pairingLink.js). Such a link can
// open in a browser that does not share storage with the installed app (see the top of
// widget-link.js), so a success also says to look there.
function LinkDialog({ pairing, onClose }) {
  return (
    <Dialog title="Koble til telefonen" onClose={onClose}>
      <PairingStatus pairing={pairing} />
      {pairing.step === "connected" && (installed()
        ? <p role="status" style={bodyText}>✓ Appen er koblet til.</p>
        : (
          <>
            <p role="status" style={bodyText}>✓ Denne nettleseren er koblet til.</p>
            <p style={bodyText}><strong>Har du appen på hjemskjermen?</strong> Sjekk den også:</p>
            <ol style={{ ...bodyText, ...steps }}>
              <li>Åpne appen fra hjemskjermen.</li>
              <li>Gå til Brukerprofil → Tilkobling.</li>
              <li>Står det «Ikke koblet til»? Trykk «Skann koblingskode» der.</li>
            </ol>
          </>
        ))}
    </Dialog>
  );
}

// Mounted beside <App /> (main.jsx), so it covers every screen.
export default function DeviceKeyHost() {
  const view = useSyncExternalStore(keyView.subscribe, keyView.get);
  const [linkOpen, setLinkOpen] = useState(false);
  const pairing = usePairing();
  const { offer, cancel } = pairing;

  useEffect(() => {
    const receive = () => {
      const link = takePairingLink();
      if (!link) return;
      setLinkOpen(true);
      offer(link.key);
    };
    // Not at once: StrictMode mounts twice, and the first unmount would stop the check.
    const timer = setTimeout(receive, 0);
    const off = onPairingLink(receive);
    return () => { clearTimeout(timer); off(); };
  }, [offer]);
  const closeLink = useCallback(() => { setLinkOpen(false); cancel(); }, [cancel]);

  return (
    <>
      {view === "notice" && !linkOpen && <Notice />}
      {view === "settings" && <Dialog title="Koble til telefonen" onClose={closeKeyView}><DeviceKeySettings /></Dialog>}
      {linkOpen && <LinkDialog pairing={pairing} onClose={closeLink} />}
    </>
  );
}
