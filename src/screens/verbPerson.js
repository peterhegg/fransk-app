// Verb forms in the word bank are [form, type, norwegian]. The first Norwegian word is the person.
export function personLabel(type, translation) {
  if (type === "impv") return "du (bydeform)";
  const first = (translation || "").trim().split(/\s+/)[0];
  return /^(jeg|du|han|hun|det|man|vi|dere|de)$/i.test(first) ? first.toLowerCase() : "";
}
