# Arbeidspakker: Grammatikk

Bakgrunn og funn: `kartlegging-grammatikk.md`. Regler: `REGLER.md`. Hver pakke kan startes uten ny kartlegging.

## Gjelder alle pakker
- Kutt fra `gjennomgang`. `npm ci`. Merge opp til `grammatikk`, ikke videre.
- Rør ikke delte filer (REGLER §4), `QuizExerciseScreen`, `MultipleChoiceOnlyScreen` eller `DagensExerciseScreen` (eies av `grunnmur`). Trenger du det: MIDT til `grammatikk`.
- Ferdig = `npm test`, `npm run lint`, `npm run build` grønne; testet i fr og de-CH, lys og mørk, 375×812; ingen mikrofon; falske data; ingen AI-kall.
- Ingen endring av lagringsnøkler uten migrering + test.
- **LÆRINGSMÅTE** = bygges bare etter Peters ja. Uten ja: bygg resten av pakken.

## Status
| Pakke | Modell | Venter på |
|---|---|---|
| G1 Bøyingstest | Opus medium | Peter (person, svarsjekk) |
| G2 Artikkeltest | Sonnet medium | GO; punkt merket LÆRINGSMÅTE venter på Peter |
| G3 Bøyningstabell | Sonnet medium | grunnmur |
| G4 Flervalg (to) | Sonnet medium | grunnmur |
| G5 Daglig grammatikk + Grammatikkøvelse | gjøres i hovedsak av grunnmur | grunnmur |
| G6 Grammatikkteori | Opus medium / Sonnet | Peter (omfang tysk) |
| G7 Tyske temaer | Opus medium | Peter (omfang tysk) |
| G8 Banken + Rettelse | Sonnet lav | grunnmur (lyttknapp ferdig) |

## G1 Bøyingstest (`screens/FormExerciseScreen.jsx`, `ConjugationExerciseScreen`)
Akseptkriterier:
- **LÆRINGSMÅTE:** oppgaven viser personen på norsk (tredje ledd i `forms`, f.eks. «vi forstår»). Ingen fransk/tysk fasit synlig før svar.
- **LÆRINGSMÅTE:** feil person eller artikkel gir aldri «riktig»/«nesten» (følger Peters svar om svarsjekk; delt `utils.jsx` via hovedøkt).
- «Nesten» vises og telles likt.
- Teller: 15 kort viser «1 / 15» til «15 / 15» uten å hoppe; sluttsum stemmer, også etter feil kort i retur. Test dekker dette.
- Svar loggføres i dagens aktivitet.
- Tyske temaer `sein`, `haben`, `praesens` gir bøyingskort fra grammatikkbanken.
- «Skriv på fransk» og tidsnavn kommer fra språkfilen.
- Felles ramme når den finnes.

