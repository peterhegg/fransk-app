import { bodyText, hintText, plainButton, primaryButton, stack } from "./styles.js";

// What happens to a key that was scanned, pasted or opened as a link (usePairing).
export default function PairingStatus({ pairing }) {
  const { step, error, canRetry, check, cancel } = pairing;
  return (
    <div aria-live="polite" style={stack}>
      {step === "confirm" && (
        <>
          <p style={bodyText}><strong>Telefonen har en nøkkel fra før.</strong> Vil du bytte den ut med den nye?</p>
          <button type="button" onClick={check} style={primaryButton}>Bytt nøkkel</button>
          <button type="button" onClick={cancel} style={plainButton}>Behold den gamle</button>
        </>
      )}
      {step === "checking" && <p style={hintText}>Sjekker koden …</p>}
      {step === "failed" && (
        <>
          <p style={bodyText}>⚠ {error} Ingenting er endret på telefonen.</p>
          {canRetry && <button type="button" onClick={check} style={plainButton}>Prøv igjen</button>}
        </>
      )}
    </div>
  );
}
