// Guard: every localStorage access in the app must use a key that backup knows.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isAppKey } from "./storage-keys.js";
import { recordKey, LEGACY_RECORD_KEYS } from "./components/frame/gameRecord.js";

// Calls whose key is a variable or an expression. Before adding one, check that
// every value it can take is matched by isAppKey.
const DYNAMIC = {
  "components/frame/gameRecord.js": ["key", "recordKey("],
  "screens/TourSpurtScreen.jsx": ["recordKey("],
  "interview/progress.js": ["key"],
  "memory-aid/index.js": ["key"],
  "utils.jsx": ["backupKey", "stashKey"],
  "wordbank/paren-repair.js": ["backupKey"], // WORDS_KEY + "-paren-repair-backup"
  "storage-namespace.js": ["nk("],
  "backup.js": ["k", "flag"], // flag: the MIGRATION_FLAGS values
  "widget-link.js": ["key"], // read only: the activity log key, plain or with a language prefix
};

const sources = [
  ...readdirSync("src", { recursive: true })
    .filter((f) => /\.jsx?$/.test(f) && !/\.test\.|test-setup/.test(f))
    .map((f) => [f.replaceAll("\\", "/"), readFileSync(join("src", f), "utf8")]),
  ["theme-init.js", readFileSync("public/theme-init.js", "utf8")],
];

const CONSTANT = /\bconst\s+([A-Za-z_]\w*)\s*=\s*(["'`])([^"'`\n]*)\2/g;
const constantsIn = (code) => [...code.matchAll(CONSTANT)].map((m) => [m[1], m[3]]);
const allConstants = sources.flatMap(([, code]) => constantsIn(code));

const ACCESS = /\b(?:localStorage|storage|rawStorage|target)\??\.(?:get|set|remove)Item\(\s*(["'`][^"'`]*["'`]|[\w.]+\(?)/g;

function valuesFor(alias, code) {
  // `import { KEY as PREFS_KEY }` is looked up under its exported name.
  const name = code.match(new RegExp(`\\b(\\w+)\\s+as\\s+${alias}\\b`))?.[1] ?? alias;
  const local = constantsIn(code).filter(([n]) => n === name);
  return (local.length ? local : allConstants.filter(([n]) => n === name)).map(([, v]) => v);
}

describe("localStorage keys", () => {
  it("are all matched by isAppKey", () => {
    const unknown = [];
    let checked = 0;
    for (const [path, code] of sources) {
      for (const [, arg] of code.matchAll(ACCESS)) {
        checked++;
        if (DYNAMIC[path]?.includes(arg)) continue;
        const values = /^["'`]/.test(arg) ? [arg.slice(1, -1)] : valuesFor(arg, code);
        if (!values.length || !values.every(isAppKey)) unknown.push(`${path}: ${arg}`);
      }
    }
    expect(unknown).toEqual([]);
    expect(checked).toBeGreaterThan(80);
  });

  it("are never accessed as properties, which the guard cannot see", () => {
    const found = sources.filter(([, code]) => /\blocalStorage(\[|\.(?!(?:getItem|setItem|removeItem|length|key|clear)\b)\w+\s*=)/.test(code));
    expect(found.map(([path]) => path)).toEqual([]);
  });

  it("include keys built at runtime", () => {
    expect(isAppKey(recordKey("memory"))).toBe(true);
    expect(isAppKey("de-CH:" + recordKey("lyttejakt", "words10"))).toBe(true);
    expect(Object.values(LEGACY_RECORD_KEYS).every(isAppKey)).toBe(true);
  });
});
