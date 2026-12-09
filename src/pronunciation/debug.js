// Hidden diagnostics for the pronunciation coach. Off by default; turned on with
// the localStorage flag below (or a long press on the privacy line in the coach).
// Used to verify what Azure really returns without DevTools or a terminal.

export const DEBUG_KEY = "fransk-debug-pronunciation";

export const debugEnabled = () => { try { return localStorage.getItem(DEBUG_KEY) === "1"; } catch { return false; } };
export const setDebugEnabled = (on) => {
  try { if (on) localStorage.setItem(DEBUG_KEY, "1"); else localStorage.removeItem(DEBUG_KEY); } catch {}
};

// Last few attempts, in memory only (a reload clears them).
const MAX_KEPT = 3;
const kept = [];
export function recordDiagnostics(diag) {
  kept.push(diag);
  while (kept.length > MAX_KEPT) kept.shift();
  return diag;
}
export const latestDiagnostics = () => kept[kept.length - 1] || null;
export const clearDiagnostics = () => { kept.length = 0; };

const yesNo = (v) => (v === true ? "ja" : v === false ? "nei" : "ukjent");
const kb = (n) => (typeof n === "number" ? `${Math.max(1, Math.round(n / 1024))} kB` : "?");
const ms = (n) => (typeof n === "number" ? `${Math.round(n)} ms` : "?");
const flag = (v) => (v === true ? "ok" : v === false ? "bad" : "info");

// One attempt → rows for the panel: { label, value, state: "ok" | "bad" | "info" }.
export function diagnosticRows(d) {
  const rows = [];
  const add = (label, value, state = "info") => rows.push({ label, value: String(value), state });
  const c = d.client || {};
  const w = d.worker || null;
  const a = w?.azure || null;
  const f = w?.found || null;

  if (c.outcome === "skipped") {
    add("Sendt til Worker", `nei · ${c.reason || "ukjent grunn"}`, "bad");
  } else {
    add("Worker HTTP", `${c.httpStatus || "ingen kontakt"}${c.code ? ` · ${c.code}` : ""}`, c.httpStatus === 200 ? "ok" : "bad");
    if (!w) {
      add("Worker debug", "mangler · Workeren må deployes på nytt", "bad");
    } else {
      add("Azure HTTP", a ? `${a.status ?? "ingen svar"}${a.failure ? ` (${a.failure})` : ""} · ${a.attempts ?? "?"} forsøk` : "ikke kalt", a?.status === 200 ? "ok" : "bad");
      if (a?.errorBody) add("Azure-feil", a.errorBody, "bad");
      for (const p of w.probes || []) add(`Prøve: ${p.label}`, `${p.status ?? "ingen svar"} · ${ms(p.ms)}`, p.status === 200 ? "ok" : "bad");
      add("Phoneme-granularitet godtatt", yesNo(w.accepted?.phonemeGranularity), flag(w.accepted?.phonemeGranularity));
      add("EnableMiscue godtatt", `${yesNo(w.accepted?.enableMiscue)}${f?.errorTypes?.length ? ` · ErrorType: ${f.errorTypes.join(", ")}` : ""}`, flag(w.accepted?.enableMiscue));
      if (f) {
        add("Words[].Phonemes", f.phonemes
          ? `fylt · ${f.wordsWithPhonemes}/${f.words} ord · ${f.phonemesWithName}/${f.phonemes} med navn · ${f.phonemesWithScore}/${f.phonemes} med score`
          : `tomt · ${f.words} ord`, f.phonemesWithName ? "ok" : "info");
        add("Scorer ligger i", f.scoresAt || "ingen NBest", f.scoresAt && f.scoresAt !== "missing" ? "ok" : "bad");
        add("RecognitionStatus", f.recognitionStatus ?? "mangler", f.recognitionStatus === "Success" ? "ok" : "bad");
        add("Ord med Offset/Duration", `${f.wordsWithOffsets}/${f.words}`, f.words && f.wordsWithOffsets === f.words ? "ok" : "info");
        add("Ord med Syllables", `${f.wordsWithSyllables}/${f.words}`);
      }
    }
    add("Forsinkelse", `klient ${ms(c.ms)}${w ? ` · Worker ${ms(w.workerMs)} · Azure ${a ? ms(a.ms) : "–"}` : ""}`);
  }

  const au = d.audio || {};
  add("Lyd", `${typeof au.seconds === "number" ? au.seconds.toFixed(1) : "?"} s · ${kb(au.wavBytes)} WAV${au.base64Chars ? ` · ${kb(au.base64Chars)} base64` : ""}`);
  const r = d.recorder;
  if (r) add("Opptak", `${r.mimeType || "ukjent format"} · ${kb(r.blobBytes)} · nivåmåler ${yesNo(r.meterWorked)} · hørte tale ${yesNo(r.heardSpeech)}`);
  if (d.result) add("Resultat", `PronScore ${d.result.scores?.pron ?? "?"} · ${d.result.words} ord · fonemer ${yesNo(d.result.hasPhonemes)}`);
  if (d.coach) add("Coach (Claude)", `${d.coach.httpStatus || "ingen kontakt"} · ${ms(d.coach.ms)} · ${d.coach.tips} tips`, d.coach.httpStatus === 200 ? "ok" : "bad");
  return rows;
}

// Compact JSON for pasting into a chat. Raw Azure fields only for the latest
// attempt; nothing here ever contains keys or tokens (the Worker never sends them).
export function diagnosticsJson() {
  const last = kept.length - 1;
  let standalone = null;
  try { standalone = window.matchMedia("(display-mode: standalone)").matches; } catch {}
  return JSON.stringify({
    kind: "pronunciation-diagnostics",
    v: 1,
    copiedAt: new Date().toISOString(),
    ua: String(globalThis.navigator?.userAgent || "").slice(0, 160),
    standalone,
    attempts: kept.map((d, i) => (i === last || !d.worker ? d : { ...d, worker: { ...d.worker, raw: undefined } })),
  });
}

// true when the text reached the clipboard.
export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return !!ok;
  } catch { return false; }
}
