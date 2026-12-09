// Sound categories that matter for a Norwegian speaker of French, plus the
// drill material for each. Azure's fr-FR output may be word-level only, so
// categories are derived from phoneme names when present and otherwise from the
// spelling of the word.

// id → Norwegian label, one-line `short` tip (coach result), longer tip, drill list (French + short Norwegian cue).
export const SOUNDS = {
  r: {
    short: "r bak i halsen, ikke rull med tungen.",
    label: "Fransk r",
    tip: "Lag r-en bak i halsen, som en lett gurgling. Ikke rull med tungen.",
    drill: [["rue", "gate"], ["rouge", "rød"], ["rire", "le"], ["garage", "garasje"], ["merci", "takk"], ["pour rien", "ingen årsak"]],
  },
  nasal: {
    short: "luft gjennom nesa, ikke si n-en.",
    label: "Nasalvokaler (on, an, in)",
    tip: "La luften gå gjennom nesa. Ikke si n-en til slutt.",
    drill: [["bon", "god"], ["blanc", "hvit"], ["vin", "vin"], ["pain", "brød"], ["maintenant", "nå"], ["un enfant", "et barn"]],
  },
  u: {
    short: "si i med runde lepper, som y.",
    label: "u (som i «tu»)",
    tip: "Si i, men rund leppene som for å blåse ut et lys.",
    drill: [["tu", "du"], ["rue", "gate"], ["salut", "hei"], ["lune", "måne"], ["sur", "på"], ["tu / tout", "du / alt"]],
  },
  ou: {
    short: "runde lepper, som u i «hus».",
    label: "ou (som i «nous»)",
    tip: "Som norsk u i «hus», men leppene helt runde og fremme.",
    drill: [["nous", "vi"], ["vous", "dere"], ["rouge", "rød"], ["où", "hvor"], ["beaucoup", "mye"], ["dessus / dessous", "over / under"]],
  },
  eu: {
    short: "si e med runde lepper, som ø.",
    label: "eu / œu",
    tip: "Som norsk ø: si e, og rund leppene.",
    drill: [["peu", "lite"], ["deux", "to"], ["heure", "time"], ["sœur", "søster"], ["fleur", "blomst"], ["peur", "frykt"]],
  },
  silent: {
    short: "siste bokstav sies ofte ikke.",
    label: "Stumme endelser",
    tip: "Siste bokstav (s, t, d, x, -ent) lyder ofte ikke. Slutt ordet rent.",
    drill: [["petit", "liten"], ["grand", "stor"], ["beaucoup", "mye"], ["ils parlent", "de snakker"], ["temps", "tid"], ["nuit", "natt"]],
  },
  liaison: {
    short: "bind sluttlyden til neste ord.",
    label: "Liaison",
    tip: "En stum slutt-konsonant låner seg til neste ord som starter på vokal.",
    drill: [["les amis", "vennene"], ["vous avez", "dere har"], ["un an", "ett år"], ["petit ami", "kjæreste"], ["deux heures", "to timer"], ["ils ont", "de har"]],
  },
  zhsh: {
    short: "j og g sies som sj.",
    label: "j, g og ch",
    tip: "j og g(e/i) er «sj» med stemme, som i «garasje». ch er norsk «sj».",
    drill: [["je", "jeg"], ["jour", "dag"], ["manger", "spise"], ["chat", "katt"], ["chercher", "lete"], ["chaussure", "sko"]],
  },
  oi: {
    short: "oi sies som wa.",
    label: "oi",
    tip: "oi er «wa»: si u og a rett etter hverandre.",
    drill: [["moi", "meg"], ["voiture", "bil"], ["trois", "tre"], ["boire", "drikke"], ["avoir", "å ha"], ["noir", "svart"]],
  },
  gn: {
    short: "gn sies som nj.",
    label: "gn og ill",
    tip: "gn er som «nj» i «sinjor». ill er som norsk j.",
    drill: [["montagne", "fjell"], ["ligne", "linje"], ["gagner", "vinne"], ["famille", "familie"], ["fille", "datter"], ["travailler", "jobbe"]],
  },
};

const VOWELS = "aeiouyàâäéèêëîïôöùûüœ";
const strip = (w) => w.toLowerCase().replace(/^[^a-zàâäéèêëîïôöùûüœç]+|[^a-zàâäéèêëîïôöùûüœç]+$/g, "");

// Which sound categories a single written word contains.
export function soundsOfWord(rawWord) {
  const w = strip(rawWord);
  const out = new Set();
  if (!w) return [];
  if (/r/.test(w)) out.add("r");
  if (/(a[mn]|e[mn]|o[mn]|i[mn]|u[mn]|ain|ein)(?![aeiouyàâäéèêëîïôöùûüœhmn])/.test(w)) out.add("nasal");
  if (/ou|où|oû/.test(w)) out.add("ou");
  // French [y]: a "u" that is not part of ou/eu/au/œu or silent in qu/gu.
  if (/[uùûü]/.test(w.replace(/ou|où|oû|eu|au|œu|qu|gu/g, "_"))) out.add("u");
  if (/eu|œu|œ/.test(w)) out.add("eu");
  if (w.length >= 3 && /(s|t|d|x|z|ent)$/.test(w)) out.add("silent");
  if (/^j|j|g[eiy]|ch/.test(w)) out.add("zhsh");
  if (/oi/.test(w)) out.add("oi");
  if (/gn|ill/.test(w)) out.add("gn");
  return [...out];
}

// Liaison candidates: a word ending in s/t/n/z/x/d followed by a vowel-initial (or mute h) word.
export function hasLiaison(word, nextWord) {
  const a = strip(word), b = strip(nextWord || "");
  return !!a && !!b && /[stnzxd]$/.test(a) && (VOWELS.includes(b[0]) || b[0] === "h");
}

// IPA / SAPI phoneme names Azure may return → category (null = not tracked).
const PHONEME_SOUND = [
  [/^[ʁrR]$/, "r"],
  [/[ɑɛɔœ]̃|^(an|on|in|un|ɑ̃|ɛ̃|ɔ̃|œ̃)$/, "nasal"],
  [/^[yɥ]$/, "u"],
  [/^u$/, "ou"],
  [/^[øœə]$/, "eu"],
  [/^[ʒʃ]$/, "zhsh"],
  [/^ɲ$/, "gn"],
];
export function soundOfPhoneme(ph) {
  const hit = PHONEME_SOUND.find(([re]) => re.test(ph));
  return hit ? hit[1] : null;
}

// Word results (from the Worker) → [{ sound, score }] samples for the log.
export function collectSoundSamples(words) {
  const samples = [];
  words.forEach((w, i) => {
    if (typeof w.accuracy !== "number") return;
    const fromPhonemes = Array.isArray(w.phonemes)
      ? w.phonemes.map(p => ({ sound: soundOfPhoneme(p.ph), score: p.accuracy })).filter(s => s.sound && typeof s.score === "number")
      : [];
    if (fromPhonemes.length) samples.push(...fromPhonemes);
    else for (const sound of soundsOfWord(w.word)) samples.push({ sound, score: w.accuracy });
    if (hasLiaison(w.word, words[i + 1]?.word) && typeof words[i + 1].accuracy === "number") {
      samples.push({ sound: "liaison", score: Math.min(w.accuracy, words[i + 1].accuracy) });
    }
  });
  return samples;
}
