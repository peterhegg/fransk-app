// Curated vocabulary for the author interview (static, reviewed-by-hand list; no runtime AI).
// Themes: writing and publishing, the novelist's world, and the social/emotional themes a
// conversation about a contemporary French novel tends to touch (depression, solitude,
// consumer society, irony). Shape matches STATIC_VOCAB entries: base form without article for
// nouns, Norwegian definite gloss for nouns, Norwegian-style phonetics, and article forms so
// the article exercises work. Verbs, adjectives and phrases carry forms:[].
// All entries are unreviewed by a native speaker: see docs/intervju-sporsmal.md for the process.

export const INTERVIEW_GOAL_ID = "interview";

// Goal entry, injected next to the other goals by the French language module.
export const INTERVIEW_GOAL = {
  id: INTERVIEW_GOAL_ID,
  label: "Forfatterintervju",
  desc: "Skriving, bøker, forlag og temaer som depresjon, ensomhet og samfunn – ord til intervjuet",
  target: 80,
};

const VOWEL = /^[aeiouyéèêàâîôûh]/i;

// Noun helper. g: "m" | "f". pl: false = uncountable (singular form only), string = custom plural.
function N(fr, g, no, p, pl = true) {
  const art = VOWEL.test(fr) ? "l'" : g === "m" ? "le " : "la ";
  const forms = [[`${art}${fr}`, "n", no]];
  if (pl) {
    const plural = typeof pl === "string" ? pl : `${fr}s`;
    forms.push([`les ${plural}`, "np", `${no} (flertall)`]);
  }
  return { fr, no, p, forms };
}
const W = (fr, no, p) => ({ fr, no, p, forms: [] });

export const INTERVIEW_VOCAB = [
  // Writing and publishing
  N("romancier", "m", "romanforfatteren", "romåsjæ"),
  N("lecteur", "m", "leseren", "læktør"),
  N("éditeur", "m", "forleggeren / redaktøren", "editør"),
  N("maison d'édition", "f", "forlaget", "mæzå dedisjå", "maisons d'édition"),
  N("manuscrit", "m", "manuskriptet", "manyskri"),
  N("chapitre", "m", "kapittelet", "sjapitr"),
  N("style", "m", "stilen", "stil"),
  N("plume", "f", "pennen", "plym"),
  N("inspiration", "f", "inspirasjonen", "æspirasjå", false),
  N("écriture", "f", "skrivingen / skrivemåten", "ekrityr", false),
  N("récit", "m", "fortellingen", "resi"),
  N("personnage", "m", "personen (i en bok)", "pærsonasj"),
  N("intrigue", "f", "handlingen", "ætrig"),
  N("narrateur", "m", "fortelleren", "naratør"),
  N("critique", "f", "kritikken / anmeldelsen", "kritik"),
  N("brouillon", "m", "kladden", "brujå"),
  N("tirage", "m", "opplaget", "tirasj"),
  N("succès", "m", "suksessen", "syksæ", "succès"),
  N("rentrée littéraire", "f", "høstens boksesong", "råtræ literær", false),
  N("librairie", "f", "bokhandelen", "libræri"),
  W("publier", "å publisere / å gi ut", "pyblijæ"),
  W("raconter", "å fortelle", "rakåtæ"),
  W("décrire", "å beskrive", "dekrir"),
  W("inspirer", "å inspirere", "æspiræ"),
  W("relire", "å lese om igjen", "rəlir"),
  W("évoquer", "å nevne / å vekke minner om", "evokæ"),
  W("aborder", "å ta opp (et tema)", "abordæ"),
  W("souligner", "å understreke", "sulinjæ"),
  W("affirmer", "å hevde", "afirmæ"),
  W("prétendre", "å påstå", "pretådr"),
  W("résumer", "å oppsummere", "rezymæ"),
  W("dénoncer", "å fordømme / å avsløre", "denåsæ"),
  W("provoquer", "å provosere", "provokæ"),
  W("choquer", "å sjokkere", "sjokæ"),
  W("douter", "å tvile", "dutæ"),
  W("imaginer", "å forestille seg", "imasjinæ"),
  // Inner life and themes
  N("solitude", "f", "ensomheten", "solityd", false),
  N("mélancolie", "f", "melankolien", "melåkoli", false),
  N("angoisse", "f", "angsten", "ågwas"),
  N("désespoir", "m", "fortvilelsen", "dezæspwar", false),
  N("ennui", "m", "kjedsomheten", "ånwi", false),
  N("désir", "m", "begjæret", "dezir"),
  N("sexualité", "f", "seksualiteten", "sæksyalitæ", false),
  N("vieillesse", "f", "alderdommen", "vjæjæs", false),
  N("regard", "m", "blikket", "rəgar"),
  N("foi", "f", "troen", "fwa", false),
  N("religion", "f", "religionen", "rəlisjå"),
  N("divorce", "m", "skilsmissen", "divors"),
  // Society
  N("mondialisation", "f", "globaliseringen", "mådjalizasjå", false),
  N("consommation", "f", "forbruket", "kåsomasjå", false),
  N("capitalisme", "m", "kapitalismen", "kapitalism", false),
  N("libéralisme", "m", "liberalismen", "liberalism", false),
  N("individualisme", "m", "individualismen", "ædividyalism", false),
  N("déclin", "m", "forfallet / nedgangen", "deklæ", false),
  N("effondrement", "m", "sammenbruddet", "efådrəmå"),
  N("civilisation", "f", "sivilisasjonen", "sivilizasjå"),
  N("modernité", "f", "moderniteten", "modærnitæ", false),
  N("actualité", "f", "aktualiteten / nyhetene", "aktyalitæ"),
  N("avenir", "m", "fremtiden", "avnir"),
  N("classe moyenne", "f", "middelklassen", "klas mwajæn", "classes moyennes"),
  N("banlieue", "f", "forstaden", "båljø"),
  N("chômage", "m", "arbeidsledigheten", "sjomasj", false),
  N("laïcité", "f", "sekularismen (statens nøytralitet)", "laisitæ", false),
  // Tone and genre
  N("ironie", "f", "ironien", "ironi", false),
  N("cynisme", "m", "kynismen", "sinism", false),
  N("pessimisme", "m", "pessimismen", "pesimism", false),
  N("satire", "f", "satiren", "satir"),
  N("humour", "m", "humoren", "ymur", false),
  N("sarcasme", "m", "sarkasmen", "sarkasm"),
  N("provocation", "f", "provokasjonen", "provokasjå"),
  N("polémique", "f", "polemikken / striden", "polemik"),
  N("scandale", "m", "skandalen", "skådal"),
  N("dystopie", "f", "dystopien", "distopi"),
  W("lucide", "klarsynt", "lysid"),
  W("désabusé", "desillusjonert", "dezabyzæ"),
  W("cynique", "kynisk", "sinik"),
  W("ironique", "ironisk", "ironik"),
  W("pessimiste", "pessimistisk", "pesimist"),
  W("dépressif", "deprimert / depressiv", "depræsif"),
  W("solitaire", "ensom / som lever for seg selv", "solitær"),
  W("contemporain", "samtids- / moderne", "kåtåporæ"),
  W("littéraire", "litterær", "literær"),
  // Linking phrases for answers
  W("autrement dit", "med andre ord", "otrəmå di"),
  W("d'ailleurs", "forresten", "dajør"),
  W("justement", "nettopp", "sjystəmå"),
];
