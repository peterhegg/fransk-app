export const ARTICLE_SETS = {
  fr: { options: ["le", "la", "les", "l'"], pattern: /^(?:(le|la|les)\s+|(l['’])\s*)(.+)$/i },
  "de-CH": { options: ["der", "die", "das"], pattern: /^(der|die|das)\s+()(.+)$/i },
};

export function extractArticle(form, lang) {
  const m = form.match((ARTICLE_SETS[lang] || ARTICLE_SETS.fr).pattern);
  if (!m) return null;
  return { article: (m[1] || m[2]).toLowerCase().replace("’", "'"), noun: m[3] };
}

// Pronunciation shown before answering must not give the article away.
export function hideArticleSound(phonetic, { answer, fromPhrase }) {
  if (!phonetic) return "";
  // Elision and liaison glue the article to the noun ("lami", "læ zartist").
  if (fromPhrase && (answer === "l'" || answer === "les")) return "";
  const [first, ...rest] = phonetic.trim().split(/\s+/);
  if (rest.length && /^(l|lə|le|la|læ|der|di|das)$/i.test(first)) return rest.join(" ");
  return fromPhrase && !rest.length ? "" : phonetic;
}

export function hideGenderHint(text) {
  return (text || "").replace(/\s*\((hankjønn|hunkjønn|intetkjønn|flertall)\)/gi, "");
}
