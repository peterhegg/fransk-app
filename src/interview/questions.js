// Interview question bank (French, for an interview with an author).
//
// `reviewed: true` = French, gloss and phonetics checked (see
// docs/fransk-gjennomgang.md); items still open for the learner pass
// `{ reviewed: false }`. The French is deliberately plain (A2–B1, "vous" form).
// Norwegian gloss uses "du" for readability.
// `phon` is a Norwegian-style pronunciation hint following docs/fonetikk-stil.md.
//
// Facts about real works or people appear ONLY where publicly well known and
// are flagged with `factCheck` so they show up in docs/intervju-sporsmal.md.

export const QUESTION_GROUPS = [
  { id: "opening",  label: "Åpning og takk",            sub: "Hils, takk og be om å stille spørsmål" },
  { id: "writing",  label: "Skriveprosessen",           sub: "Hvordan og når forfatteren skriver" },
  { id: "books",    label: "Bøker og temaer",           sub: "Bøkene og det de handler om" },
  { id: "society",  label: "Samfunn og meninger",       sub: "Hva forfatteren mener om samtiden" },
  { id: "personal", label: "Personlig",                 sub: "Barndom, lesing og livet utenom skrivingen" },
  { id: "followup", label: "Oppfølging og presisering", sub: "Be om mer, et eksempel eller en forklaring" },
  { id: "closing",  label: "Avslutning",                sub: "Siste spørsmål og avskjed" },
];

// difficulty: 1 easiest … 3 hardest (ordered ascending inside each group).
// kind: "question" | "statement" (a polite line that is not a question).
const Q = (id, group, difficulty, level, fr, no, phon, extra = {}) => ({
  id, group, difficulty, level, kind: fr.trim().endsWith("?") ? "question" : "statement",
  fr, no, phon, reviewed: true, ...extra,
});

