// Runs the load simulation. The short run below is part of the normal tests and guards the
// simulation itself. The full report is made with `npm run simulate`:
//   SIM_OUT=<file>   where the report goes (default: printed)
//   SIM_BANK=<file>  a word bank exported as text from the app, as a starting point
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { simulate, summarize, parseBank, formatRun, formatRow, SUMMARY_HEAD, DAY } from "./loadSimulation.js";
import { MASTERY_POINTS } from "../constants.js";

const START = new Date(2027, 0, 4, 0, 0).getTime();

// Small seeded generator (mulberry32), so every run gives the same numbers.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run(opts, seed = 1, bankText = null) {
  localStorage.clear();
  vi.spyOn(Math, "random").mockImplementation(seeded(seed));
  vi.setSystemTime(START);
  const startWords = bankText ? parseBank(bankText, START) : [];
  return simulate({ ...opts, startWords }, { setNow: (ms) => vi.setSystemTime(ms), startMs: START });
}

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"] }));
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("load simulation", () => {
  it("gives the same result for the same seed", () => {
    const a = summarize(run({ days: 30, accuracy: 0.8 }, 7));
    const b = summarize(run({ days: 30, accuracy: 0.8 }, 7));
    expect(a).toEqual(b);
  });

  it("takes in at most five new words per session and never loses a word", () => {
    const r = run({ days: 40, accuracy: 0.8, skipEvery: 5 });
    let bank = 0;
    for (const e of r.log) {
      expect(e.bank).toBeGreaterThanOrEqual(bank);
      expect(e.bank - bank).toBeLessThanOrEqual(5);
      if (!e.active) expect(e.answers).toBe(0);
      bank = e.bank;
    }
    expect(r.log.filter(e => !e.active)).toHaveLength(8);
    expect(r.end.bank).toBe(32 * 5);
  });

  it("reads a word bank exported from the app", () => {
    const words = parseBank("Ordbank — 2 ord\n✓ à = til / i (a) [pts:20] [goal:core] [cat:Adverb]\n✓ abandon = utgått (abådå) [pts:0] [goal:tdf] [cat:Tour]", START);
    expect(words).toMatchObject([{ fr: "à", points: MASTERY_POINTS, goal: "core" }, { fr: "abandon", points: 0, goal: "tdf", level: 0 }]);
    expect(words[0].nextReview).toBeLessThanOrEqual(START);
    expect(Math.abs(words[1].nextReview - START)).toBeLessThanOrEqual(DAY);
  });
});

describe.runIf(process.env.SIM)("load simulation, full report", () => {
  it("writes the report", () => {
    const bank = process.env.SIM_BANK ? readFileSync(process.env.SIM_BANK, "utf8") : null;
    const rows = [];
    const details = [];
    const section = (title) => { rows.push(`\n### ${title}\n\n${SUMMARY_HEAD}`); details.push(`## ${title}\n`); };
    const add = (title, opts, text = null) => {
      const r = run({ days: 200, ...opts }, 1, text);
      rows.push(formatRow(title, r));
      details.push(formatRun(title, summarize(r)));
    };
    const skip = { skipEvery: 5 };

    section("A. Ny elev, bare Dagens økt");
    for (const accuracy of [0.7, 0.8, 0.9]) {
      add(`${accuracy * 100} % riktig, øver hver dag`, { accuracy, skipEvery: 0 });
      add(`${accuracy * 100} % riktig, hopper over hver femte dag`, { accuracy, ...skip });
    }
    section("B. Ny elev, 80 % riktig, hopper over hver femte dag: andre måter å øve på");
    add("B1. Dagens økt og én runde Gloseøvelse (20 kort) hver dag", { accuracy: 0.8, ...skip, extraRounds: 1 });
    add("B2. Forslag: ingen nye ord når over 20 ord venter", { accuracy: 0.8, ...skip, whatIf: { pauseNewAbove: 20 } });
    add("B3. Forslag: 3 nye ord per økt", { accuracy: 0.8, ...skip, whatIf: { newPerDay: 3 } });
    add("B4. Forslag: 20 kort i repetisjonen", { accuracy: 0.8, ...skip, whatIf: { dueMax: 20 } });
    add("B5. Forslag: feil svar flytter ordet to trinn ned, ikke helt til start", { accuracy: 0.8, ...skip, whatIf: { softLapse: true } });
    add("B6. Forslag: lengre pauser etter 32 dager (64 og 128)", { accuracy: 0.8, ...skip, whatIf: { extraIntervals: [64, 128] } });
    add("B7. B2 + B5 + B6 sammen", { accuracy: 0.8, ...skip, whatIf: { pauseNewAbove: 20, softLapse: true, extraIntervals: [64, 128] } });

    if (bank) {
      section("C. Peters ordbank som start, bare Dagens økt, hopper over hver femte dag");
      for (const accuracy of [0.7, 0.8, 0.9]) add(`${accuracy * 100} % riktig`, { accuracy, ...skip }, bank);
      add("80 % riktig, 95 % på mestrede ord", { accuracy: 0.8, masteredAccuracy: 0.95, ...skip }, bank);

      section("D. Peters ordbank, forslag prøvd i simuleringen (80 % riktig, 95 % på mestrede ord, hopper over hver femte dag)");
      const base = { accuracy: 0.8, masteredAccuracy: 0.95, ...skip };
      add("D0. Som i dag", base, bank);
      add("D1. Ord under læring først i repetisjonen", { ...base, whatIf: { learningFirst: true } }, bank);
      add("D2. Mestrede ord hviler 30 dager", { ...base, whatIf: { masteredPauseDays: 30 } }, bank);
      add("D3. Ingen nye ord når over 20 ord venter", { ...base, whatIf: { pauseNewAbove: 20 } }, bank);
      add("D4. 3 nye ord per økt", { ...base, whatIf: { newPerDay: 3 } }, bank);
      add("D5. 20 kort i repetisjonen", { ...base, whatIf: { dueMax: 20 } }, bank);
      add("D6. D1 + D2 + D3 sammen", { ...base, whatIf: { learningFirst: true, masteredPauseDays: 30, pauseNewAbove: 20 } }, bank);
      const all = { learningFirst: true, masteredPauseDays: 30, pauseNewAbove: 20, softLapse: true, extraIntervals: [64, 128] };
      add("D7. D6 + feil svar to trinn ned + lengre pauser (64 og 128 dager)", { ...base, whatIf: all }, bank);
      add("D8. D7 og én runde Gloseøvelse hver dag", { ...base, extraRounds: 1, whatIf: all }, bank);
    }
    const report = ["# Belastningssimulering: tall", "", "Laget med `npm run simulate`. Forklaring står i `tellere-og-belastning.md`.", "", "## Oversikt: der det står etter 200 dager", ...rows, "", "# Detaljer: 200 dager delt i fire", "", ...details].join("\n");
    if (process.env.SIM_OUT) writeFileSync(process.env.SIM_OUT, report);
    else process.stdout.write(`\n${report}\n`);
    expect(report).toContain("Slutt:");
  });
});
