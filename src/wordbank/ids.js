let lastId = 0;

// Date.now() + Math.random() collides when many words are created in the same
// millisecond (text import), and a shared id makes edit and delete hit both.
export function nextWordId() {
  lastId = Math.max(Date.now(), lastId + 1);
  return lastId;
}
