// Shown when pronunciation scoring is unavailable and the old Web Speech flow
// is used instead. That flow only checks that the browser understood the words,
// so it must never be presented as a pronunciation score.
const REASONS = {
  azure_unconfigured: "Uttalemåleren er ikke satt opp.",
  azure_daily_limit: "Dagens grense for uttalemåling er nådd.",
  azure_monthly_limit: "Azure-kvoten for måneden er brukt. Uttalescore er tilbake neste måned.",
  azure_error: "Ingen kontakt med uttalemåleren.",
  network: "Ingen kontakt med uttalemåleren.",
  device_key_required: "Telefonen er ikke koblet til.",
  too_large: "Opptaket var for stort.",
  "mic-blocked": "Mikrofonen er blokkert.",
  unsupported: "Nettleseren kan ikke ta opp lyd.",
};

export default function PronunciationFallback({ reason, onRetry }) {
  return (
    <div role="status" style={{ background: "rgba(198,152,56,0.14)", border: "1.5px solid rgba(198,152,56,0.55)", borderRadius: 14, padding: "12px 16px", textAlign: "center", width: "100%", maxWidth: 360, boxSizing: "border-box" }}>
      <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text)" }}>⚠ Ikke uttalescore</div>
      <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.5, marginTop: 4 }}>
        {REASONS[reason] || "Uttalemåleren er ikke tilgjengelig."} Appen sjekker bare om ordene blir forstått.
      </div>
      {reason !== "unsupported" && reason !== "mic-blocked" && (
        <button onClick={onRetry} style={{ marginTop: 10, minHeight: 48, padding: "0 18px", borderRadius: 12, background: "var(--bg)", color: "var(--text)", border: "1.5px solid var(--border)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", cursor: "pointer" }}>
          Prøv uttalescore igjen
        </button>
      )}
    </div>
  );
}
