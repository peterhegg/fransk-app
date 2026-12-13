import { useState } from "react";

// Peter's decision 7: wrong cards come back at the end of the round in these
// exercises. One flag per exercise id (exercises.jsx). Everything else keeps
// its own order (Gloseøvelse: 3 places later, as before).
export const REQUEUE_WRONG = {
  "grammatikk-ovelse": true,
  "grammatikk-flervalg": true,
  "generert-flervalg": true,
};
export const requeuesWrong = (exerciseId) => !!REQUEUE_WRONG[exerciseId];

// How many times one card may come back in one round.
export const MAX_RETURNS = 1;

export const cardKeyOf = (c) => `${c.id ?? c.fr ?? c.question}|${c.reverse ? 1 : 0}`;

// `remaining` is the queue after the current card. Returns it with the card
// appended once more, unless it already came back MAX_RETURNS times.
export function requeueAtEnd(remaining, card, max = MAX_RETURNS) {
  const returns = card._returns || 0;
  if (returns >= max) return remaining;
  return [...remaining, { ...card, _returns: returns + 1 }];
}

// One card = one step on the progress line, however often it comes back.
// queue[0] is the current card; answered holds keys of cards answered before.
export function roundProgress(queue, checked, answered, keyOf = cardKeyOf) {
  const seen = new Set(answered);
  if (checked && queue[0]) seen.add(keyOf(queue[0]));
  const pending = new Set(queue.map(keyOf).filter(k => !seen.has(k)));
  const current = queue[0];
  return {
    done: seen.size,
    total: seen.size + pending.size,
    // True while the round is repeating cards that were wrong.
    repeating: !!current && pending.size === 0 && (!!current._returns || answered.has(keyOf(current))),
  };
}

// Keeps the answered keys for the mounted round. Updates state while
// rendering (React's "adjust state on prop change" pattern), no effect.
export function useRoundProgress(queue, checked, keyOf = cardKeyOf) {
  const [answered, setAnswered] = useState(() => new Set());
  const currentKey = queue[0] ? keyOf(queue[0]) : null;
  if (checked && currentKey != null && !answered.has(currentKey)) {
    const next = new Set(answered);
    next.add(currentKey);
    setAnswered(next);
  }
  return roundProgress(queue, checked, answered, keyOf);
}
