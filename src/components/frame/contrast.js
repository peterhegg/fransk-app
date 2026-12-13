// WCAG contrast measurement for the design tokens in design-system.css.
// Pure functions so the test (and anyone curious) can measure any profile:
//   profileTokens(css, { theme: "dark", lang: "de-CH" }) → { "--text": "#e8e4dc", ... }
//   contrastRatio("#000", "#fff") → 21

// Token blocks that make up each profile, in cascade order.
function profileSelectors({ theme, lang }) {
  const sel = [":root"];
  if (theme === "dark") sel.push('[data-theme="dark"]');
  if (lang && lang !== "fr") sel.push(`[data-lang="${lang}"]`);
  if (lang && lang !== "fr" && theme === "dark") sel.push(`[data-lang="${lang}"][data-theme="dark"]`);
  return sel;
}

// Reads every top-level block whose selector is exactly the given one.
function readBlocks(css, selector) {
  const out = {};
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(clean))) {
    if (m[1].trim() !== selector) continue;
    for (const decl of m[2].split(";")) {
      const i = decl.indexOf(":");
      if (i < 0) continue;
      const name = decl.slice(0, i).trim();
      if (name.startsWith("--")) out[name] = decl.slice(i + 1).trim();
    }
  }
  return out;
}

export function profileTokens(css, profile) {
  const tokens = {};
  for (const sel of profileSelectors(profile)) Object.assign(tokens, readBlocks(css, sel));
  const resolve = (v, depth = 0) => v.replace(/var\((--[\w-]+)\)/g, (_, n) => {
    if (depth > 8 || tokens[n] == null) return "";
    return resolve(tokens[n], depth + 1);
  });
  for (const k of Object.keys(tokens)) tokens[k] = resolve(tokens[k]);
  return tokens;
}

// "#abc", "#aabbcc", "rgba(r,g,b,a)", "rgb(r,g,b)" → { r, g, b, a } or null.
export function parseColor(str) {
  const s = (str || "").trim();
  let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const h = m[1].length === 3 ? m[1].split("").map(c => c + c).join("") : m[1];
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] };
  return null;
}

// Paints translucent colours over an opaque base. Layers are given top first.
export function flatten(...layers) {
  const cols = layers.map(l => (typeof l === "string" ? parseColor(l) : l));
  if (cols.some(c => !c)) throw new Error(`Unreadable colour in ${JSON.stringify(layers)}`);
  let base = cols[cols.length - 1];
  if (base.a < 1) throw new Error(`Bottom layer must be opaque: ${JSON.stringify(layers[layers.length - 1])}`);
  for (let i = cols.length - 2; i >= 0; i--) {
    const c = cols[i];
    base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a), a: 1 };
  }
  return base;
}

function luminance({ r, g, b }) {
  const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function contrastRatio(fg, bg) {
  const f = typeof fg === "string" ? parseColor(fg) : fg;
  const b = typeof bg === "string" ? parseColor(bg) : bg;
  const fgFlat = f.a < 1 ? flatten(f, b) : f;
  const [hi, lo] = [luminance(fgFlat), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const PROFILES = [
  { name: "fr lys", theme: "light", lang: "fr" },
  { name: "fr mørk", theme: "dark", lang: "fr" },
  { name: "de-CH lys", theme: "light", lang: "de-CH" },
  { name: "de-CH mørk", theme: "dark", lang: "de-CH" },
];

// Pairs that must stay readable. `on` lists the background layers, top first;
// the last one must be opaque. min: 4.5 = WCAG AA body text, 3 = icons, borders, bars.
export const CONTRAST_PAIRS = [
  { label: "tekst på bakgrunn", fg: "--text", on: ["--bg"], min: 4.5 },
  { label: "tekst på kort", fg: "--text", on: ["--surface-solid", "--bg"], min: 4.5 },
  { label: "dempet tekst på bakgrunn", fg: "--text-subtle", on: ["--bg"], min: 4.5 },
  { label: "dempet tekst på kort", fg: "--text-subtle", on: ["--surface-solid", "--bg"], min: 4.5 },
  { label: "svak tekst på bakgrunn", fg: "--text-muted", on: ["--bg"], min: 4.5 },
  { label: "knappetekst på aksent", fg: "--on-accent", on: ["--cream"], min: 4.5 },
  { label: "riktig-tekst i riktig-boks", fg: "--fb-correct", on: ["--fb-correct-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "feil-tekst i feil-boks", fg: "--fb-wrong", on: ["--fb-wrong-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "nesten-tekst i nesten-boks", fg: "--fb-close", on: ["--fb-close-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "vanlig tekst i riktig-boks", fg: "--text", on: ["--fb-correct-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "vanlig tekst i feil-boks", fg: "--text", on: ["--fb-wrong-bg", "--surface-solid", "--bg"], min: 4.5 },
  { label: "riktig-kant mot kort", fg: "--fb-correct-border", on: ["--surface-solid", "--bg"], min: 3 },
  { label: "feil-kant mot kort", fg: "--fb-wrong-border", on: ["--surface-solid", "--bg"], min: 3 },
  { label: "fremdriftslinje mot spor", fg: "--cream", on: ["--track", "--bg"], min: 3 },
  { label: "mørk aksent som tekst", fg: "--cream-deep", on: ["--surface-solid", "--bg"], min: 4.5 },
  { label: "aksent som tekst", fg: "--cream", on: ["--surface-solid", "--bg"], min: 4.5 },
  { label: "feilfarge som tekst", fg: "--color-error", on: ["--surface-solid", "--bg"], min: 4.5 },
  { label: "suksessfarge som tekst", fg: "--color-success", on: ["--surface-solid", "--bg"], min: 4.5 },
  { label: "kjønnsfarge hankjønn", fg: "--gender-m", on: ["--surface-solid", "--bg"], min: 4.5 },
  { label: "kjønnsfarge hunkjønn", fg: "--gender-f", on: ["--surface-solid", "--bg"], min: 4.5 },
  ...[1, 2, 3, 4].map(n => ({ label: `kategorifarge ${n} mot bakgrunn`, fg: `--cat-${n}`, on: ["--bg"], min: 4.5 })),
  ...[1, 2, 3, 4].map(n => ({ label: `kategorifarge ${n} mot kort`, fg: `--cat-${n}`, on: ["--surface-solid", "--bg"], min: 4.5 })),
];

export function measureProfile(css, profile, pairs = CONTRAST_PAIRS) {
  const t = profileTokens(css, profile);
  return pairs.map(p => {
    const missing = [p.fg, ...p.on].filter(n => !t[n]);
    if (missing.length) return { ...p, profile: profile.name, ratio: 0, error: `mangler ${missing.join(", ")}` };
    const bg = flatten(...p.on.map(n => t[n]));
    return { ...p, profile: profile.name, ratio: contrastRatio(t[p.fg], bg) };
  });
}
