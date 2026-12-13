# Kartlegging: Grammatikk (fase 0)

Kun lesing. Ingen kode endret. Sett i nettleser (375×812) med falske data: fransk lys/mørk og de-CH lys. Falskt svar i stedet for AI-kall. Skjermbilder er ikke lagret i repoet. Kontrast er vurdert med øye, ikke målt. Ikke alle skjermer er sett i mørk modus.

**[sett]** = bekreftet i nettleser eller ved kjøring. **[kode]** = lest i koden. **LÆRINGSMÅTE** = krever Peters ja.

## 1. Alvorligste funn

1. **Bøyingstest sier ikke hvilken person du skal skrive** [sett, fr og de-CH]. Viser «PRÉSENT · comprendre · å forstå». Fasit kan være «je comprends», «nous comprenons» eller «ils comprennent». Dataene har norsk oversettelse per form («vi forstår»), men den kastes (`FormExerciseScreen.jsx:60-63`). Øvelsen blir gjetting.
2. **«il parle» blir «nesten riktig» når fasit er «je parle»**, og teller som riktig [sett]. Samme for «tu parle»/«tu parles», «du bist»/«du hast» (`utils.jsx`, terskel 2 tegn).
3. **«la chat» godtas som helt riktig** når fasit er «le chat» [sett]. `stripParticles` fjerner artikkelen (delt `utils.jsx`, rammer også ordforråd).
4. **Artikkeltest avslører svaret**: lydskriften «(la ry)» står over knappene [sett]. Gjelder ord med artikkel i lydskriften.
5. **Artikkeltest virker ikke på tysk**: kun le/la/les/l'. 0 av 304 tyske substantivformer treffer [sett: tom skjerm].
6. **l'-ord kommer aldri** i Artikkeltest: mønsteret krever mellomrom etter artikkelen (166 av 946 substantiv), så «l'»-knappen er alltid feil [sett i data].
7. **Grammatikkteori er fransk også for tysk** [sett]: 12 franske leksjoner, «Bonjour!», «fransktutor».
8. **Dagens rettelse: lyttknappen på oppgavekortet gjør ingenting** (feil props til `SpeakButton`, `DagensRettelseScreen.jsx:207`) [kode].

## 2. Per funksjon

### Grammatikkøvelse (`QuizExerciseScreen`, delt med Gloseøvelse)
- Bruk: enkel. Blander flervalg og skriving. Tom tilstand forklarer hva du må gjøre.
- Læring: repetisjon av grammatikkbanken, begge veier. God. Feil kort kommer **ikke** tilbake (ulikt de andre). LÆRINGSMÅTE.
- Rett/feil: farge + tekst, lærerfigur, huskeregel = hele temabeskrivelsen, AI på knapp. Ingen prøv igjen, lyd eller vibrasjon.
- Telling: prikker (maks 20) + linje. Poeng +1/−2 og neste repetisjon. «Nesten» = riktig. **Ingen resultatskjerm**, går rett til Hjem.
- Tekst: «Neste ord» også for setninger. «Repetisjon · niv. 1» sier lite.
- Språk: «Oversett til fransk» og AI-teksten «norsk → fransk» er hardkodet.
- Ordbank: kun grammatikkbanken.

### Artikkeltest (`FormExerciseScreen`)
- Bruk: svært enkel, ett trykk, store knapper.
- Læring: god idé, men se funn 4–6. Etter svar leses ordet **uten** artikkel. Bør lese «la maison».
- Rett/feil: farge + tekst, ikke hake/kryss. Fasit vises. Feil kommer tilbake til den sitter (ubegrenset).
- Telling: «1 / 6» blir «2 / 7» etter svar [sett]. Sluttsummen får én for mye [kode]. Teller **ikke** i dagens aktivitet, ingen poeng.
- Språk: franske artikler hardkodet, også i undertittelen i `exercises.jsx`. Tysk trenger der/die/das.
- Ordbank: ja (ordformer + temaene articles/partitifs).

### Bøyingstest (`FormExerciseScreen`)
- Bruk: forvirrende (funn 1).
- Læring: høy verdi når personen vises.
- Rett/feil: farge + tekst, AI på knapp. «Nesten» vises rødt, men teller riktig.
- Telling: samme tellerfeil. Poeng +1/−2 **per form** i ordbanken (ett verb har mange former, så poengene går fort opp og ned). Teller ikke i dagens aktivitet.
- Språk: tidsnavn fra språkfil ✓. «Skriv på fransk» hardkodet. Tyske temaer (sein/haben/praesens) mangler i `TOPIC_FORM_TYPE`, så grammatikkbanken brukes ikke på tysk.
- Ordbank: ja.

