# Kartlegging: Skrive (fase 0)

Dato: 2026-12-13. Økt: `skrive`. Ingen kodeendringer.

Grunnlag: kodelesing + midlertidig test av `checkQuizAnswer` (slettet etterpå). Nettleser (375×812, falske ord, fransk): kun Ordoversettelse (feil svar, lys + mørk) og Ordstokken (lys). **Ikke sett i nettleser:** Oversett setningen, Bygg setningen, Oversett grammatikken, tysk. Ingen AI-kall.

## Skjermer

| Øvelse | Skjerm | Ramme i dag | Kilde til ord |
|---|---|---|---|
| Ordoversettelse | `components/TranslationExerciseScreen.jsx` | egen | ordbank (glose) |
| Oversett grammatikken (**vernet**) | samme fil | egen | grammatikkbank |
| Oversett setningen | `screens/SentenceTranslationScreen.jsx` | egen | begge banker → AI |
| Bygg setningen | `screens/ByggSetningenScreen.jsx` | `GameUI` | begge banker → AI |
| Ordstokken | `screens/OrdstokkenScreen.jsx` | egen | begge banker |

`TranslationExerciseScreen` brukes bare av Skrive. `checkQuizAnswer` og `GameUI` deles med andre områder.

## Viktigste funn (etter alvor)

### A. Feil vurdering av svar
1. **Feil ord gir «Nesten riktig» og teller som rett.** Terskel `max(2, len/4)` (`utils.jsx:97`). Testet: «qui» for «où», «vin» for «pain», «désert» for «dessert» = `close`. Deles med andre områder.
2. **`close` flytter ordet opp i repetisjonsplanen.** `TranslationExerciseScreen.jsx:78-81` kjører `scheduleNext(level, true)`. `applyAnswerToWord` gjør ikke det (`utils.jsx:473`). Kodelest, ikke testet.
3. **Oversett setningen godtar feil rekkefølge.** Alle ord til stede = `matchRatio` 1 = `close` = rett. Ekstra ord trekker heller ikke ned (`SentenceTranslationScreen.jsx:78-89`).
4. Samme sted: småfeil i ett ord gir meldingen «Feil rekkefølge på ordene».
5. Oversett setningen fjerner bare rette apostrofer, ikke `’`; `œ` foldes ikke; aksenter ignoreres alltid (også tysk ä/ö/ü, og «Aksenter må stemme» virker ikke her). Avviker fra ordsjekken.
6. Tegnsetting gir `close` i ordsjekken: «je suis la» mot «Je suis là.».

### B. Tysk (de-CH) får fransk
- `TranslationExerciseScreen.jsx:143` «Oversett til fransk».
- `SentenceTranslationScreen.jsx:42` AI-prompten ber om «korrekt fransk oversettelse»; nivåtekstene (`:14-17`, og `ByggSetningenScreen.jsx:13-14`) nevner passé composé, parce que, le/la/les.
- `ByggSetningenScreen.jsx:214,223` 🇫🇷-flagg og «Fra fransk».
- `exercises.jsx`: Ordstokken-undertekst «Stav det franske ordet» (delt fil).
- Bygg setningen gjør alle brikker små (`:115`): tyske substantiv mister stor bokstav. **LÆRINGSMÅTE: trenger Peters ja**.

### C. Andre feil
- **Ordoversettelse og Oversett grammatikken har ingen resultatskjerm.** `onFinish` sendes ikke, siste «Ferdig!» hopper rett til Øv.
- Knappen viser «Ferdig!» også når siste kort var feil og kommer igjen.
- Ordstokken: uttale vises aldri (`word.p`, skal være `word.phonetic`, `:214`).
- Ordstokken: «Spill igjen» gir samme ord og samme stokking (kommentaren sier noe annet).
- Ordstokken: ord med `œ` utelates.
- Bygg setningen: tom ordbank gir «Sjekk nettverkstilkoblingen»; `AbortSignal` sendes ikke til `proxyFetch`; ingen tilbakeknapp øverst mens den laster.

## Sjekkliste per øvelse

### Ordoversettelse
1. **Bruk:** enkelt. Fokus i feltet, Enter virker.
2. **Læring:** høy (aktiv gjenkalling begge veier). Mangler: synonymer fra banken godtas ikke (to ord med samme norske betydning).
3. **Tilbakemelding:** farge + tekst, riktig svar vist. Mangler kryss ved feil, prøv-igjen (kortet kommer 3 kort senere), lyd/vibrasjon.
4. **Telling:** tynn linje **og** prikker (maks 20). Ved feil vokser totalen. Ingen resultat.
5. **Tekst:** «Skriv på målspråket...» (fagord). Feil-tittel «Prøv igjen neste gang».
6. **Lys/mørk:** ok i mørk. `--amber` («Nesten riktig») 1,9:1 i lys.
7. **Språk:** «fransk» hardkodet.
8. **Lyd/dysleksi:** trykk-for-lyd finnes. Fonetikk (fransk) vises under norsk svar, kan forvirre. Liten tekst (10–13 px).
9. **Ordbank:** ja.

