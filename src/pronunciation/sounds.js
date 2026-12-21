// Sound categories that matter for a Norwegian speaker, per language, plus the
// drill material for each. Azure names phonemes for en-US only, so for French
// and German the categories are normally derived from the spelling of the word;
// phoneme names are used when present. Data is keyed by the app locale
// (see locale.js). Ids are unique across languages.
import { activeLocale, DEFAULT_LOCALE } from "./locale.js";

// id → Norwegian label, one-line `short` tip (coach result), longer tip, drill list (word + short Norwegian cue).
const FRENCH_SOUNDS = {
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

// Swiss Standard German: always "ss", never "ß".
const GERMAN_SOUNDS = {
  de_ich: {
    short: "ch etter i og e er som kj i «kjole».",
    label: "ich-lyden (ch)",
    tip: "Etter i, e, ä, ö, ü og konsonant: myk ch, som norsk kj i «kjole».",
    drill: [["ich", "jeg"], ["nicht", "ikke"], ["richtig", "riktig"], ["die Milch", "melk"], ["das Mädchen", "jente"], ["die Küche", "kjøkken"]],
  },
  de_ach: {
    short: "ch etter a, o, u skrapes bak i halsen.",
    label: "ach-lyden (ch)",
    tip: "Etter a, o, u og au: skrapende ch langt bak i halsen.",
    drill: [["acht", "åtte"], ["die Nacht", "natt"], ["das Buch", "bok"], ["auch", "også"], ["noch", "ennå"], ["machen", "gjøre"]],
  },
  de_ue: {
    short: "ü sies som norsk y.",
    label: "ü",
    tip: "ü er som norsk y: si i, og rund leppene.",
    drill: [["über", "over"], ["fünf", "fem"], ["die Tür", "dør"], ["grün", "grønn"], ["zurück", "tilbake"], ["früh", "tidlig"]],
  },
  de_oe: {
    short: "ö sies som norsk ø.",
    label: "ö",
    tip: "ö er som norsk ø: si e, og rund leppene.",
    drill: [["schön", "pen"], ["zwölf", "tolv"], ["hören", "høre"], ["können", "kunne"], ["der Löffel", "skje"], ["möchten", "ville gjerne"]],
  },
  de_u: {
    short: "tysk u sies som o i «sol».",
    label: "u",
    tip: "Tysk u er ikke norsk u. Si den som o i «sol».",
    drill: [["gut", "god"], ["du", "du"], ["die Uhr", "klokke"], ["der Fuss", "fot"], ["die Mutter", "mor"], ["der Hund", "hund"]],
  },
  de_ei: {
    short: "ei sies «ai», ie sies lang «i».",
    label: "ei og ie",
    tip: "ei sies «ai». ie sies som en lang «i». Se på den siste bokstaven.",
    drill: [["mein", "min"], ["der Wein", "vin"], ["drei", "tre"], ["vier", "fire"], ["die Liebe", "kjærlighet"], ["die Reise / der Riese", "reise / kjempe"]],
  },
  de_eu: {
    short: "eu og äu sies «åy».",
    label: "eu og äu",
    tip: "eu og äu sies «åy», nesten som «oi» i «konvoi».",
    drill: [["neu", "ny"], ["heute", "i dag"], ["teuer", "dyr"], ["die Leute", "folk"], ["der Freund", "venn"], ["die Häuser", "husene"]],
  },
  de_z: {
    short: "z sies «ts», ikke «s».",
    label: "z og tz",
    tip: "z og tz er «ts», som i «pizza». Start med en tydelig t.",
    drill: [["zehn", "ti"], ["zwei", "to"], ["die Zeit", "tid"], ["der Zug", "tog"], ["die Katze", "katt"], ["der Platz", "plass"]],
  },
  de_sch: {
    short: "sch er «sj». sp/st først: «sjp», «sjt».",
    label: "sch, sp og st",
    tip: "sch er «sj». Først i ordet sies sp som «sjp» og st som «sjt».",
    drill: [["die Schule", "skole"], ["der Tisch", "bord"], ["die Stadt", "by"], ["der Stuhl", "stol"], ["spielen", "spille"], ["sprechen", "snakke"]],
  },
  de_final: {
    short: "b, d, g til slutt blir p, t, k.",
    label: "Hard slutt (b, d, g)",
    tip: "Til slutt i ordet sies b som p, d som t og g som k.",
    drill: [["der Tag", "dag"], ["und", "og"], ["das Kind", "barn"], ["das Rad", "hjul"], ["gelb", "gul"], ["der Berg", "fjell"]],
  },
  de_v: {
    short: "v sies ofte som f.",
    label: "v",
    tip: "v sies ofte som f: «vier», «Vater». I noen lånord, som «Velo», sies v.",
    drill: [["vier", "fire"], ["viel", "mye"], ["von", "fra"], ["der Vater", "far"], ["der Vogel", "fugl"], ["vielleicht", "kanskje"]],
  },
  de_r: {
    short: "si r tydelig foran vokal.",
    label: "r",
    tip: "Si r tydelig foran vokal. Rulle-r og skarre-r går begge. -er til slutt blir nesten «a».",
    drill: [["rot", "rød"], ["der Reis", "ris"], ["die Strasse", "gate"], ["die Frage", "spørsmål"], ["der Lehrer", "lærer"], ["das Wasser", "vann"]],
  },
};

const SOUND_SETS = { "fr-FR": FRENCH_SOUNDS, "de-CH": GERMAN_SOUNDS };

// The categories of one language (French for an unknown locale).
export const soundsFor = (locale = activeLocale()) => SOUND_SETS[locale] || SOUND_SETS[DEFAULT_LOCALE];

// id → info across all languages, for looking up a known id.
export const SOUNDS = { ...FRENCH_SOUNDS, ...GERMAN_SOUNDS };

const VOWELS = "aeiouyàâäéèêëîïôöùûüœ";
const strip = (w) => w.toLowerCase().replace(/^[^a-zàâäéèêëîïôöùûüœç]+|[^a-zàâäéèêëîïôöùûüœç]+$/g, "");

function frenchSoundsOfWord(rawWord) {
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

function germanSoundsOfWord(rawWord) {
  const w = String(rawWord).toLowerCase().replace(/ß/g, "ss").replace(/^[^a-zäöü]+|[^a-zäöü]+$/g, "");
  const out = new Set();
  if (!w) return [];
  // "chs" is [ks] (sechs); "sch" is its own sound.
  if (/([ieäöülnrd]|eu|äu)ch(?!s)/.test(w)) out.add("de_ich");
  if (/([ao]|(?:^|[^eä])u)ch(?!s)/.test(w)) out.add("de_ach");
  if (/ü/.test(w)) out.add("de_ue");
  if (/ö/.test(w)) out.add("de_oe");
  // A "u" of its own: not part of au, eu, äu or qu.
  if (/u/.test(w.replace(/au|eu|äu|qu/g, "_"))) out.add("de_u");
  if (/ei|ie/.test(w)) out.add("de_ei");
  if (/eu|äu/.test(w)) out.add("de_eu");
  if (/z|tion/.test(w)) out.add("de_z");
  if (/sch|^(ver|auf|vor)?s[pt]/.test(w)) out.add("de_sch");
  // Final devoicing; "-ng" is not a [k].
  if (/(b|d|(?:^|[^n])g)$/.test(w)) out.add("de_final");
  if (/v/.test(w)) out.add("de_v");
  if (/r/.test(w)) out.add("de_r");
  return [...out];
}

const SPELLING_RULES = { "fr-FR": frenchSoundsOfWord, "de-CH": germanSoundsOfWord };

// Which sound categories a single written word contains.
export function soundsOfWord(rawWord, locale = activeLocale()) {
  return (SPELLING_RULES[locale] || SPELLING_RULES[DEFAULT_LOCALE])(rawWord);
}

// Liaison candidates: a word ending in s/t/n/z/x/d followed by a vowel-initial (or mute h) word.
export function hasLiaison(word, nextWord) {
  const a = strip(word), b = strip(nextWord || "");
  return !!a && !!b && /[stnzxd]$/.test(a) && (VOWELS.includes(b[0]) || b[0] === "h");
}

// IPA / SAPI phoneme names Azure may return → category (null = not tracked).
const FRENCH_PHONEMES = [
  [/^[ʁrR]$/, "r"],
  [/[ɑɛɔœ]̃|^(an|on|in|un|ɑ̃|ɛ̃|ɔ̃|œ̃)$/, "nasal"],
  [/^[yɥ]$/, "u"],
  [/^u$/, "ou"],
  [/^[øœə]$/, "eu"],
  [/^[ʒʃ]$/, "zhsh"],
  [/^ɲ$/, "gn"],
];
const GERMAN_PHONEMES = [
  [/^ç$/, "de_ich"],
  [/^[xχ]$/, "de_ach"],
  [/^[yʏ]ː?$/, "de_ue"],
  [/^[øœ]ː?$/, "de_oe"],
  [/^[uʊ]ː?$/, "de_u"],
  [/^(a[ɪi]̯?|iː)$/, "de_ei"],
  [/^ɔ[ʏøɪy]̯?$/, "de_eu"],
  [/^t͡?s$/, "de_z"],
  [/^ʃ$/, "de_sch"],
  [/^[rʁʀɐ]$/, "de_r"],
];
const PHONEME_RULES = { "fr-FR": FRENCH_PHONEMES, "de-CH": GERMAN_PHONEMES };

export function soundOfPhoneme(ph, locale = activeLocale()) {
  const hit = (PHONEME_RULES[locale] || PHONEME_RULES[DEFAULT_LOCALE]).find(([re]) => re.test(ph));
  return hit ? hit[1] : null;
}

// Word results (from the Worker) → [{ sound, score }] samples for the log.
export function collectSoundSamples(words, locale = activeLocale()) {
  const samples = [];
  words.forEach((w, i) => {
    if (typeof w.accuracy !== "number") return;
    const fromPhonemes = Array.isArray(w.phonemes)
      ? w.phonemes.map(p => ({ sound: soundOfPhoneme(p.ph, locale), score: p.accuracy })).filter(s => s.sound && typeof s.score === "number")
      : [];
    if (fromPhonemes.length) samples.push(...fromPhonemes);
    else for (const sound of soundsOfWord(w.word, locale)) samples.push({ sound, score: w.accuracy });
    // Liaison is a French category.
    if (locale === DEFAULT_LOCALE && hasLiaison(w.word, words[i + 1]?.word) && typeof words[i + 1].accuracy === "number") {
      samples.push({ sound: "liaison", score: Math.min(w.accuracy, words[i + 1].accuracy) });
    }
  });
  return samples;
}
