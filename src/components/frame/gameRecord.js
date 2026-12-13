import { useState } from "react";

// One record per game (and per mode), per language: storage-namespace.js
// prefixes the key for every language but French. Games never touch word points.
export const recordKey = (gameId, mode) => `fransk-game-record-${gameId}${mode ? `-${mode}` : ""}`;

// better: "higher" (points, words in a row) or "lower" (time in seconds).
export function isBetter(score, previous, better = "higher") {
  if (typeof score !== "number" || !Number.isFinite(score)) return false;
  if (previous == null) return better === "higher" ? score > 0 : true;
  return better === "higher" ? score > previous : score < previous;
}

export function loadRecord(gameId, mode) {
  try {
    const raw = JSON.parse(localStorage.getItem(recordKey(gameId, mode)) || "null");
    return raw && typeof raw.score === "number" ? raw : null;
  } catch { return null; }
}

function saveRecord(gameId, mode, score) {
  try { localStorage.setItem(recordKey(gameId, mode), JSON.stringify({ score, at: Date.now() })); } catch { /* storage full: keep playing */ }
}

// Saves the score when it beats the record. Returns what the result screen shows.
export function submitScore(gameId, mode, score, better = "higher") {
  const previous = loadRecord(gameId, mode)?.score ?? null;
  const isRecord = isBetter(score, previous, better);
  if (isRecord) saveRecord(gameId, mode, score);
  return { score, previous, isRecord, record: isRecord ? score : previous };
}

export function formatScore(score, unit = "points") {
  if (score == null) return "";
  if (unit !== "seconds") return String(score);
  const s = Math.max(0, Math.round(score));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Start → play → result, with the record for the chosen mode.
//   const g = useGameRecord("lyttejakt", { modes: ["words10", "seconds60"] });
//   g.phase, g.mode, g.setMode, g.record, g.start(), g.finish(score), g.result, g.again()
export function useGameRecord(gameId, { modes = [null], better = "higher", startPhase = "start" } = {}) {
  const [mode, setMode] = useState(modes[0]);
  const [phase, setPhase] = useState(startPhase);
  const [result, setResult] = useState(null);
  const [round, setRound] = useState(0);
  const record = loadRecord(gameId, mode)?.score ?? null;
  return {
    phase, mode, setMode, record, result, round,
    start: () => { setResult(null); setRound(r => r + 1); setPhase("play"); },
    finish: (score) => { const r = submitScore(gameId, mode, score, better); setResult(r); setPhase("result"); return r; },
    again: () => { setResult(null); setRound(r => r + 1); setPhase("play"); },
    toStart: () => { setResult(null); setPhase("start"); },
  };
}