### Bøyningstabell (`BoyningsTabellScreen`)
- Bruk: ryddig. Kun ‹ › for å bla. Tar lang tid med mange ord. Ingen søk.
- Læring: «Lær» med trykk-for-lyd er god. I «Test» **vises formen når du trykker på feltet**, så du skriver av [sett]. Kan være ønsket. Se spørsmål 1.
- Rett/feil: ✓/✗ + farge, fasit og lyd. Ingen «nesten».
- Telling: tynn linje + «0/9» ✓. Kun riktige loggføres. Ingen poeng, framgang huskes ikke.
- Skjulte felt «· · ·» sier ikke hvilken person.
- Språk: etiketter fra språkfil ✓. Aksenter/umlaut ignoreres («o» = «ö»).
- Ordbank: ja. Grammatikkbanken har ingen former og bidrar ikke.

### Grammatikkflervalg (`MultipleChoiceOnlyScreen`, delt med Flervalg)
- Bruk: enkel. Velg + «Bekreft svar».
- Læring: gjenkjenning begge veier, ≤20 spørsmål.
- Rett/feil: ✓/✗, fasit, poeng. Rutene forsvinner, så riktig valg markeres ikke i rutenettet. Ingen prøv igjen.
- Telling: linje + prikker, resultatskjerm ✓. +0,25/−2. Teller som **ordforråd**, ikke grammatikk [kode].
- «Tilbake til hjem» ser deaktivert ut [kode].
- Språk: «Fransk → Norsk» hardkodet [sett på tysk].
- Ordbank: grammatikkbanken (også distraktorer).

### Generert flervalg (`GenerertFlervalgScreen`)
- Bruk: enkel. Venteskjerm og feilmeldinger finnes.
- Læring: høy, hele setninger med små forskjeller. Feil kommer ikke tilbake.
- Rett/feil: fargede ruter + fasit + huskeregel. Grønnfargen i lys modus er så mørk at den knapt ses [sett]. «Feil svar» uten ✗. Lydknappene er bare emoji.
- Telling: «1/2», linje, prikker. Ingen poeng.
- Språk: etiketter fra språkfil ✓. Nivåinstruksen til AI er fransk (passé composé, avoir/être, le/lui/y/en) også på tysk [kode].
- Ordbank: ja (begge banker, minst 6 ord).
- Robusthet: AI kan gi distraktor lik fasit, altså to like knapper.

### Grammatikkteori (`GrammatikkTeoriScreen`)
- Bruk: liste → leksjon → «Spør Henri». Enkel.
- Læring: godt forklart, mye tekst. Ingen kobling til øving, ingen lyd på eksemplene.
- Innholdsfeil: adjektiv-tipset «grand» (grå) vs. «grande» (grand) er meningsløst (ca. linje 437). Faguttrykk (partisipp, partitiv, refleksiv) bør forklares enklere. Innholdet bør språksjekkes.
- Temafargene (lys lilla, gul, lyseblå) virker svake i lys modus [sett]. Må måles.
- Språk: kun fransk (funn 7). Leksjonene bør ligge i språkfilen.
- Ordbank: nei.

### Grammatikkbanken
- Bruk: ok. Nivåfiltrene tar tre rader før innholdet. Temaer starter lukket.
- Mangler trykk-for-lyd på kortene.
- Tom-teksten peker feil: «Øv på Grammatikkøvelse». Riktig er Daglig grammatikk [kode].
- Tekst: «pts», «grammatikkord».
- Språk: temaer fra språkfil ✓. Eksempelet i importfeltet er fransk.

### Daglig grammatikk (vernet, `DagensExerciseScreen` + `App.jsx`)
- Flyt: tema → skriv begge veier → del 1 → del 2 → oppsummering. Tydelig. **Flyten bør ikke endres.**
- Rett/feil: som Grammatikkøvelse. Feil kommer tilbake ✓.
- Telling: linje + prikker. Ingen poeng før ordene er i banken. Avbryter du, mister du temaets framdrift.
- Tekst: «konjugere» bør være «bøye». «gjenkjenning (fr → no)».
- Språk: «Skriv på fransk», «Fransk», «fr → no» hardkodet. **22 franske temaer, 4 tyske** (tyske artikler 4 par, franske 15).
- Komponenten deles med Dagens gloser.

