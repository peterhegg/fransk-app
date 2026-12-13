let lastId = 0;

// Date.now() + Math.random() collides when many words are created in the same
// millisecond (text import), and a shared id makes edit and delete hit both.
export function nextWordId() {
  lastId = Math.max(Date.now(), lastId + 1);
  return lastId;
}

// Words saved before nextWordId existed can share an id, which makes points and
// edits hit several words. Keep the first word with an id, give later ones a
// fresh id. Returns the same array when nothing is shared (so callers can skip
// saving) and never drops or reorders words.
export function repairDuplicateIds(words) {
  if (!Array.isArray(words)) return words;
  const seen = new Set();
  let changed = false;
  const out = words.map(w => {
    if (!w || typeof w !== "object") return w;
    if (!seen.has(w.id)) { seen.add(w.id); return w; }
    let id = nextWordId();
    while (seen.has(id)) id = nextWordId();
    seen.add(id);
    changed = true;
    return { ...w, id };
  });
  return changed ? out : words;
}