### Oversett grammatikken (vernet, beholdes)
Som Ordoversettelse (samme fil). I tillegg: lange fraser rammes hardere av tegnsetting og terskel. 34 px skrift kan bli stor for setninger. Læringsmåten endres ikke.

### Oversett setningen
1. **Bruk:** ok. Ingen «Prøv igjen»-knapp hvis henting feiler.
2. **Læring:** høyest i gruppen (fri produksjon), men svekket av funn A3. Bare én fasit; gyldige varianter blir feil.
3. **Tilbakemelding:** ordforskjell + valgfri AI-forklaring (bra). «Mangler/Ekstra» vises uten aksenter og store bokstaver. Ingen prøv-igjen.
4. **Telling:** `1/n` + linje + prikker. Har resultat.
5. **Tekst:** «Genererer setninger fra ordbanken din…», «Claude er ikke tilgjengelig» (bør ikke nevne Claude), «Feil svar», «Fasit», «Tilbake til hjem» går til Øv.
6. **Lys/mørk:** amber-problemet; hardkodede rgba-bokser.
7. **Språk:** prompt fransk (B). Antall setninger 2–10 etter bankstørrelse.
8. **Lyd/dysleksi:** bare emoji-knapper uten etikett, under 44 px. Ingen lyd ved rett svar. Inndata mangler `lang`.
9. **Ordbank:** ja.

### Bygg setningen
1. **Bruk:** god (trykk/dra). Retningsvalg først.
2. **Læring:** god for ordstilling. Norsk-retningen godtar bare én rekkefølge («I dag spiser jeg» / «Jeg spiser i dag»).
3. **Tilbakemelding:** ✓/✗, fasit, AI-forklaring, lyd av setningen. Ingen prøv-igjen. «Gi opp» teller som feil.
4. **Telling:** segmentlinje (`GameProgress`) + `score/total`. Resultat med prosent.
5. **Tekst:** «Spill igjen» / «Bytt språk» (betyr retning) / «Mester-bygger!».
6. **Lys/mørk:** bruker tokens, trolig ok (ikke sett).
7. **Språk:** flagg/«fransk» hardkodet; små bokstaver i tysk.
8. **Lyd/dysleksi:** brikker har ikke lyd ved trykk.
9. **Ordbank:** ja (30 tilfeldige).
- Telles ikke i «Svar i dag»/streak (`logDailyAnswer` mangler).

### Ordstokken
1. **Bruk:** enkel. Auto-sjekk når siste bokstav legges; siste feiltrykk kan ikke angres.
2. **Læring:** god stavetrening for dysleksi. Ingen artikkel/kjønn.
3. **Tilbakemelding:** farge + ✓/✗ + risting. Lyd bare ved rett/«Gi opp», ikke ved feil. Ingen lyttknapp, ingen prøv-igjen.
4. **Telling:** `score/total` + linje. Har resultat.
5. **Tekst:** «Stav ordet på fransk for…», «Trenger flere gloser».
6. **Lys/mørk:** hardkodede farger. Mot lys bakgrunn (regnet ut): grønn 1,6:1, rød 2,4:1, «Neste»-tekst 3,1:1. Ingen tittel i toppen.
7. **Språk:** regex per språk (ok), men ikke fra språkfilen; nytt språk faller tilbake til fransk.
8. **Lyd/dysleksi:** plasserte bokstaver 36×40 px (under 44). Stor forbokstav avslører start i tysk.
9. **Ordbank:** ja. Poeng/repetisjon oppdateres ikke.
- Teller hvert ord som «setning» (`logSentenceAnswer`), ikke i «Svar i dag».

## Felles for flere (løses én gang av `grunnmur` / hovedøkt)
1. Felles ramme: topp, tynn linje (ikke prikker/segmenter), svarfelt, rett/feil-boks, Neste, resultat.
2. Prøv igjen én gang, så fasit. Ingen av de fem har det.
3. Grønn/rød + hake/kryss; en tredje «nesten»-stil med lesbar farge i lys.
4. **Én svarsjekk** for ord og setninger: apostrofer, `œ`, tegnsetting, aksentregel per språk, terskel etter ordlengde, ordrekkefølge. `utils.jsx` er delt fil.
5. Inndatafelt: `lang`, `autoCapitalize="off"`, `spellCheck={false}`, `autoCorrect="off"` (tastaturet kan i dag rette svaret).
6. Lydknapp / `SpeakableWord`, 44 px, i alle.
7. Språknavn, flagg, nivåkrav, artikkel-/bokstavregler inn i språkfilene. Språktest bør fange «fransk»/🇫🇷 i JSX og prompter.
8. Felles telling: hva går til «Svar i dag», setninger, spill.
9. Standardtekster: «Skriv på fransk/tysk», «Skriv på norsk», «Sjekk svar», «Neste», «Se resultat».

