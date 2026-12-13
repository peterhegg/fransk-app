import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { BUTTON_TEXT, GAME_TEXT } from "./components/frame/instructions.js";

// Locks docs/gjennomgang/ordliste-grensesnitt.md: one word per action.
const BANNED = [
  /["'`>](🔊 )?Lytt["'`<]/, /Lytt (igjen|sakte|til |først|:)/, /["'`]Lytt:/, /Les opp["'`<]/, /Spill av( sakte)?["'`]/,
  /Neste (setning|spørsmål)? ?→/, /Neste ord →/, /Ferdig (🎉|✓)/, /["'`]Fullfør!/, /["'`>]Ny runde["'`<]/,
];
// Files that hold learning content, not interface text.
const SKIP = /\.test\.|languages|content|vocab|lessons|word-fixes/;

const sources = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return sources(path);
  return /\.jsx?$/.test(name) && !SKIP.test(path) ? [path] : [];
});

describe("interface words", () => {
  it("keeps the standard texts", () => {
    expect(BUTTON_TEXT).toMatchObject({
      check: "Sjekk svar", next: "Neste", seeResult: "Se resultat", finish: "Ferdig", playAgain: "Spill igjen",
      hear: "Hør", hearAgain: "Hør igjen", slow: "Sakte", hearSlow: "Hør sakte",
    });
    expect(GAME_TEXT.newRecord).toBe("Ny rekord!");
  });

  it("uses no other word for the same action", () => {
    const hits = sources("src").flatMap((file) => readFileSync(file, "utf8").split("\n")
      .map((line, i) => ({ line: line.trim(), at: `${file}:${i + 1}` }))
      .filter(({ line }) => !/^(\/\/|\*|\{?\/\*)/.test(line) && BANNED.some((rx) => rx.test(line)))
      .map(({ line, at }) => `${at}  ${line.slice(0, 100)}`));
    expect(hits).toEqual([]);
  });
});
