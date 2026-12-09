// Interview question bank (French, for an interview with an author).
//
// Every item is `reviewed: false` until the learner (or a French speaker) signs
// it off — flip the flag here after review. The French is deliberately plain
// (A2–B1, "vous" form). Norwegian gloss uses "du" for readability.
// `phon` is a Norwegian-style pronunciation hint, same convention as the
// word bank: é/er → æ, on/an → å/ån, in → æn, ch/j → sj, eu → ø, ou → u, u → y.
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
  fr, no, phon, reviewed: false, ...extra,
});

export const QUESTIONS = [
  // ── Åpning og takk ────────────────────────────────────────────────────────
  Q("opening-1", "opening", 1, "A2", "Bonjour ! Merci d'avoir accepté cet entretien.",
    "God dag! Takk for at du sa ja til dette intervjuet.", "båsjur. mærsi davwar aksæptæ sæt åntrətjæn"),
  Q("opening-2", "opening", 1, "A2", "Je suis très heureux de vous rencontrer.",
    "Jeg er veldig glad for å møte deg.", "sjø swi træ zørø dø vu rånkåntræ"),
  Q("opening-3", "opening", 1, "A2", "Comment allez-vous aujourd'hui ?",
    "Hvordan har du det i dag?", "komån talæ vu osjurdwi"),
  Q("opening-4", "opening", 1, "A2", "Est-ce que je peux vous poser quelques questions ?",
    "Kan jeg stille deg noen spørsmål?", "æs kø sjø pø vu pozæ kælk kæstjå"),
  Q("opening-5", "opening", 2, "A2", "Pouvez-vous vous présenter en quelques mots ?",
    "Kan du presentere deg selv med noen få ord?", "puvæ vu vu præzåntæ ån kælk mo"),

  // ── Skriveprosessen ───────────────────────────────────────────────────────
  Q("writing-1", "writing", 1, "A2", "Quand écrivez-vous : le matin ou le soir ?",
    "Når skriver du: om morgenen eller om kvelden?", "kån ekrivæ vu, lø matæn u lø swar"),
  Q("writing-2", "writing", 1, "A2", "Combien d'heures écrivez-vous par jour ?",
    "Hvor mange timer skriver du per dag?", "kåmbjæn dør ekrivæ vu par sjur"),
  Q("writing-3", "writing", 2, "A2", "Pourquoi écrivez-vous ?",
    "Hvorfor skriver du?", "purkwa ekrivæ vu"),
  Q("writing-4", "writing", 2, "A2", "Est-ce que vous corrigez beaucoup votre texte ?",
    "Retter du mye på teksten din?", "æs kø vu korisjæ boku votr tækst"),
  Q("writing-5", "writing", 2, "B1", "Comment commence un livre pour vous ? Avec une idée ou avec un personnage ?",
    "Hvordan begynner en bok for deg? Med en idé eller med en person?", "komån komåns øn livr pur vu. avæk yn idæ u avæk øn pærsonasj"),
  Q("writing-6", "writing", 3, "B1", "Quelle est la partie la plus difficile quand on écrit ?",
    "Hva er den vanskeligste delen når man skriver?", "kæl æ la parti la ply difisil kån å nekri"),

  // ── Bøker og temaer ───────────────────────────────────────────────────────
  Q("books-1", "books", 2, "A2", "De quoi parle votre dernier roman ?",
    "Hva handler den siste romanen din om?", "dø kwa parl votr dærnje romån"),
  Q("books-2", "books", 2, "B1", "Y a-t-il un thème qui revient souvent dans vos livres ?",
    "Er det et tema som ofte kommer tilbake i bøkene dine?", "i a til øn tæm ki røvjæn suvån dån vo livr"),
  Q("books-3", "books", 3, "B1", "Quel personnage de vos romans vous ressemble le plus ?",
    "Hvilken person i romanene dine ligner mest på deg?", "kæl pærsonasj dø vo romån vu røsåbl lø ply"),
  Q("books-4", "books", 3, "B1", "Quel est le livre dont vous êtes le plus fier ?",
    "Hvilken bok er du mest stolt av?", "kæl æ lø livr dån vu zæt lø ply fjær"),
  Q("books-5", "books", 3, "B1", "Certains lecteurs aiment vos livres, d'autres non. Que pensez-vous de cela ?",
    "Noen lesere liker bøkene dine, andre ikke. Hva synes du om det?", "særtæn læktør æm vo livr, dotr nån. kø pånsæ vu dø sla"),
  Q("books-6", "books", 3, "B1", "Dans « Sérotonine », le narrateur est déprimé. Pourquoi avez-vous choisi ce personnage ?",
    "I «Sérotonine» er fortelleren deprimert. Hvorfor valgte du denne personen?", "dån særotonin, lø naratør æ deprimæ. purkwa avæ vu sjwazi sø pærsonasj",
    { factCheck: "«Sérotonine» (2019) har en deprimert forteller. Allment kjent, men sjekk at spørsmålet passer det du har lest." }),
  Q("books-7", "books", 3, "B1", "« La Carte et le Territoire » a reçu le prix Goncourt en 2010. Qu'est-ce que ce prix a changé pour vous ?",
    "«La Carte et le Territoire» fikk Goncourt-prisen i 2010. Hva har prisen endret for deg?", "la kart æ lø tæritwar a røsy lø pri gånkur ån dø mil dis. kæs kø sø pri a sjånsjæ pur vu",
    { factCheck: "Goncourt 2010 for «La Carte et le Territoire»: offentlig kjent. Bekreft år og tittel mot en pålitelig kilde før bruk." }),

  // ── Samfunn og meninger ───────────────────────────────────────────────────
  Q("society-1", "society", 2, "A2", "Que pensez-vous des réseaux sociaux ?",
    "Hva synes du om sosiale medier?", "kø pånsæ vu dæ resø sosjo"),
  Q("society-2", "society", 2, "A2", "Pensez-vous que les gens sont plus seuls qu'avant ?",
    "Tror du folk er mer ensomme enn før?", "pånsæ vu kø læ sjån så ply søl kavån"),
  Q("society-3", "society", 2, "B1", "Comment voyez-vous la société française aujourd'hui ?",
    "Hvordan ser du på det franske samfunnet i dag?", "komån vwajæ vu la sosjetæ frånsæz osjurdwi"),
  Q("society-4", "society", 2, "B1", "Êtes-vous optimiste ou pessimiste pour l'avenir ?",
    "Er du optimist eller pessimist med tanke på fremtiden?", "æt vu optimist u pesimist pur lavnir"),
  Q("society-5", "society", 3, "B1", "Est-ce que la littérature peut changer la société ?",
    "Kan litteratur forandre samfunnet?", "æs kø la literatyr pø sjånsjæ la sosjetæ"),
  Q("society-6", "society", 3, "B1", "Quel est, selon vous, le plus grand problème de notre époque ?",
    "Hva er, etter din mening, det største problemet i vår tid?", "kæl æ, sølå vu, lø ply grån problæm dø notr epok"),

  // ── Personlig ─────────────────────────────────────────────────────────────
  Q("personal-1", "personal", 1, "A2", "Où avez-vous grandi ?",
    "Hvor vokste du opp?", "u avæ vu gråndi"),
  Q("personal-2", "personal", 1, "A2", "Quels livres lisez-vous en ce moment ?",
    "Hvilke bøker leser du akkurat nå?", "kæl livr lizæ vu ån sø momån"),
  Q("personal-3", "personal", 2, "A2", "Quel livre a changé votre vie ?",
    "Hvilken bok har forandret livet ditt?", "kæl livr a sjånsjæ votr vi"),
  Q("personal-4", "personal", 3, "B1", "Quand avez-vous su que vous vouliez écrire ?",
    "Når visste du at du ville skrive?", "kån tavæ vu sy kø vu vuljæ ekrir"),

  // ── Oppfølging og presisering ─────────────────────────────────────────────
  Q("followup-1", "followup", 1, "A2", "Pourquoi dites-vous cela ?",
    "Hvorfor sier du det?", "purkwa dit vu sla"),
  Q("followup-2", "followup", 2, "A2", "Pouvez-vous m'en dire plus ?",
    "Kan du fortelle meg mer om det?", "puvæ vu mån dir ply"),
  Q("followup-3", "followup", 2, "A2", "Et comment avez-vous réagi ?",
    "Og hvordan reagerte du?", "æ komån tavæ vu reasji"),
  Q("followup-4", "followup", 2, "B1", "Est-ce toujours vrai aujourd'hui ?",
    "Er det fortsatt sant i dag?", "æs tusjur vræ osjurdwi"),
  Q("followup-5", "followup", 2, "B1", "Qu'est-ce que cela signifie pour vous ?",
    "Hva betyr det for deg?", "kæs kø sla sinifi pur vu"),
  Q("followup-6", "followup", 3, "B1", "Que répondez-vous à ceux qui ne sont pas d'accord ?",
    "Hva svarer du til dem som er uenige?", "kø repåndæ vu a sø ki nø så pa dakor"),

  // ── Avslutning ────────────────────────────────────────────────────────────
  Q("closing-1", "closing", 1, "A2", "Merci beaucoup pour cet entretien. C'était un plaisir.",
    "Tusen takk for dette intervjuet. Det var en fornøyelse.", "mærsi boku pur sæt åntrətjæn. sætæ øn plæzir"),
  Q("closing-2", "closing", 2, "A2", "Sur quoi travaillez-vous en ce moment ?",
    "Hva jobber du med akkurat nå?", "syr kwa travajæ vu ån sø momån"),
  Q("closing-3", "closing", 2, "A2", "Avez-vous un dernier mot pour vos lecteurs ?",
    "Har du et siste ord til leserne dine?", "avæ vu øn dærnje mo pur vo læktør"),
  Q("closing-4", "closing", 3, "B1", "Y a-t-il une question que je n'ai pas posée ?",
    "Er det et spørsmål jeg ikke har stilt?", "i a til yn kæstjå kø sjø næ pa pozæ"),
];

export const QUESTION_BY_ID = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));

export function questionsByGroup(groupId) {
  return QUESTIONS.filter(q => q.group === groupId);
}