## Arbeidspakker (fase 1)

| # | Pakke | Innhold | Avhenger av | Modell |
|---|---|---|---|---|
| 1 | Svarsjekk (delt) | A1–A6 + tester | hovedøkt/`grunnmur` eier `utils.jsx` | Opus medium |
| 2 | Ordoversettelse + Oversett grammatikken | ramme, resultat, «Ferdig!»-feil, `close`-planlegging, tekst, fransk | ramme, 1 | Sonnet medium |
| 3 | Oversett setningen | ramme, ny sjekk, språkprompt, lydknapper, tekst | ramme, 1 | Sonnet medium |
| 4 | Bygg setningen | ramme, flagg/prompt, telling, tom bank, abort | ramme | Sonnet medium |
| 5 | Ordstokken | ramme, farger, `phonetic`, ny stokking, `œ`, telling | ramme | Sonnet medium |

Økter: «Oversetting» (2+3), «Setningsbygging» (4+5).

## Forslag (kun forslag)

Forbedringer, alle **LÆRINGSMÅTE: trenger Peters ja**:
- Ved feil: marker hvilke bokstaver som var feil.
- Etter «nesten»: skriv ordet riktig én gang.
- Godta andre bankord med samme norske betydning.
- Ordstokken: ordet tilbake i køen etter feil; poeng til ordbanken («ingen ordpoeng» gjelder spill; Ordstokken ligger under Skrive → avklar).
- Ordstokken: lyttknapp som hint.
- Bygg setningen: lyd på hver brikke.

Nye øvelser (alle fra ordbanken):
- Diktat av ett ord: hør, skriv.
- Fyll inn hullet i setning (skriv ett ord).
- Manglende bokstaver (lettere trinn før Ordstokken).
- Skriv med artikkel (le/la, der/die/das).

## Åpne spørsmål
1. Skal «nesten riktig» fortsatt telle som rett? (Forslag: ja bare for aksent/én bokstav i lange ord, uten å flytte repetisjonsplanen.)
2. Oversett setningen: skal feil ordrekkefølge gi feil?
3. Ordstokken: skal ordet få poeng/repetisjon?
4. Bygg setningen på tysk: beholde store bokstaver på substantiv?

## Brukervennlighet (§7 punkt 11)

Testet 375×812 i nettleser, fransk, ord fra Peters ordbank, falsk AI. Ikke testet med skjermtastatur eller på ekte telefon. Ordoversettelse og Oversett grammatikken eies av `grunnmur`, ikke testet i denne runden.

**Rettet:** Dra for å flytte ord i Bygg setningen virket ikke (rekkefølgen sto stille).

**Dra eller trykk?** Behold trykk for å velge og fjerne, og dra for å flytte. Dra fra ordlista opp i setningen gir lite: trykk er raskere.

| Øvelse | Funn | Forslag |
|---|---|---|
| Oversett setningen | Lang setning får ikke plass i svarfeltet (én linje, rulles sidelengs). Ved dysleksi ser man ikke hele svaret. | Felt som brytes over flere linjer, Enter sjekker. |
| Bygg setningen | «Sjekk» og «Gi opp» ligger nederst, fint for tommel. Brikkene ligger høyt når setningen er lang, med tom plass under. | Flytt brikkene nærmere knappene. |
| Bygg setningen | Teksten «Dra for å flytte ord · trykk for å fjerne» er liten og vises først med to ord. | Større tekst, vis fra start. |
| Bygg setningen | Feil ord må fjernes ett og ett. | «Tøm»-knapp. |
| Ordstokken | Sjekkes straks siste bokstav trykkes. Feiltrykk på siste bokstav kan ikke angres. | «Sjekk»-knapp eller kort angrefrist. **LÆRINGSMÅTE: trenger Peters ja** |
| Ordstokken | Bokstavene ligger midt på skjermen, «Gi opp» nederst. | Flytt bokstavene ned mot tommelen. |
| Ordstokken | Ingen lydknapp. | Lytt-knapp ved ordet (hint, **trenger Peters ja**). |
| Alle tre | «Avslutt»/«Tilbake» øverst til venstre er langt fra tommelen; mobilens tilbakeknapp virker. | Løses i felles ramme. |

## Gyldige alternativer i Oversett setningen (forslag, ikke bygget)

Én AI-fasit gjør at «Heute gehe ich» blir feil mot «Ich gehe heute».

1. **Anbefalt:** be AI om alternativer i samme kall: `{"no":…,"fr":…,"alt":["…"]}`, høyst tre, «kun helt riktige setninger med samme betydning». Svaret sjekkes mot fasit og alternativer, beste treff vises. Ingen ekstra kall, virker uten nett etter henting.
2. Ved feil: knapp «Var mitt svar også riktig?» som spør AI. Godtas det, teller svaret som riktig. Dekker alt, men koster et kall og krever nett.

Alternativ 1 først, 2 ved behov. Risiko: AI kan foreslå en feil variant, så testes med ekte svar av Peter.
