// "Try again once" (Peter's rule): first wrong answer → try again; second wrong
// answer → show the correct answer. Not for timed games.
//
// The first answer is graded and scored by the screen as before. The hook only
// derives which stage the screen is in, so nothing flashes and nothing is
// stored. A screen that also scores the second attempt does that in its own
// submit handler (see HOWTO-RAMME.md).
import { useRef, useState } from "react";

// Pure stage logic, exported for tests.
//   firstResult: null (not answered yet) | "correct" | "close" | "wrong"
//   secondResult: null | "correct" | "close" | "wrong"
export function retryStage({ enabled, firstResult, secondResult }) {
  if (!firstResult) return "answer";
  if (firstResult !== "wrong" || !enabled) return "done";
  if (!secondResult) return "retry";
  return "done";
}

// The result to show once the card is finished.
export function finalResult({ enabled, firstResult, secondResult }) {
  if (enabled && firstResult === "wrong" && secondResult) return secondResult;
  return firstResult;
}

export function useRetryOnce({ enabled, firstResult, resetKey }) {
  const [second, setSecond] = useState({ key: null, result: null, input: "" });
  const takenFor = useRef(null); // blocks a double tap from scoring the retry twice
  const current = second.key === resetKey ? second : { key: resetKey, result: null, input: "" };
  const secondResult = current.result;
  const stage = retryStage({ enabled, firstResult, secondResult });
  return {
    stage,                               // "answer" | "retry" | "done"
    secondResult,
    secondInput: current.input,
    usedRetry: !!secondResult,
    result: finalResult({ enabled, firstResult, secondResult }),
    // Returns false when this card's retry was already used: then score nothing.
    submitSecond: (result, input = "") => {
      if (stage !== "retry" || takenFor.current === resetKey) return false;
      takenFor.current = resetKey;
      setSecond({ key: resetKey, result, input });
      return true;
    },
  };
}
