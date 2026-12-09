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
  N("romancier", "m", "romanforfatteren", "romånsje"),
  N("lecteur", "m", "leseren", "læktør"),
  N("éditeur", "m", "forlegger / redaktør", "editør"),
  N("maison d'édition", "f", "forlaget", "mæzå dedisjå", "maisons d'édition"),
  N("manuscrit", "m", "manuskriptet", "manyskri"),
  N("chapitre", "m", "kapittelet", "sjapitrə"),
  N("style", "m", "stilen", "stil"),
  N("plume", "f", "pennen", "plym"),
  N("inspiration", "f", "inspirasjonen", "ænspirasjå", false),
  N("écriture", "f", "skrivingen / skrivemåten", "ekrityr", false),
  N("récit", "m", "fortellingen", "resi"),
  N("personnage", "m", "personen (i en bok)", "pærsånasj"),
  N("intrigue", "f", "handlingen", "ætrig"),
  N("narrateur", "m", "fortelleren", "naratør"),
  N("critique", "f", "kritikken / anmeldelsen", "kritik"),
  N("brouillon", "m", "kladden", "brujå"),
  N("tirage", "m", "opplaget", "tirasj"),
  N("succès", "m", "suksessen", "syksæ", "succès"),
  N("rentrée littéraire", "f", "høstens boksesong", "råntre literær", false),
  N("librairie", "f", "bokhandelen", "libreri"),
  W("publier", "å publisere / å gi ut", "pyblie"),
  W("raconter", "å fortelle", "rakåntæ"),
  W("décrire", "å beskrive", "dekrir"),
  W("inspirer", "å inspirere", "ænspire"),
  W("relire", "å lese om igjen", "rølir"),
  W("évoquer", "å nevne / å vekke minner om", "evåke"),
  W("aborder", "å ta opp (et tema)", "abårde"),
  W("souligner", "å understreke", "sulinje"),
  W("affirmer", "å hevde", "afirme"),
  W("prétendre", "å påstå", "pretåndrə"),
  W("résumer", "å oppsummere", "rezyme"),
  W("dénoncer", "å fordømme / å avsløre", "denånsæ"),
  W("provoquer", "å provosere", "pråvåke"),
  W("choquer", "å sjokkere", "sjåke"),
  W("douter", "å tvile", "dute"),
  W("imaginer", "å forestille seg", "imasjine"),
  // Inner life and themes
  N("solitude", "f", "ensomheten", "sålityd", false),
  N("mélancolie", "f", "melankolien", "melånkåli", false),
  N("angoisse", "f", "angsten", "ångwas"),
  N("désespoir", "m", "fortvilelsen", "dezɛspwar", false),
  N("ennui", "m", "kjedsomheten", "ånnyi", false),
  N("désir", "m", "begjæret", "dezir"),
  N("sexualité", "f", "seksualiteten", "sɛksyalite", false),
  N("vieillesse", "f", "alderdommen", "vjɛjɛs", false),
  N("regard", "m", "blikket", "rəgar"),
  N("foi", "f", "troen", "fwa", false),
  N("religion", "f", "religionen", "rəliʒjå"),
  N("divorce", "m", "skilsmissen", "divårs"),
  // Society
  N("mondialisation", "f", "globaliseringen", "måndjalisasjå", false),
  N("consommation", "f", "forbruket", "kånsåmasjå", false),
  N("capitalisme", "m", "kapitalismen", "kapitalism", false),
  N("libéralisme", "m", "liberalismen", "liberalism", false),
  N("individualisme", "m", "individualismen", "ændividyalism", false),
  N("déclin", "m", "forfallet / nedgangen", "deklæn", false),
  N("effondrement", "m", "sammenbruddet", "efåndrəmå"),
  N("civilisation", "f", "sivilisasjonen", "sivilisasjå"),
  N("modernité", "f", "moderniteten", "mådærnite", false),
  N("actualité", "f", "aktualiteten / nyhetene", "aktyalite"),
  N("avenir", "m", "fremtiden", "avnir"),
  N("classe moyenne", "f", "middelklassen", "klas mwajɛn", "classes moyennes"),
  N("banlieue", "f", "forstaden", "bålljø"),
  N("chômage", "m", "arbeidsledigheten", "sjomasj", false),
  N("laïcité", "f", "sekularismen (statens nøytralitet)", "lasite", false),
  // Tone and genre
  N("ironie", "f", "ironien", "ironi", false),
  N("cynisme", "m", "kynismen", "sinism", false),
  N("pessimisme", "m", "pessimismen", "pesimism", false),
  N("satire", "f", "satiren", "satir"),
  N("humour", "m", "humoren", "ymur", false),
  N("sarcasme", "m", "sarkasmen", "sarkasm"),
  N("provocation", "f", "provokasjonen", "pråvåkasjå"),
  N("polémique", "f", "polemikken / striden", "pålemik"),
  N("scandale", "m", "skandalen", "skådal"),
  N("dystopie", "f", "dystopien", "diståpi"),
  W("lucide", "klarsynt", "lysid"),
  W("désabusé", "desillusjonert", "desabyze"),
  W("cynique", "kynisk", "sinik"),
  W("ironique", "ironisk", "ironik"),
  W("pessimiste", "pessimistisk", "pesimist"),
  W("dépressif", "deprimert / depressiv", "deprɛsif"),
  W("solitaire", "ensom / som lever for seg selv", "sålitær"),
  W("contemporain", "samtids- / moderne", "kåtåmpåræn"),
  W("littéraire", "litterær", "literær"),
  // Linking phrases for answers
  W("autrement dit", "med andre ord", "otrəmå di"),
  W("d'ailleurs", "forresten", "dajør"),
  W("justement", "nettopp", "sjystəmå"),
];
