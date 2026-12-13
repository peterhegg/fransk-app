# Arbeidspakker Ordforråd B–D (venter på grunnmurs ramme og GO)

Grunnlag: `kartlegging-ordforrad.md`. Svarsjekk (F1, F2, F7, «nesten», −2) er **ikke** med: Peter avgjør.

## Felles krav (alle tre)
- Bruk rammen: topp, tynn linje (ingen prikker), oppgavetekst, svarfelt, rett/feil-boks med ✓/✗, Neste, resultat.
- Ingen hardkodede farger (`rgba(230,211,168…)`, `#00c896`, `#f08a75`, mørk gradient). Kun tokens.
- Språknavn fra `nameNo`. Ingen «Fransk»/«fransk» i skjermen.
- Trykk-for-lyd på alle fremmedord, også svaralternativer og sluttlister.
- Poeng, repetisjonsplan, ordutvalg og lagringsnøkler uendret.
- «Prøv igjen én gang» (vedtatt) kommer fra rammen. Hvordan det teller poeng avklares med hovedøkt før bygging.
- Delte skjermer: Grammatikk må oppføre seg likt. Avtal eierskap med hovedøkt før filen røres.
- `npm test`, lint, build grønne. Skjermbilder fr + de-CH, lys + mørk, 375×812.

## B. Gloser og nivåer
Filer: `QuizExerciseScreen.jsx` (delt), `App.jsx` (`nextGlose`, `startGloseTier`; delt).

Godkjent når:
1. Siste ord gir resultatskjerm (riktige, feil, ordene som var feil), ikke hopp til Hjem. Streak og øktlogg som før.
2. Feil-kortet er lesbart i lys modus (F3). «Mestret»-overlegget likeså (F9).
3. Oppgaveteksten er «Hva betyr det?» / «Skriv på {språk}».
4. Enter går til neste etter svar.
5. Nivå med ett ord har likevel fire alternativer (distraktorer fra hele banken) (F11). Ordutvalget er uendret.
6. Tester: resultatskjerm vises; alternativer ved ett-ords nivå.

Utenfor pakken: Øv-kortene for nivåene klippes (F10) → `grunnmur`/hovedøkt.

Modell: Sonnet medium.

## C. Flervalg
Fil: `MultipleChoiceOnlyScreen.jsx` (delt).

Godkjent når:
1. Alternativene blir stående etter svar: riktig grønn ✓, valgt feil rød ✗.
2. Lydknapper også ved feil svar.
3. Oppgavetekst i begge retninger; «Flervalg · …»-linja borte.
4. Felles resultatskjerm; knappen heter «Tilbake».
5. Kortteksten «Velg riktig svar, 0,25 pt/rett» → «Velg riktig ord» (`exercises.jsx`, delt: send MIDT).
6. Test: riktig og feil markering.

Ikke endret uten Peters ja: +0,25 / −2, køen (F12), distraktorvalg, bekreft-steget.

Modell: Sonnet medium.

## D. Dagens gloser
Fil: `DagensExerciseScreen.jsx` (delt).

**Vernet:** fase 0 (skrive av ordet og betydningen), antall runder, faserekkefølge, omgjentak av feil ord.

Godkjent når:
1. Kun utseende, tekst og tilbakemelding er endret. Flyttest: fase 0 → 1 → 2 → ferdig gir samme kort og samme poeng som før.
2. Fase 0: ✓/✗ på begge felt. Teksten over feltene sier hva som skal skrives og på hvilket språk.
3. «Del 1 — gjenkjenning (fr → no)» → korte standardtekster med språknavn.
4. F3 og F9 rettet.
5. Én teller: tynn linje + «Ord 2 av 5».
6. «Hopp over» har god kontrast og trykkflate.
7. Sluttlista har lyd på hvert ord.

Modell: Sonnet medium.

## Rekkefølge
C → B → D. C er minst og prøver rammen. D sist fordi flyten er vernet. Alle rører delte skjermer: én om gangen.
