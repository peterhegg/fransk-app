import { useSyncExternalStore } from "react";
import { widgetNotice, showWidgetNotice, chromeLink, browserName, noteWidget } from "../widget-link.js";

// Shown when the home screen widget's link has opened a copy of the app that the widget
// does not belong to: the link opened in a browser tab that does not hold the installed
// app's data. Mounted beside <App /> so it covers every screen, onboarding included.
// The notice stays after a tap on its link: where the link does nothing, the hint is needed.
export default function WidgetCopyNotice() {
  const notice = useSyncExternalStore(widgetNotice.subscribe, widgetNotice.get);
  if (!notice) return null;
  const close = () => showWidgetNotice(null);
  const browser = browserName(navigator.userAgent);
  // A notice without a kind is from before the link was chosen for it: to Chrome.
  const link = notice.kind ? notice.href : chromeLink(notice.id);
  const button = { display: "flex", alignItems: "center", justifyContent: "center", width: "100%", minHeight: "var(--ex-touch, 48px)", borderRadius: "var(--radius-control, 12px)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size, 16px)", cursor: "pointer", boxSizing: "border-box", textDecoration: "none" };
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="widget-copy-title" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: "var(--surface-solid)", border: "1px solid var(--border)", borderRadius: "var(--radius-feature, 18px)", padding: "28px 24px", maxWidth: 340, width: "100%", textAlign: "center", boxShadow: "var(--shadow-md)", fontFamily: "var(--font-body)" }}>
        <div id="widget-copy-title" style={{ fontSize: "var(--ex-instruction-size, 18px)", fontWeight: 600, color: "var(--text)", lineHeight: 1.4 }}>Dette er ikke appen din</div>
        <div style={{ fontSize: "var(--ex-body-size, 16px)", color: "var(--text-subtle)", marginTop: 8, lineHeight: 1.5 }}>
          Widgeten åpnet en kopi av appen{browser ? " i " + browser : ""}. Framgangen din ligger i appen du har installert.
        </div>
        {link ? (
          <>
            <a href={link} onClick={() => { if (notice.uuid) noteWidget(notice.uuid, "tap-" + (notice.kind || "chrome")); }} className="ex-btn press" style={{ ...button, marginTop: 20, background: "var(--cream)", color: "var(--on-accent)", fontWeight: 700 }}>
              {notice.kind === "app" ? "Åpne appen min" : "Åpne appen i Chrome"}
            </a>
            <div style={{ fontSize: "var(--ex-small-size, 14px)", color: "var(--text-subtle)", marginTop: 12, lineHeight: 1.5 }}>
              {notice.paired
                ? "Virker ikke knappen? Åpne appen fra ikonet på hjemskjermen."
                : "Virker ikke knappen? Åpne appen din, gå til Brukerprofil og trykk «Koble widget»."}
            </div>
          </>
        ) : (
          // No link leads from this tab to the installed app: say where the app is.
          <div style={{ fontSize: "var(--ex-body-size, 16px)", fontWeight: 600, color: "var(--text)", marginTop: 16, lineHeight: 1.5 }}>
            Åpne appen fra ikonet på hjemskjermen.
          </div>
        )}
        <button onClick={close} className="ex-btn press" style={{ ...button, marginTop: 16, background: "none", color: "var(--text)", border: "1.5px solid var(--border)" }}>
          Lukk
        </button>
        <button onClick={() => { notice.onLinkHere?.(); close(); }} style={{ marginTop: 12, minHeight: 44, background: "none", border: "none", color: "var(--text-subtle)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size, 14px)", textDecoration: "underline", cursor: "pointer" }}>
          Bruk denne kopien likevel
        </button>
      </div>
    </div>
  );
}
