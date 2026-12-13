function normalizeSentence(s) {
  return s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,!?;:«»"""]/g, " ")
    .replace(/[''`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// The words as written, position by position the same as the normalized ones,
// so the explanation can show accents, apostrophes and umlauts.
function writtenWords(s) {
  return s.split(/[\s.,!?;:«»"""]+/).filter(w => normalizeSentence(w));
}

function wordLevenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return dp[m][n];
}

// True when the words the answer shares with the key cannot all be paired up in
// the key's order.
function isOutOfOrder(inpWords, corWords, matches) {
  const free = [...corWords];
  let shared = 0;
  const unpaired = inpWords.filter(iw => {
    const at = free.indexOf(iw);
    if (at === -1) return true;
    free.splice(at, 1);
    shared++;
    return false;
  });
  for (const iw of unpaired) {
    const at = free.findIndex(cw => matches(iw, cw));
    if (at !== -1) { free.splice(at, 1); shared++; }
  }

  // Longest common subsequence: the most pairs that keep both orders.
  let row = Array(corWords.length + 1).fill(0);
  for (const iw of inpWords) {
    const next = [0];
    corWords.forEach((cw, j) => next.push(matches(iw, cw) ? row[j] + 1 : Math.max(next[j], row[j + 1])));
    row = next;
  }
  return row[corWords.length] < shared;
}

export function checkSentenceAnswer(input, correctFr) {
  const inp = normalizeSentence(input);
  const cor = normalizeSentence(correctFr);

  if (inp === cor) return { result: "correct", explanation: "" };

  const inpWords = inp.split(" ").filter(Boolean);
  const corWords = cor.split(" ").filter(Boolean);
  const tol = (w) => Math.max(1, Math.floor(w.length / 5));

  const matches = (iw, cw) => iw === cw || wordLevenshtein(iw, cw) <= tol(cw);

  const missing = corWords.filter(cw => !inpWords.some(iw => matches(iw, cw)));
  const extra = inpWords.filter(iw => !corWords.some(cw => matches(iw, cw)));
  const matchRatio = (corWords.length - missing.length) / Math.max(corWords.length, 1);

  const outOfOrder = isOutOfOrder(inpWords, corWords, matches);

  const written = (text, words, picked) => writtenWords(text).filter((_, i) => picked.includes(words[i])).join(" ");

  const parts = [];
  if (missing.length) parts.push(`Mangler: «${written(correctFr, corWords, missing)}»`);
  if (extra.length) parts.push(`Ekstra ord: «${written(input, inpWords, extra)}»`);
  if (outOfOrder) parts.push("Feil rekkefølge på ordene");
  const explanation = parts.join(" · ");

  if (!outOfOrder && matchRatio >= 0.85) return { result: "close", explanation };
  return { result: "wrong", explanation };
}

const RANK = { correct: 2, close: 1, wrong: 0 };

// Checks against the main key and its accepted alternatives and keeps the best
// verdict. On a tie the earlier key wins, so a wrong answer shows the main key.
export function checkAgainstKeys(input, keys) {
  return keys
    .map(key => ({ ...checkSentenceAnswer(input, key), key }))
    .reduce((best, next) => (RANK[next.result] > RANK[best.result] ? next : best));
}
