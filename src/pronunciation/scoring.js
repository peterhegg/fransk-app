// Score thresholds, labels and the attempt summary shown in the UI.
export const GOOD_SCORE = 85; // same line as "praise, no tips" in feedback.js
export const PASS_SCORE = 70;
export const WEAK_SCORE = 60;
// Three steps for the learner: ≥ 85 bra, 60–84 nesten, < 60 øv mer.

// "good" | "ok" | "bad" — never colour alone: each level also has an icon and word.
export function levelOf(score) {
  if (typeof score !== "number") return "bad";
  return score >= GOOD_SCORE ? "good" : score >= WEAK_SCORE ? "ok" : "bad";
}

export const LEVEL_UI = {
  good: { icon: "✓", label: "bra", color: "var(--color-success)", bg: "var(--color-success-bg)", border: "var(--color-success-border)" },
  ok: { icon: "~", label: "nesten", color: "var(--text)", bg: "rgba(198,152,56,0.16)", border: "rgba(198,152,56,0.55)" },
  bad: { icon: "✗", label: "øv mer", color: "var(--color-error)", bg: "var(--color-error-bg)", border: "var(--color-error-border)" },
};

// Words Azure flagged as skipped, or inserted extras, are never "good".
export function wordLevel(w) {
  if (w.error === "Omission") return "bad";
  if (w.error === "Insertion") return "ok";
  return levelOf(w.accuracy);
}

export function summarize(result) {
  const pron = result.scores?.pron ?? null;
  const weak = result.words.filter(w => wordLevel(w) !== "good").sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0));
  return {
    pron,
    passed: typeof pron === "number" && pron >= PASS_SCORE && !result.words.some(w => w.error === "Omission"),
    level: levelOf(pron),
    weak,
  };
}

export function scoreSentence(summary) {
  if (summary.pron === null) return "Fikk ikke score";
  // Wording starts with ✓ / Nesten / Ikke helt so a11y-live.js announces it.
  if (summary.level === "good") return `✓ Bra uttale! ${Math.round(summary.pron)}/100`;
  if (summary.level === "ok") return `Nesten! ${Math.round(summary.pron)}/100`;
  return `Ikke helt. ${Math.round(summary.pron)}/100`;
}
