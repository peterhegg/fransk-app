// Thin progress line. Definition everywhere: answered / total.
export default function ProgressBar({ done = 0, total = 0, label = "Fremdrift" }) {
  const pct = total > 0 ? Math.min(100, Math.max(0, (done / total) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(done, total)}
      aria-valuetext={`${Math.min(done, total)} av ${total}`}
      style={{ height: "var(--ex-progress-h)", background: "var(--track)", flexShrink: 0 }}>
      <div style={{ height: "100%", width: `${pct}%`, background: "var(--cream)", borderRadius: "0 99px 99px 0", transition: "width var(--duration-slow) var(--ease-default)" }} />
    </div>
  );
}
