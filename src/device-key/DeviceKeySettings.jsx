import { useEffect, useState } from "react";
import { DEVICE_KEY_EVENT, getDeviceKey, removeDeviceKey } from "./deviceKey.js";
import { checkDeviceKey } from "./workerPost.js";
import { usePairing } from "./usePairing.js";
import PairingScanner, { canScan } from "./PairingScanner.jsx";
import PairingStatus from "./PairingStatus.jsx";
import { bodyText, hintText, plainButton, primaryButton, stack, steps, textButton } from "./styles.js";

// "Tilkobling" in the profile: whether this phone has a key to the Worker, the ways to
// get one, and the way to drop it. The key is never shown.
export default function DeviceKeySettings() {
  const [hasKey, setHasKey] = useState(() => Boolean(getDeviceKey()));
  const [accepted, setAccepted] = useState(null); // null until the Worker has been asked about the stored key
  const [changing, setChanging] = useState(false);
  const [scanner, setScanner] = useState(false); // whether this browser can scan
  const [scanning, setScanning] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [draft, setDraft] = useState("");
  const pairing = usePairing();
  const { offer, cancel, step } = pairing;

  useEffect(() => {
    let live = true;
    canScan().then((can) => { if (live) setScanner(can); });
    return () => { live = false; };
  }, []);

  // Is the stored key still good? A phone without network keeps what it knows.
  useEffect(() => {
    let controller = null;
    const look = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      const key = getDeviceKey();
      setHasKey(Boolean(key));
      setAccepted(null);
      if (!key) return;
      checkDeviceKey(key, signal).then((result) => {
        if (signal.aborted) return;
        if (result === "valid") setAccepted(true);
        else if (result === "rejected") setAccepted(false);
      }).catch(() => {});
    };
    look();
    window.addEventListener(DEVICE_KEY_EVENT, look);
    return () => { window.removeEventListener(DEVICE_KEY_EVENT, look); controller?.abort(); };
  }, []);

  useEffect(() => {
    if (step === "connected") { setDraft(""); setChanging(false); }
  }, [step]);

  const connected = hasKey && accepted !== false;
  const paste = (e) => { e.preventDefault(); if (draft.trim()) offer(draft); };
  const stopChanging = () => { cancel(); setDraft(""); setChanging(false); };
  const remove = () => { cancel(); removeDeviceKey(); setRemoving(false); setChanging(false); };

  return (
    <section aria-label="Tilkobling" style={{ ...stack, marginTop: 14, fontFamily: "var(--font-body)" }}>
      <div style={{ ...hintText, fontWeight: 600 }}>Tilkobling</div>
      <div role="status" style={{ ...bodyText, fontWeight: 600 }}>{connected ? "✓ Koblet til" : "Ikke koblet til"}</div>
      {hasKey && accepted === false && <p style={bodyText}>⚠ Nøkkelen på telefonen godtas ikke lenger. Lag en ny kode og koble til på nytt.</p>}

      {(!connected || changing) && (
        <>
          <p style={hintText}>AI og opplesing går gjennom en egen tjeneste. En nøkkel på telefonen viser at det er deg.</p>
          <ol style={{ ...hintText, ...steps }}>
            <li>Kjør <code>npm run koble-telefon</code> på Macen.</li>
            <li>{scanner
              ? "Trykk «Skann koblingskode» her, og hold telefonen mot koden på skjermen."
              : "Lim inn koblingslenken her. Skanning virker bare i Chrome på Android."}</li>
          </ol>
          {scanner && <button type="button" onClick={() => setScanning(true)} style={primaryButton}>Skann koblingskode</button>}
          <form onSubmit={paste} style={stack}>
            <label htmlFor="device-key" style={hintText}>{scanner ? "Eller lim inn koblingslenken" : "Lim inn koblingslenken"}</label>
            <input id="device-key" type="password" autoComplete="off" spellCheck={false} value={draft} onChange={(e) => setDraft(e.target.value)}
              style={{ ...bodyText, width: "100%", minHeight: 48, padding: "10px 12px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg)", boxSizing: "border-box", fontFamily: "var(--font-body)" }} />
            <button type="submit" disabled={!draft.trim() || step === "checking"} style={{ ...plainButton, opacity: !draft.trim() || step === "checking" ? 0.6 : 1 }}>Koble til med lenken</button>
          </form>
          <p style={hintText}>Du kan også åpne koblingslenken på telefonen.</p>
        </>
      )}

      <PairingStatus pairing={pairing} />

      {connected && (changing
        ? <button type="button" onClick={stopChanging} style={textButton}>Avbryt</button>
        : <button type="button" onClick={() => setChanging(true)} style={plainButton}>Bytt nøkkel</button>)}

      {hasKey && (removing ? (
        <>
          <p style={bodyText}><strong>Fjerne nøkkelen?</strong> Da virker ikke AI og opplesing her før du kobler til på nytt.</p>
          <button type="button" onClick={remove} style={primaryButton}>Fjern nøkkelen</button>
          <button type="button" onClick={() => setRemoving(false)} style={plainButton}>Behold den</button>
        </>
      ) : (
        <button type="button" onClick={() => setRemoving(true)} style={textButton}>Fjern nøkkelen fra denne telefonen</button>
      ))}

      {scanning && <PairingScanner onDetected={offer} onClose={() => setScanning(false)} />}
    </section>
  );
}
