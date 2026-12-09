// Repair phrases: what to say when you did not hear, did not understand, or need
// a moment. Used in the "Reparasjonsfraser" drill. French reviewed: false until signed off.
//
// `fr` is what the learner sees. `say` is the full sentence spoken to the
// pronunciation coach when `fr` has a gap ("…") that needs a sample word.
// `situation` is the Norwegian cue shown before the learner picks the phrase.

const P = (id, fr, no, phon, situation, extra = {}) => ({ id, fr, no, phon, situation, say: fr, reviewed: false, ...extra });

export const REPAIR_PHRASES = [
  P("rp-repeat", "Pourriez-vous répéter ?", "Kan du gjenta?", "purjæ vu repetæ",
    "Du hørte ikke hva som ble sagt. Be om å høre det en gang til."),
  P("rp-slower", "Plus lentement, s'il vous plaît.", "Saktere, takk.", "ply låntmån, sil vu plæ",
    "Det går for fort. Be om saktere tempo."),
  P("rp-louder", "Pouvez-vous parler plus fort, s'il vous plaît ?", "Kan du snakke høyere, takk?", "puvæ vu parlæ ply for, sil vu plæ",
    "Det er for lavt eller bråkete. Be om høyere stemme."),
  P("rp-not-understood", "Pardon, je n'ai pas compris.", "Unnskyld, jeg forstod ikke.", "pardå, sjø næ pa kåpri",
    "Du forsto ikke. Si det høflig."),
  P("rp-not-sure", "Je ne suis pas sûr de comprendre.", "Jeg er ikke sikker på at jeg forstår.", "sjø nø swi pa syr dø kåpråndr",
    "Du er usikker på om du har forstått."),
  P("rp-what-mean", "Que voulez-vous dire par… ?", "Hva mener du med …?", "kø vulæ vu dir par",
    "Et ord ble brukt som du ikke er sikker på. Spør hva det betyr her.",
    { say: "Que voulez-vous dire par solitude ?", phonSay: "kø vulæ vu dir par solityd" }),
  P("rp-word-not-understood", "Je n'ai pas compris le mot…", "Jeg forstod ikke ordet …", "sjø næ pa kåpri lø mo",
    "Ett ord stoppet deg. Si at du ikke forsto det ordet.",
    { say: "Je n'ai pas compris le mot solitude.", phonSay: "sjø næ pa kåpri lø mo solityd" }),
  P("rp-unknown-word", "Je ne connais pas ce mot.", "Jeg kjenner ikke dette ordet.", "sjø nø konæ pa sø mo",
    "Du har aldri hørt ordet. Si det."),
  P("rp-word-means", "Que veut dire ce mot ?", "Hva betyr dette ordet?", "kø vø dir sø mo",
    "Du vil vite hva ordet betyr."),
  P("rp-example", "Pouvez-vous donner un exemple ?", "Kan du gi et eksempel?", "puvæ vu donæ øn ægzåpl",
    "Svaret er abstrakt. Be om et eksempel."),
  P("rp-other-way", "Pouvez-vous dire cela autrement ?", "Kan du si det på en annen måte?", "puvæ vu dir sla otrømån",
    "Du forstår fortsatt ikke. Be om en annen formulering."),
  P("rp-last-sentence", "Pouvez-vous répéter la dernière phrase ?", "Kan du gjenta den siste setningen?", "puvæ vu repetæ la dærnjær fraz",
    "Du rakk ikke slutten. Be om å høre den siste setningen igjen."),
  P("rp-mean-that", "Vous voulez dire que… ?", "Mener du at …?", "vu vulæ dir kø",
    "Du tror du forsto. Sjekk det: «Mener du at …?»",
    { say: "Vous voulez dire que c'est triste ?", phonSay: "vu vulæ dir kø sæ trist" }),
  P("rp-if-understand", "Si je comprends bien, vous dites que…", "Hvis jeg forstår riktig, sier du at …", "si sjø kåprån bjæn, vu dit kø",
    "Gjenta kort med egne ord det du tror ble sagt.",
    { say: "Si je comprends bien, vous dites que c'est difficile.", phonSay: "si sjø kåprån bjæn, vu dit kø sæ difisil" }),
  P("rp-how-say", "Comment dit-on cela en français ?", "Hvordan sier man dette på fransk?", "komån di tå sla ån frånsæ",
    "Du mangler et ord. Spør hvordan man sier det på fransk."),
  P("rp-spell", "Comment ça s'écrit ?", "Hvordan staves det?", "komån sa sekri",
    "Du vil vite hvordan ordet staves."),
  P("rp-write", "Pouvez-vous écrire ce mot ?", "Kan du skrive dette ordet?", "puvæ vu ekrir sø mo",
    "Du vil se ordet skrevet."),
  P("rp-searching", "Excusez-moi, je cherche mes mots.", "Unnskyld, jeg leter etter ordene.", "ækskyzæ mwa, sjø særsj mæ mo",
    "Du leter etter ordene dine. Si det høflig."),
  P("rp-moment", "Un instant, s'il vous plaît.", "Et øyeblikk, takk.", "øn ænstån, sil vu plæ",
    "Du trenger litt tid før du svarer."),
  P("rp-think", "Laissez-moi réfléchir.", "La meg tenke.", "læsæ mwa reflesjir",
    "Spørsmålet er vanskelig. Si at du vil tenke deg om."),
  P("rp-got-it", "D'accord, merci. J'ai compris.", "Greit, takk. Jeg har forstått.", "dakor, mærsi. sjæ kåpri",
    "Nå forsto du. Si det og takk."),
];

export const PHRASE_BY_ID = Object.fromEntries(REPAIR_PHRASES.map(p => [p.id, p]));
