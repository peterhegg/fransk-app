// "Anbefalt for deg nå" on the Øv tab. Pure: ranks exercises from data the
// app already has (due words, weak sounds, interview questions, today's session).
// Each item: { id, label, reason } where id is a startMode() id, or "okt" for
// starting/resuming Dagens økt.

import { MASTERY_LABELS } from "../constants.js";

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// Same name as the glose-tier-0 card in the Ordforråd row.
export const NEW_WORDS_LABEL = `Øv: ${cap(MASTERY_LABELS[0])}`;

export const MAX_RECOMMENDATIONS = 4;

export function recommend({
  oktAvailable = false, oktFinished = false, oktRunning = false,
  dueCount = 0, weakSounds = [], questionsNotReady = 0,
  newWordCount = 0, hasWords = true, hasGrammar = false,
} = {}) {
  const out = [];
  if (oktAvailable && !oktFinished) {
    out.push({ id: "okt", label: oktRunning ? "Fortsett dagens økt" : "Dagens økt", reason: oktRunning ? "Du er i gang" : "Ikke gjort i dag" });
  }
  if (dueCount > 0) out.push({ id: "okt-due", label: "Repetisjon", reason: `${dueCount} ord skal repeteres nå` });
  if (weakSounds.length > 0) {
    const names = weakSounds.slice(0, 2).map(s => s.label || s.id).join(", ");
    out.push({ id: "si-ordet", label: "Si ordet", reason: `Øv på svake lyder: ${names}` });
  }
  if (questionsNotReady > 0) out.push({ id: "intervju", label: "Intervju", reason: `${questionsNotReady} spørsmål er ikke klare ennå` });
  if (hasWords && newWordCount > 0) out.push({ id: "glose-tier-0", label: NEW_WORDS_LABEL, reason: `${newWordCount} ord du ikke har lært ennå` });
  if (hasGrammar) out.push({ id: "grammatikk-ovelse", label: "Grammatikkøvelse", reason: "Hold reglene varme" });
  // Always something playful to round off the row.
  out.push({ id: "lyttedetektiv", label: "Lyttedetektiv", reason: "Tren øret – kort og lett" });
  out.push({ id: "memory-match", label: "Memory", reason: "En rolig runde" });

  const seen = new Set();
  return out.filter(r => !seen.has(r.id) && seen.add(r.id)).slice(0, MAX_RECOMMENDATIONS);
}