### Dagens rettelse (ikke i grammatikkraden; åpnes fra Hjem, alle ord)
- Bruk: enkel. Hvert ord begge veier.
- Læring: god, retter det du sliter med. Feil kommer tilbake uten grense.
- Rett/feil: farge + ord + ✓/✗, «Prøv igjen», AI.
- Feil [kode]: lyttknapp død (funn 8). Poengfeiring vises aldri (`pointsInfo` settes aldri). Grammatikkfeil oppdaterer ikke poeng (slår bare opp i ordbanken, valgt gruppe).
- Språk: «Skriv på fransk», «Norsk → Fransk», «franskkort» hardkodet.

## 3. Felles (bør løses én gang, grunnmur)

1. Språknavn fra språkfilen («fransk», «Fransk → Norsk», «fr → no») i skjermer og AI-tekster.
2. Ett rett/feil-felt med ✓/✗. I dag mange varianter med hardkodede rgba-farger. Grønn må være tydelig i lys modus.
3. Prøv igjen én gang, så fasit. Finnes ikke slik noe sted.
4. Tynn linje i stedet for prikker.
5. Felles kø-hook: teller, retur av feil kort, sluttsum. Tellerfeilen (`queue.length` + besvarte) går igjen i flere skjermer.
6. Felles resultatskjerm (Grammatikkøvelse har ingen).
7. Svarsjekk for grammatikk: streng på artikkel og person, som valg i `checkQuizAnswer` (delt). LÆRINGSMÅTE.
8. Felles regel for telling: poeng, dagens aktivitet, grammatikk vs. ordforråd.
9. Trykk-for-lyd på alle fremmedord.
10. Artikkelsett og bøyingstemaer som språkdata, dekket av språktesten.
11. Topplinje og knapper er kopiert per skjerm. Deaktivert stil brukes på aktive knapper.

`QuizExerciseScreen` og `MultipleChoiceOnlyScreen` deles med Ordforråd, `DagensExerciseScreen` med Dagens gloser. Endringer avtales med `ordforrad`.

## 4. Arbeidspakker (fase 1)

| # | Pakke | Innhold | Modell |
|---|---|---|---|
| G1 | Bøyingstest | Vis person, teller, «nesten», tyske temaer, felles ramme | Opus medium |
| G2 | Artikkeltest | Skjul artikkel i lydskrift, l'-ord, der/die/das, les med artikkel, teller | Sonnet medium |
| G3 | Bøyningstabell | Person på skjulte felt, ordvelger, ramme | Sonnet medium |
| G4 | Grammatikkflervalg + Generert flervalg | Tydelig grønn, tekst, språk, telling som grammatikk, AI-nivå per språk | Sonnet medium |
| G5 | Daglig grammatikk + Grammatikkøvelse | Kun ramme, tekst, språk. Flyt uendret. Med `ordforrad` | Sonnet medium |
| G6 | Grammatikkteori | Leksjoner til språkdata, tyske leksjoner, rette feil, enklere tekst, lyd | Opus medium (innhold), Sonnet (flytting) |
| G7 | Tyske temaer | Flere temaer i `de-ch.js` (delt fil, via hovedøkt) | Opus medium |
| G8 | Banken + Rettelse | Lyd, tom-tekst, død knapp, språk | Sonnet lav |

Rekkefølge: G1, G2, G4, G5, G3, G8, G6 + G7.

## 5. Nye øvelser (kun forslag)

- **Sorter kjønn**: legg ord i le/la (der/die/das).
- **Velg personen**: hør «nous parlons», trykk «vi».
- **Bygg verbet**: sett sammen stamme + ending.
- **Finn feilen**: trykk ordet som er feil i en setning.
- **Tre spørsmål etter teori**: kort quiz nederst i hver leksjon.

## 6. Spørsmål til Peter (alle LÆRINGSMÅTE unntatt 5)

1. Bøyningstabell «Test»: formen vises når du trykker feltet. Skal du skrive av, eller huske selv?
2. Skal grammatikk kreve riktig artikkel og person? I dag går «la chat» og «il parle» (for «je parle») gjennom.
3. Bøyingstest: vise personen på norsk («vi ___»)? Anbefaler ja.
4. Skal feil kort komme tilbake i Grammatikkøvelse og flervalg?
5. Skal tysk få like mange grammatikktemaer og teorileksjoner som fransk nå?