export const QUESTIONS = [
  // ── Åpning og takk ────────────────────────────────────────────────────────
  Q("opening-1", "opening", 1, "A2", "Bonjour ! Merci d'avoir accepté cet entretien.",
    "God dag! Takk for at du sa ja til dette intervjuet.", "båsjur. mærsi davwar aksæptæ sæt åtrətjæ"),
  Q("opening-2", "opening", 1, "A2", "Je suis très heureux de vous rencontrer.",
    "Jeg er veldig glad for å møte deg.", "sjə swi træ zørø də vu råkåtræ"),
  Q("opening-3", "opening", 1, "A2", "Comment allez-vous aujourd'hui ?",
    "Hvordan har du det i dag?", "komå talæ vu osjurdwi"),
  Q("opening-4", "opening", 1, "A2", "Est-ce que je peux vous poser quelques questions ?",
    "Kan jeg stille deg noen spørsmål?", "æs kə sjə pø vu pozæ kælk kæstjå"),
  Q("opening-5", "opening", 2, "A2", "Pouvez-vous vous présenter en quelques mots ?",
    "Kan du presentere deg selv med noen få ord?", "puvæ vu vu prezåtæ å kælk mo", { reviewed: false }),

  // ── Skriveprosessen ───────────────────────────────────────────────────────
  Q("writing-1", "writing", 1, "A2", "Quand écrivez-vous : le matin ou le soir ?",
    "Når skriver du: om morgenen eller om kvelden?", "kå tekrivæ vu, lə matæ u lə swar"),
  Q("writing-2", "writing", 1, "A2", "Combien d'heures écrivez-vous par jour ?",
    "Hvor mange timer skriver du per dag?", "kåbjæ dør ekrivæ vu par sjur"),
  Q("writing-3", "writing", 2, "A2", "Pourquoi écrivez-vous ?",
    "Hvorfor skriver du?", "purkwa ekrivæ vu"),
  Q("writing-4", "writing", 2, "A2", "Est-ce que vous corrigez beaucoup votre texte ?",
    "Retter du mye på teksten din?", "æs kə vu korisjæ boku votr tækst", { reviewed: false }),
  Q("writing-5", "writing", 2, "B1", "Comment commence un livre pour vous ? Avec une idée ou avec un personnage ?",
    "Hvordan begynner en bok for deg? Med en idé eller med en person?", "komå komås æ livr pur vu. avæk yn idæ u avæk æ pærsonasj"),
  Q("writing-6", "writing", 3, "B1", "Quelle est la partie la plus difficile quand on écrit ?",
    "Hva er den vanskeligste delen når man skriver?", "kæl æ la parti la ply difisil kå tå nekri"),

  // ── Bøker og temaer ───────────────────────────────────────────────────────
  Q("books-1", "books", 2, "A2", "De quoi parle votre dernier roman ?",
    "Hva handler den siste romanen din om?", "də kwa parl votr dærnjæ romå"),
  Q("books-2", "books", 2, "B1", "Y a-t-il un thème qui revient souvent dans vos livres ?",
    "Er det et tema som ofte kommer tilbake i bøkene dine?", "i a til æ tæm ki rəvjæ suvå då vo livr"),
  Q("books-3", "books", 3, "B1", "Quel personnage de vos romans vous ressemble le plus ?",
    "Hvilken person i romanene dine ligner mest på deg?", "kæl pærsonasj də vo romå vu rəsåbl lə ply"),
  Q("books-4", "books", 3, "B1", "Quel est le livre dont vous êtes le plus fier ?",
    "Hvilken bok er du mest stolt av?", "kæl æ lə livr då vu zæt lə ply fjær"),
  Q("books-5", "books", 3, "B1", "Certains lecteurs aiment vos livres, d'autres non. Que pensez-vous de cela ?",
    "Noen lesere liker bøkene dine, andre ikke. Hva synes du om det?", "særtæ læktør æm vo livr, dotr nå. kə påsæ vu də sla"),
  Q("books-6", "books", 3, "B1", "Dans « Sérotonine », le narrateur est déprimé. Pourquoi avez-vous choisi ce personnage ?",
    "I «Sérotonine» er fortelleren deprimert. Hvorfor valgte du denne personen?", "då serotonin, lə naratør æ deprimæ. purkwa avæ vu sjwazi sə pærsonasj",
    { factCheck: "«Sérotonine» (2019): fortelleren Florent-Claude Labrouste er deprimert. Kontrollert." }),
  Q("books-7", "books", 3, "B1", "« La Carte et le Territoire » a reçu le prix Goncourt en 2010. Qu'est-ce que ce prix a changé pour vous ?",
    "«La Carte et le Territoire» fikk Goncourt-prisen i 2010. Hva har prisen endret for deg?", "la kart æ lə tæritwar a rəsy lə pri gåkur å dø mil dis. kæs kə sə pri a sjåsjæ pur vu",
    { factCheck: "Prix Goncourt 2010 for «La Carte et le Territoire». Kontrollert." }),

  // ── Samfunn og meninger ───────────────────────────────────────────────────
  Q("society-1", "society", 2, "A2", "Que pensez-vous des réseaux sociaux ?",
    "Hva synes du om sosiale medier?", "kə påsæ vu dæ rezo sosjo"),
  Q("society-2", "society", 2, "A2", "Pensez-vous que les gens sont plus seuls qu'avant ?",
    "Tror du folk er mer ensomme enn før?", "påsæ vu kə læ sjå så ply søl kavå"),
  Q("society-3", "society", 2, "B1", "Comment voyez-vous la société française aujourd'hui ?",
    "Hvordan ser du på det franske samfunnet i dag?", "komå vwajæ vu la sosjetæ fråsæz osjurdwi"),
  Q("society-4", "society", 2, "B1", "Êtes-vous optimiste ou pessimiste pour l'avenir ?",
    "Er du optimist eller pessimist med tanke på fremtiden?", "æt vu optimist u pesimist pur lavnir"),
  Q("society-5", "society", 3, "B1", "Est-ce que la littérature peut changer la société ?",
    "Kan litteratur forandre samfunnet?", "æs kə la literatyr pø sjåsjæ la sosjetæ"),
  Q("society-6", "society", 3, "B1", "Quel est, selon vous, le plus grand problème de notre époque ?",
    "Hva er, etter din mening, det største problemet i vår tid?", "kæl æ, səlå vu, lə ply grå problæm də notr epok"),

  // ── Personlig ─────────────────────────────────────────────────────────────
  Q("personal-1", "personal", 1, "A2", "Où avez-vous grandi ?",
    "Hvor vokste du opp?", "u avæ vu grådi"),
  Q("personal-2", "personal", 1, "A2", "Quels livres lisez-vous en ce moment ?",
    "Hvilke bøker leser du akkurat nå?", "kæl livr lizæ vu å sə momå"),
  Q("personal-3", "personal", 2, "A2", "Quel livre a changé votre vie ?",
    "Hvilken bok har forandret livet ditt?", "kæl livr a sjåsjæ votr vi"),
  Q("personal-4", "personal", 3, "B1", "Quand avez-vous su que vous vouliez écrire ?",
    "Når visste du at du ville skrive?", "kå tavæ vu sy kə vu vuljæ ekrir"),

  // ── Oppfølging og presisering ─────────────────────────────────────────────
  Q("followup-1", "followup", 1, "A2", "Pourquoi dites-vous cela ?",
    "Hvorfor sier du det?", "purkwa dit vu sla"),
  Q("followup-2", "followup", 2, "A2", "Pouvez-vous m'en dire plus ?",
    "Kan du fortelle meg mer om det?", "puvæ vu må dir plys"),
  Q("followup-3", "followup", 2, "A2", "Et comment avez-vous réagi ?",
    "Og hvordan reagerte du?", "æ komå tavæ vu reasji"),
  Q("followup-4", "followup", 2, "B1", "Est-ce toujours vrai aujourd'hui ?",
    "Er det fortsatt sant i dag?", "æs tusjur vræ osjurdwi"),
  Q("followup-5", "followup", 2, "B1", "Qu'est-ce que cela signifie pour vous ?",
    "Hva betyr det for deg?", "kæs kə sla sinjifi pur vu"),
  Q("followup-6", "followup", 3, "B1", "Que répondez-vous à ceux qui ne sont pas d'accord ?",
    "Hva svarer du til dem som er uenige?", "kə repådæ vu a sø ki nə så pa dakor"),

  // ── Avslutning ────────────────────────────────────────────────────────────
  Q("closing-1", "closing", 1, "A2", "Merci beaucoup pour cet entretien. C'était un plaisir.",
    "Tusen takk for dette intervjuet. Det var en fornøyelse.", "mærsi boku pur sæt åtrətjæ. setæ æ plæzir"),
  Q("closing-2", "closing", 2, "A2", "Sur quoi travaillez-vous en ce moment ?",
    "Hva jobber du med akkurat nå?", "syr kwa travajæ vu å sə momå"),
  Q("closing-3", "closing", 2, "A2", "Avez-vous un dernier mot pour vos lecteurs ?",
    "Har du et siste ord til leserne dine?", "avæ vu zæ dærnjæ mo pur vo læktør"),
  Q("closing-4", "closing", 3, "B1", "Y a-t-il une question que je n'ai pas posée ?",
    "Er det et spørsmål jeg ikke har stilt?", "i a til yn kæstjå kə sjə næ pa pozæ"),
];

export const QUESTION_BY_ID = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));

export function questionsByGroup(groupId) {
  return QUESTIONS.filter(q => q.group === groupId);
}
