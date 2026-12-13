import { useState } from "react";

// One record per game (and per mode), per language: storage-namespace.js
// prefixes the key for every language but French. Games never touch word points.
export const recordKey = (gameId, mode) => `fransk-game-record-${gameId}${mode ? `-${mode}` : ""}`;

// Games whose board can be smaller than usual (Memory, Kryssord) keep one record
// per size. The usual size keeps the plain key, so records saved before stay put.
export const sizeMode = (size, usual) => (size === usual ? null : String(size));

// better: "higher" (points, words in a row) or "lower" (time in seconds).
export function isBetter(score, previous, better = "higher") {
  if (typeof score !== "number" || !Number.isFinite(score)) return false;
  if (previous == null) return better === "higher" ? score > 0 : true;
  return better === "higher" ? score > previous : score < previous;
}

// Records from before the shell. Read once and copied to the new key; the old
// key stays untouched so nothing is lost.
export const LEGACY_RECORD_KEYS = {
  tidspress: "fransk-tidspress-highscore",
};

function readLegacy(gameId, mode) {
  const key = !mode && LEGACY_RECORD_KEYS[gameId];
  if (!key) return null;
  try {
    const n = parseFloat(localStorage.getItem(key) || "");
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch { return null; }
}

export function loadRecord(gameId, mode) {
  try {
    const raw = JSON.parse(localStorage.getItem(recordKey(gameId, mode)) || "null");
    if (raw && Number.isFinite(raw.score) && raw.score >= 0) return raw;
  } catch { /* broken value: fall through to legacy */ }
  const legacy = readLegacy(gameId, mode);
  if (legacy == null) return null;
  const moved = { score: legacy, at: Date.now(), from: LEGACY_RECORD_KEYS[gameId] };
  try { localStorage.setItem(recordKey(gameId, mode), JSON.stringify(moved)); } catch { /* read-only: still show it */ }
  return moved;
}

function saveRecord(gameId, mode, score) {
  try { localStorage.setItem(recordKey(gameId, mode), JSON.stringify({ score, at: Date.now() })); } catch { /* storage full: keep playing */ }
}

// Saves the score when it beats the record (equal is not a record). The old
// record is read BEFORE saving, so the result can say «… → …» correctly.
// Returns what the result screen shows.
export function submitScore(gameId, mode, score, better = "higher") {
  const previous = loadRecord(gameId, mode)?.score ?? null;
  const isRecord = isBetter(score, previous, better);
  if (isRecord) saveRecord(gameId, mode, score);
  return { score, previous, isRecord, record: isRecord ? score : previous };
}

// unit: "points" (Tidspress), "percent" (Kategorisortering), "seconds" (Memory, Kryssord, Sudoku).
export function formatScore(score, unit = "points") {
  if (score == null) return "";
  if (unit === "percent") return `${Math.round(score)} %`;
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
    // scoreMode: when the mode is only known at the end of the round (board size).
    finish: (score, scoreMode = mode) => { const r = submitScore(gameId, scoreMode, score, better); setResult(r); setPhase("result"); return r; },
    again: () => { setResult(null); setRound(r => r + 1); setPhase("play"); },
    toStart: () => { setResult(null); setPhase("start"); },
  };
}