## G2 Artikkeltest (`ArticleExerciseScreen`)
Akseptkriterier:
- Lydskrift viser ikke artikkelen før svar (test med «la ry» → «ry», og tysk «das …»). **LÆRINGSMÅTE** (retter lekket fasit).
- «l'école», «l'argent» gir kort med fasit «l'». Test dekker det.
- Tysk: knappene er der/die/das, og tyske substantiv gir kort. Artikkelsettet er språkdata (ønske til grunnmur/hovedøkt), ingen `if fr` i skjermen.
- **LÆRINGSMÅTE:** etter svar leses artikkel + ord («la maison»).
- Riktig/feil vises med ✓/✗ (felles felt når det finnes).
- Teller og sluttsum riktige (som G1). Svar loggføres i dagens aktivitet.
- Undertittelen i `exercises.jsx` (le/la/les/l') rettes av hovedøkt.

## G3 Bøyningstabell (`BoyningsTabellScreen.jsx`)
Akseptkriterier:
- Skjulte felt viser hvem formen gjelder (norsk, fra `forms`).
- Kan velge ord direkte (liste eller søk), ikke bare ‹ ›.
- Umlaut teller på tysk (ö ≠ o). Fransk som før.
- Felles ramme, rett/feil-felt og tynn linje.
- **LÆRINGSMÅTE:** om formen skal skjules når feltet trykkes i «Test». Uendret uten ja.

## G4 Grammatikkflervalg + Generert flervalg (begge vernet: ingen fjerning eller sammenslåing)
`GenerertFlervalgScreen.jsx` er egen. Grammatikkflervalg bruker delt `MultipleChoiceOnlyScreen`: punktene for den sendes til `grunnmur`.
Akseptkriterier:
- Riktig rute er tydelig grønn med ✓ i lys og mørk (kontrast målt); feil har ✗.
- Lydknapper har norsk tekst.
- Ingen «fransk»/«Fransk → Norsk» hardkodet; nivåinstruksen til AI er riktig for tysk. Test av prompten for begge språk.
- AI-svar med distraktor lik fasit eller like distraktorer filtreres. Test.
- Grammatikkflervalg teller som grammatikk, ikke ordforråd.
- Tynn linje, felles resultatskjerm; «Tilbake til hjem» ser ikke deaktivert ut.
- **LÆRINGSMÅTE:** feil kort i retur / prøv igjen.

## G5 Daglig grammatikk (vernet) + Grammatikkøvelse
Delte skjermer: `grunnmur` gjør ramme. Krav vi stiller:
- Flyten i Daglig grammatikk er uendret.
- Ingen «fransk», «fr → no» hardkodet. «konjugere» → «bøye».
- Grammatikkøvelse får resultatskjerm; «Neste ord» → «Neste».
- **LÆRINGSMÅTE:** feil kort i retur i Grammatikkøvelse; strengere svarsjekk.

## G6 Grammatikkteori (`GrammatikkTeoriScreen.jsx`)
Akseptkriterier:
- Leksjonene ligger som data per språk; skjermen har ingen franske tekster.
- Tysk viser tyske leksjoner (eller en tydelig tom tilstand til de finnes), aldri fransk.
- «grand (grå)»-tipset rettet; faguttrykk forklart enkelt.
- Trykk-for-lyd på eksemplene. Temafarger måler OK kontrast i lys og mørk.
- «Spør»-prompten bruker språknavn fra språkfilen.

## G7 Tyske grammatikktemaer (`languages/de-ch.js`, delt fil, via hovedøkt)
Akseptkriterier:
- Samme oppbygning som fransk (`id`, `title`, `subtitle`, `description`, `pairs` med `fr`, `no`, `phonetic`).
- Aldri «ß». Lydskrift på norsk.
- Eksisterende id-er (`sein`, `haben`, `artikel`, `praesens`) beholdes, så lagret framgang ikke mistes.
- Antall temaer etter Peters svar.

## G8 Banken + Dagens rettelse
Ferdig: lyttknappen på kortet i Dagens rettelse (med test).
Gjenstår:
- Trykk-for-lyd på kortene i Grammatikkbanken.
- Tom-teksten viser til Daglig grammatikk.
- «pts» → «poeng». Importeksempel fra språkfilen.
- Rettelse: ingen «fransk»/«franskkort» hardkodet. Grammatikkord får poeng (krever endring i `App.jsx`: via hovedøkt). Død poengfeiring enten virker eller fjernes.

## G9 Innhold: gale norske oversettelser i bøyingsformer (ikke rettet)
Filer: `src/static_vocab.js`, `src/de_static_vocab.js` (tredje felt i `forms`).
Årsak: oversettelsene er satt sammen av infinitiven uten bøying.
Synlighet: feltet vises ikke for Peter i dag (bare første ord brukes til å finne personen). Haster derfor ikke.

| Type | Galt | Skal være | Fransk (antall / totalt) | Tysk (antall / totalt) |
|---|---|---|---|---|
| pc | «jeg har forstå» | «jeg har forstått» | 184 / 236 | 75 / 113 |
| imp | «jeg forstå (fortid)» | «jeg forsto» | 98 / 233 | 49 / 111 |
| pp | «forstå (partisipp)» | «forstått» | 95 / 227 | 47 / 111 |
| impv | «tenke! (imperativ)» | «tenk!» | 84 / 225 | 42 / 112 |
| pr | «jeg spørrer», «jeg måtter» | «jeg spør», «jeg må» | 3 / 714 | 6 / 339 |

Antallene er funnet med mønstersøk og er minstetall (185 franske og 74 tyske verb berørt). `f` og `c` ser riktige ut.
Akseptkriterier: alle verbformer har bøyd norsk; første ord (personen) uendret, siden `personLabel` bruker det; test som avviser «har <infinitiv>» og «<infinitiv> (fortid)».

## Brukervennlighet i mobilvisning (375×812, fransk, mørkt tema)
Rettet:
- Bøyningstabellen: «Lær»/«Test» var 35 px høye, «Avbryt» 16 px. Nå 44 px.
- Bøyingstest: Enter gikk ikke videre etter svar. «Neste» får nå fokus.

Funn som gjenstår:
- Bøyningstabellen: fasiten vises i feltet man tester (uavklart, venter på Peter).
- Ingen sveipebevegelser i mine skjermer.

Målt uten funn (ingen knapper under 44 px): Artikkeltest, Bøyingstest (før svar), Grammatikkteori, Banken (forsiden).
Ikke målt: Dagens rettelse (krever feilhistorikk), åpnet grammatikkbank, tysk, lyst tema.

## Flyttet til felles ramme (G1, G2, G3, G8)
Artikkeltest, Bøyingstest, Bøyningstabell, Dagens rettelse og Grammatikkbanken.
- «Tilbake» midt i en økt spør nå «Vil du avslutte øvelsen?».
- Ett nytt forsøk på skrevne svar (Bøyingstest, Bøyningstabell, Dagens rettelse). Forsøk 2 teller som svar; fremdrift, telling og kø følger forsøk 1. Ikke i Artikkeltest (valg).
- Bøyningstabell: samme svarregler som øvrig grammatikk (tysk: umlaut teller; fransk: aksenter kun med «streng aksentsjekk»).
- Tallteller («1 / 15») er byttet med tynn fremdriftslinje.

Sett i nettleser (375×812): fransk mørkt og lyst (Bøyingstest, Rettelse, Tabell), tysk mørkt (Artikkeltest, Banken). Ikke sett: tysk lyst, resultatskjermene, ekte mobiltastatur.

## Runde 2 (tysk i nettleser)
- Sett i tysk lyst tema: Bøyingstest, Artikkeltest med resultatskjerm, Bøyningstabell, Dagens rettelse, Grammatikkbanken, Generert flervalg.
- Generert flervalg: feil spørsmål kommer tilbake på slutten (lagt inn av grunnmur, nå med egen test).
- Generert flervalg bruker nå felles ramme (kun utseende; «Bekreft svar» → «Sjekk svar»).

## Runde 3 (fast knapp nederst)
- Alle mine øvelser har «Sjekk svar»/«Neste» fast nederst. Bunnmenyen er skjult i Artikkeltest, Bøyingstest og Dagens rettelse, som i de andre øvelsene.
- Til grunnmur: den faste knapperaden havner bak `BottomNav` på skjermer som ikke står i `EXERCISE_SCREENS` i `BottomNav.jsx`.
- Gjenstår (G4): nivåinstruksen til AI i Generert flervalg er fransk også for tysk; like svaralternativer filtreres ikke.

## Sluttkontroll (runde 4)
G4 ferdig: AI-instruksen i Generert flervalg henter grammatikkord fra språkfilen (`quizPrompt`), like svaralternativer filtreres bort. Skjermbilder: `skjermbilder/grammatikk-*.jpg`.

Funn som gjenstår:
- `src/exercises.jsx`: undertittelen til Artikkeltest viser «le / la / les / l'» også på tysk (delt fil).
- `src/components/AiFeedback.jsx`: «Få tilbakemelding» er 32 px høy (delt fil).
- Grammatikkflervalg med 2 grammatikkord gir bare 2 valg (delt `MultipleChoiceOnlyScreen`).
- Grammatikkbanken: åpent importpanel gir svært lav ordliste.
- Dagens rettelse: AI-instruksen sier alltid «A1/A2», uansett nivå i profilen.
