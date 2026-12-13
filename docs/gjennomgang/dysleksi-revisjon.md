# Dysleksi-revisjon av hele appen (2026-12-13)

Grunnlag: kodelesing av alle skjermer (5 subagenter) og måling i nettleser (375×812, fransk mørk med lesevennlig skrift, fransk lys, stikkprøve tysk). Falske data. AI slått av (proxy satt til en død adresse). Ingen mikrofon.
Ikke målt: AI-svar, mikrofonflyt, ekte telefon.

Punkt: a = trykk for å høre · b = tekststørrelse/linjeavstand/store bokstaver · c = skriftbryteren · d = korte tekster · e = kontrast, ikke bare farge · f = bevegelse · g = enkle feilmeldinger.

## 0. Status etter rettingen (2026-12-13)

Skjermene i tabellen under viser tilstanden **før** rettingen.

**Rettet på gren `claude/gj-dysleksi-f0da5b` (ikke pushet, ikke merget til main):**

- R1: knapper og felt arver font og bokstavavstand. Større linjeavstand.
- R2: større tekst (13/15/16 px, mer i lesemodus). Titler brytes i stedet for å kuttes. Øvingskort vokser med teksten.
- R3: effektbryteren og «redusert bevegelse» stopper glimt, risting, konfetti og puls.
- R4: gruppevalget viser navn og er lesbart.
- R5: trykk for å høre fasit på målspråket. Aldri automatisk.
- R6: svarvalg har ikon, ikke bare farge. Ingen STORE BOKSTAVER i spørsmålsmerket.
- R7: tydelig feilmelding når AI ikke svarer.
- R8: chattetekst i vanlig størrelse, farger med god kontrast.
- R11: Hjem (tekst ≥ 15 px, ingen store bokstaver, trykk for lyd, melding når ord mangler).
- Skjermfunn: oppstart, ordtelling, feilskjermer, ordforråds- og grammatikkøvelser, ordbank, ordkort, bøyningstabell, snakk, chat, intervju og 11 nyere skjermer.

**Kontroll:** tester, lint (ingen feil) og bygg er grønne. Nettleser 375×812 med falske data og lesemodus: alle øvelser og faner i fransk (mørk) og de-CH (lys). Ingen sideveis rulling, ingen avkuttet tekst, ingen tekst under 15 px utenom bunnmenyen (14 px). Kontroll av nettleseren gjelder startskjermen i hver øvelse, ikke alle svar- og resultatskjermer.

Skjermbilder: `skjermbilder/dysleksi-*.jpg`.

**Gjenstår:**

- R9 (teori på tysk): tatt av tysk-økta.
- R10: trykk for lyd i AI-svar, forklaringer og huskeregler. Krever endring i AI-instruksen (ellers leses norsk med fransk stemme).
- Historiediktat: Enter i første felt sjekker alt. Venter på svar.
- Læringsmåte (se del 4): lyd på svarvalg før svar, autoavspilling i Bygg setningen, tiden i Memory.
- Franske teoritekster er lange, har ikke lyd, og har feil («parlø», «grå/grand») i `src/fr_grammar_lessons.js` (låst med hash).
- Huskeregler (`.ma-*`): størrelser ikke rettet.
- «Ingen ord»-meldingen forsvinner fortsatt etter 3 sekunder (`App.jsx`).
- Talegjenkjenning kan bli stående på «Lytter…» hvis oppstart feiler.
- Lydknappen på egne chatmeldinger kan lese norsk med fransk stemme.
- Spillfunn 9: krever AI-instruks eller spillskjerm.

**Test selv på telefonen:** skjermtastatur (dekker det svarfeltet eller knappen?), tekststørrelsen i lesemodus, lyd ved trykk, vibrasjon, og at effektbryteren stopper bevegelse.

## 1. Skjerm × punkt (FEIL = minst ett funn)

| Skjerm | a | b | c | d | e | f | g |
|---|---|---|---|---|---|---|---|
| Hjem (inkl. søk, profil, statistikk) | FEIL | FEIL | FEIL | FEIL | FEIL | FEIL | FEIL |
| Øv + gruppevalg | OK | FEIL | OK | FEIL | FEIL | OK | FEIL |
| Onboarding | - | FEIL | FEIL | OK | FEIL | OK | OK |
| Bunnmeny, dialoger, streak | - | FEIL | OK | FEIL | OK | FEIL | - |
| Gloseøvelse / Flervalg | FEIL | FEIL | OK | FEIL | OK | FEIL | FEIL |
| Ordoversettelse | OK | FEIL | OK | OK | OK | FEIL | - |
| Dagens gloser / grammatikk | FEIL | FEIL | OK | FEIL | OK | FEIL | - |
| Dagens rettelse | FEIL | FEIL | OK | FEIL | OK | OK | FEIL |
| Artikkel- og bøyingstest | FEIL | FEIL | OK | OK | OK | OK | FEIL |
| Ordbank, ordkort, bank | FEIL | FEIL | OK | OK | FEIL | OK | FEIL |
| Grammatikkbank | OK | FEIL | OK | OK | FEIL | OK | - |
| Grammatikkteori | FEIL | FEIL | OK | FEIL | FEIL | FEIL | OK |
| Bøyningstabell | FEIL | FEIL | OK | FEIL | FEIL | OK | - |
| Generert flervalg / Oversett setningen | FEIL | FEIL | OK | FEIL | OK | OK | FEIL |
| Bygg setningen | FEIL | OK | OK | FEIL | OK | FEIL | OK |
| Si ordet / Si setningen | FEIL | FEIL | OK | OK | OK | FEIL | FEIL |
| Lyttedetektiv / Tour-kommentar | OK | OK | OK | OK | FEIL | OK | OK |
| Historiediktat | FEIL | OK | FEIL | FEIL | FEIL | OK | FEIL |
| Snakk fritt / Teksthjelp | FEIL | FEIL | OK | FEIL | FEIL | FEIL | FEIL |
| Rollespill / Intervju | FEIL | FEIL | OK | FEIL | FEIL | FEIL | FEIL |
| Memory / Tidspress (Spill) | FEIL | FEIL | OK | OK | OK | FEIL | OK |
| Kategorisortering / Kryssord (Spill) | FEIL | FEIL | OK | OK | FEIL | FEIL | FEIL |
| Tallsudoku / Ordstokken (Spill) | FEIL | FEIL | OK | FEIL | FEIL | FEIL | FEIL |

«c = OK» gjelder selve skriftbyttet per skjerm. Felles feil: knapper og felt arver ikke skrift/avstand (R1).

## 2. Rammefeil (rettes én gang, delte filer — trenger GO)

Sortert etter nytte.

- **R1. Knapper og felt får ikke lesevennlig skrift.** Målt: «Dagens øvelse»-kortene og lærerhilsenen vises i Arial med bryteren på. `design-system.css`:
  `button, input, select, textarea { font-family: inherit; letter-spacing: inherit; word-spacing: inherit; }` + `body { line-height: 1.5; }` + `.ex-option { line-height: 1.45; }` (+ `.ex-card-sub` 1.45).
- **R2. Liten tekst.** `--font-size-sm` er 13 px (hjelpetekst på Øv, Hjem, Snakk), `--font-size-base` 15 px, bunnmeny 12 px. Forslag: xs 11→13, sm 13→15, base 15→16; bunnmeny 14 px; «Les opp»/«Sakte» (`AudioControls.jsx`) → `--ex-small-size`. Lesevisning skal også øke `--font-size-*`, ikke bare `--ex-*`.
- **R3. Animasjon-bryteren virker bare på rett/feil-boksen.** Konfetti, fyrverkeri (`PointsBadge`), puls, «pust» og sprett går likevel. Fiks: `data-fx="off"` på `<html>` + CSS-regel som ved redusert bevegelse + samme sjekk i JS.
- **R4. Gruppevalg for grammatikk viser rader uten navn.** `GroupPicker.jsx` bruker `label`, temaene har `title`. Ren feil. Samtidig: 10–13 px store bokstaver → 15 px vanlig.
- **R5. Fremmedord i svarlinjer er stumme** («Du svarte», «Riktig svar»). `AnswerLine` får `speak`-mulighet (etter svar, røper ingenting).
- **R6. `OptionButton` viser rett/feil bare med farge** → hake/kryss. `PromptLabel` i store sperrede bokstaver → vanlig skrift (`GameUI.jsx`).
- **R7. KI-forklaring feiler stille** (`AiFeedback.jsx`): vis «Fikk ikke svar. Prøv igjen.»
- **R8. Chat-tekst** (`utils.jsx` `renderMessage`): 14 px → `--ex-body-size`, faste rød/grønn → `--fb-*`, fjern dempet kursiv.
- **R9. Tysk viser fransk grammatikkteori** (bekreftet i nettleser). `exercises.jsx`: `langs: ["fr"]` på `grammatikk-teori`. Skjuler et kort på tysk → **trenger GO**.
- **R10. Fremmedord i AI-svar og forklaringer kan ikke høres** (Snakk, Teksthjelp, rettekort, huskeregler), og 🔊 leser norsk med fransk stemme. Krever endring i AI-instruksen (merke fremmedord) + `renderMessage`/`tts`. Stor → **egen beslutning**.

## 3. Skjermspesifikke feil (egne filer)

Viktigst først:
1. Grammatikkteori, lys modus: franske ord nesten usynlige (kontrast 1,0–1,9). Ingen lyd, 11–14 px.
2. Oversett setningen viser fransk uten aksent/apostrof i forklaringen («jai a lecole»). Bare visning rettes, ikke vurderingen.
3. Snakk-chat: eldre meldinger kan trolig ikke rulles frem (`justifyContent: flex-end` + rulling). Må testes.
4. Importfeil i ordbanken vises bare som «.».
5. Feilmeldinger: dagsgrense vises som nettfeil; «Noe gikk galt» for alt i Snakk; «(kode 410)»/VAPID i profilen.
6. Ordkort, ordliste, «Svar i dag», Historiediktat-fasit, Bygg setningen-fasit, Bøyningstabell, egne meldinger: legg til trykk-for-lyd.
7. Lys modus: OrdmesterTeller (1,3:1), farget tekst på Hjem/profil/nivå (1,4–2,5:1), Lyttedetektiv «Ord» (2,1:1), onboarding.
8. 9–14 px og STORE BOKSTAVER: Hjem/profil, ordkort, ordbank, grammatikkbank, onboarding, Snakk/Intervju.
9. «Ingen ord»-melding på Hjem havner under skjermen og forsvinner etter 3 s.
10. Lange tekster → én setning (tabeller med forslag i vedleggene).

## 4. Læringsmåte — spør Peter (ikke bygges uten ja)

- Lyd på franske/tyske svaralternativer og ordbrikker **før** svar.
- Bygg setningen leser opp automatisk ved «Sjekk» selv med autoavspilling av.
- Memory: lengre tid før feil par snus (beslutning 10 sier uendret).
- Historiediktat: Enter retter hele diktaten fra første felt (feil i koden); automatisk hopp mellom felt.
- Poengteksten i Flervalg («+1.25 … −4»); huskeregler med tulleord; oppdeling av lange grammatikkregler; typografisk apostrof i svarsjekken.

## 5. Til Spill-økta (ikke rørt her)

Se vedlegg D. Viktigst: Tallsudoku (tallordliste 9 px uten lyd; feil uten tekst; egne tall og konflikttall nesten samme rødfarge i lys); Memory-kort kan ikke høres igjen; Tidspress og Memory: klokka går mens avslutt-spørsmålet er åpent.

## Vedlegg (detaljer med fil og linje)

---

### Vedlegg A. Ordforråd

#### Funn (viktigst først)

1. **[f]** `components/PointsBadge.jsx:9-156`: Fyrverkeri og konfetti tegnes på canvas og ignorerer både bryteren «Animasjon» og `prefers-reduced-motion`. `TierPop` (159-192) spretter midt over svaret i 1,8 s og ignorerer bryteren. Fiks: i `Fireworks`/`ConfettiBurst`/`TierPop`, sjekk `effectPrefs().animation` og `matchMedia`; av = kall `onDone` uten å tegne. Kalles fra Quiz (270, 298), Flervalg (196, 200), Ordoversettelse (209, 213), Dagens (321, 342). SKJERM (én fil).

2. **[g]** `screens/WordsScreen.jsx:217-218 + 403-411`: Importfeil vises bare som et punktum «.». `{ error }` blir aldri lest, og teksten er uansett «Ugyldig JSON» / «Forventet JSON-array». Fiks: vis `importResult.error` med `role="alert"`: «Teksten kunne ikke leses. Skriv ett ord per linje.» SKJERM.

3. **[g]** Tilbakemelding fra KI feiler stille: `QuizExerciseScreen.jsx:67`, `DagensRettelseScreen.jsx:80`, `components/AiFeedback.jsx:38`. Ingen sjekk av `res.ok`; knappen kommer bare tilbake. `DagensRettelseScreen.jsx:196` viser knappen også uten nett. `WordsScreen.jsx:304` (kopiering) mangler også `.catch`. Fiks: felles hjelper som viser `apiErrorText`/«Kunne ikke nå tjenesten. Prøv igjen senere.». RAMME (ny felles `AiHint`).

4. **[c, b]** `design-system.css:298, 515, 763`: Knapper og felt arver ikke `letter-spacing`/`word-spacing`, så lesemodus virker ikke der (svaralternativer, svarfelt). `body` har ingen `line-height` (ca. 1,2 uten lesemodus). `.ex-option` har 1,3. Fiks: `button,input,textarea,select{font-family:inherit;letter-spacing:inherit;word-spacing:inherit}`, `body{line-height:1.5}`, `.ex-option{line-height:1.45}`. RAMME.

5. **[a]** KI-forklaring og huskeregel inneholder fremmedord uten lyd: `QuizExerciseScreen.jsx:255-259`, `DagensRettelseScreen.jsx:201-202`, `AiFeedback.jsx:62, 67`. Fiks: be modellen merke fremmedord (f.eks. «…»), og tegn dem som `SpeakableWord` i den felles `AiHint` fra funn 3. RAMME.

6. **[a]** Grammatikkregelen har franske/tyske eksempler uten lyd: `QuizExerciseScreen.jsx:238`, `DagensExerciseScreen.jsx:190, 312`. Fiks: samme merking og tekstkomponent som funn 5. RAMME (frame + innhold i `constants.js`/`languages/de-ch.js`, delt).

7. **[a]** `WordDetailModal.jsx:24-45`: Bøyingsformene (13 px, kursiv) kan ikke høres. Heller ikke godkjente stavemåter (163, 216) eller selve ordet (211, egen 🔊 lenger ned på 221). Fiks: `SpeakableWord` på ordet, hver form og hver stavemåte. SKJERM.

8. **[a]** `MultipleChoiceOnlyScreen.jsx:17-30`: Etter svar er alternativene `disabled`. Franske feilvalg og det valgte ordet kan ikke høres. Fiks: etter svar, la hvert fremmedord være trykkbart (hak/kryss beholdes). SKJERM.

9. **[a]** `DagensExerciseScreen.jsx:283-289`: «Nesten riktig» norsk til fransk viser riktig ord uten lydknapp (ordet er ikke ellers på skjermen). Fiks: legg til `speakButtons` når `isReverse`. SKJERM.

10. **[a]** Valgt fremmedord i «Du svarte:» er stumt: `QuizExerciseScreen.jsx:209, 227` (flervalg-modus), `MultipleChoiceOnlyScreen.jsx:185`. Fiks: `AnswerLine` får valgfri `speak`-prop. RAMME.

11. **[a]** Franske svaralternativer før svar kan ikke høres: `QuizExerciseScreen.jsx:164`, `MultipleChoiceOnlyScreen.jsx:172`. Lyd før svar kan røpe svaret. RAMME (`ChoiceGrid`). **LÆRINGSMÅTE: needs Peter.**

12. **[a]** Andre stumme fremmedord:
    - `DagensExerciseScreen.jsx:188` temaoverskrift (f.eks. «être»).
    - `QuizExerciseScreen.jsx:288` og `DagensExerciseScreen.jsx:334` «… er mestret» (trykk lukker laget, så knappen må stoppe klikket).
    - `FormExerciseScreen.jsx:252` verbets navn i grammatikkpar.
    - `WordsScreen.jsx:400` eksempellinjen i import (lav verdi).
    SKJERM.

13. **[d]** `constants.js:754, 777, 825, 876, 912` (delt): Lange regler vises som én tekstblokk etter feil svar. **LÆRINGSMÅTE: needs Peter.** Oppdeling i korte linjer uten å fjerne innhold er ren lesbarhet. RAMME. Forslag:
    - 754 «På fransk har alle substantiv kjønn — … det finnes ingen enkel regel.» → «Alle substantiv har kjønn: le/un eller la/une. Lær kjønnet sammen med ordet.»
    - 777 «Grunnform: ne + verb + pas. … I muntlig fransk sløyfes ne ofte.» → «Sett ne foran verbet og pas etter.»
    - 825 «Fortidsformen brukes for å si hva du har gjort. …» → «Si hva du har gjort: j'ai + partisipp. Noen bevegelsesverb bruker être.»
    - 876 «Possessivene bøyes etter kjønnet på DET MAN EIER, …» → «Min/din/sin følger tingen du eier, ikke deg: mon, ma, mes.»
    - 912 «Adjektiver bøyes etter substantivets kjønn og tall. …» → «Adjektivet følger ordet: +e hunkjønn, +s flertall.»

14. **[b]** `WordDetailModal.jsx`: 11 px med store bokstaver (160, 179), 13 px store bokstaver (32, 149, 152, 155, 239, 248, 255), 11 px (215), 13 px felt (172, 191) og stavemåter (163, 182). Fiks: minst 15 px, felt 16 px, fjern `uppercase`/`letterSpacing`. SKJERM.

15. **[b]** `WordsScreen.jsx`: Kategorioverskrifter med STORE, sperrede bokstaver (481). 13 px på knapper (373-387, 419-423), tekstfelt (401), importresultat (404), nivåfilter (458), ordkort (45, 48). 11 px «Vis alle» (464), 12 px (133), uttale 14 px (42). Fiks: 15-16 px, vanlige bokstaver. SKJERM.

16. **[b]** `components/AudioControls.jsx:17-18`: «Les opp»/«Sakte» er 13 px i nesten alle øvelser. `AiFeedback.jsx:67`: huskeregel i kursiv. Fiks: `var(--ex-small-size)`, fjern kursiv. RAMME.

17. **[b]** `design-system.css:673-687` (Huskehjelp): etikett 13 px sperret, tekst og felt 15 px, knapp 14 px, feil 13 px, og lesemodus gjør dem ikke større. Fiks: `--ex-body-size`/`--ex-small-size`. RAMME.

18. **[b, e]** `GroupPicker.jsx:10, 38-40`: 10-13 px, STORE sperrede bokstaver, antall 12 px (18). Valgt gruppe (16, 37) har hardkodet lys beige som nesten ikke synes i lys modus, og ingen hake. Fiks: minst 15 px, `var(--accent-bg)`/`var(--cream)` + ✓. SKJERM.

19. **[e, b]** `PointsBadge.jsx:219-226`: Nivånavn i `MASTERY_COLORS` gir 2,1-3,4:1 i lys modus. Gammelt nivå er gjennomstreket og halvgjennomsiktig (219). Tekst 12-13 px (188, 208-226). Fiks: `var(--text)` med farget prikk, dropp gjennomstreking. TierPop hvit tekst på gult er 2,5:1 (175-188). SKJERM.

20. **[e]** Svak kontrast ellers:
    - `WordDetailModal.jsx:37` `opacity .7` på formnavn, 212 `.8` på uttale, 300 `.7` på «Fjern fra ordbanken».
    - `WordsScreen.jsx:458` valgt filter får tekst i nivåfargen.
    - `WordsScreen.jsx:500-502` «Kopiert!» hvit på grønt i mørk modus (ca. 2,2:1).
    Fiks: fjern opacity, bruk `var(--text)`/`var(--on-accent)`. SKJERM.

21. **[d]** Korte ned:
    - `MultipleChoiceOnlyScreen.jsx:141` «+1.25 poeng gitt · −4 poeng trukket» → dropp linjen, eller «Poeng: −2,75» (komma). **LÆRINGSMÅTE** (poengvisning).
    - `DagensExerciseScreen.jsx:209` «Du har øvd på 5 ord i begge retninger. Kom tilbake i morgen for 5 nye ord.» → «5 nye ord kommer i morgen.»
    - `DagensExerciseScreen.jsx:226` «Del 1 av 2 — til norsk» → «Del 1 av 2» (instruksen sier allerede retningen).
    - `DagensRettelseScreen.jsx:152` «Ingen feil registrert ennå. Gjør noen øvelser, så vil Pierre notere hva du sliter med.» → «Ingen feil ennå. Gjør en øvelse først.»
    SKJERM.

22. **[b]** `BankScreen.jsx:19-23` 13 px og «← Tilbake» 14 px (34). `LanguagePicker.jsx:110` 14 px. `WordsScreen` «← Banken» 14 px. Fiks: minst 15-16 px. SKJERM.

23. **[d]** Huskehjelp med tulleord forvirrer: `memory-aid/pregenerated-core.js:5, 8, 13, 15, 27, 168` («kom, pråd», «med en pråd (prakt) bevegelse», «kvarr», «ånd-ådr», «a-tådr», «a pråd»). Fiks: skriv om med ekte norske ord, eller fjern. SKJERM. **LÆRINGSMÅTE**.

---

### Vedlegg B. Grammatikk og setninger

#### Funn (mest nyttige først)

1. **[e] GrammatikkTeoriScreen.jsx:593, 575, 587, 747.** Lys modus: de franske ordene i sammenligningstabellene bruker temafargen. Kontrast 1,0–1,9 mot bakgrunnen. Kjønn, Artikler, Adjektiv og Refleksive verb er nesten usynlige. Fiks: `var(--text)` på franske ord og overskrifter. Behold temafargen bare på kant/ikon. SKJERM.

2. **[a] sentence-check.js:1-11, 70-71** (vises i SentenceTranslationScreen.jsx:265). Forklaringen viser franske ord uten aksenter og apostrof: «Mangler: «jai a lecole»». Eleven får feil stavemåte å se på (bekreftet med kjøring). Tysk mister også omlyd. Fiks: sammenlign på normalisert form, men vis originalordene. Ikke endre vurderingen. SKJERM.

3. **[a] GrammatikkTeoriScreen.jsx:577-595, 605, 612-616, 624, 681, 741, 810.** Ingen franske ord kan trykkes: tabeller, eksempellister, tips, lærerintro, svar fra læreren. Fiks: `SpeakableWord` på `pair.fr`. Merk franske biter i `items`/`body` (f.eks. «…») og gjør dem trykkbare. SKJERM (hjelpefunksjon for tekst med «fransk» inni bør ligge i frame/: RAMME).

4. **[b] GrammatikkTeoriScreen.jsx:561, 575-594, 604-624, 676-747, 815.** Brødtekst 14 px, oversettelser 13 px, etiketter 11-12 px. Overskrifter i STORE BOKSTAVER med sperring. Undertittel i temakortet kuttes med «…» (561). Fiks: `--ex-body-size`/`--ex-small-size`, vanlig skrift, la undertittel brytes. SKJERM.

5. **[a] AiFeedback.jsx:62, 67** (og SentenceTranslationScreen.jsx:292, 297, GenerertFlervalgScreen.jsx:248, CorrectionCard.jsx:57). KI-forklaringer og huskeregler har franske ord uten lyd. Fiks: be modellen sette franske ord i «», og vis dem med `SpeakableWord` via én felles komponent. RAMME.

6. **[a] BoyningsTabellScreen.jsx:310, 209-215.** I Test kan riktig form ikke høres. Riktige celler er deaktivert, og riktig-boksen har ingen form. Fiks: trykk på riktig celle leser den opp, og `SpeakableWord` i boksen også ved riktig. SKJERM.

7. **[g] SentenceTranslationScreen.jsx:190-195.** «Kunne ikke hente setninger. Prøv igjen.» uten Prøv igjen-knapp. Fiks: `primary={{ label: BUTTON_TEXT.tryAgain, … }}` som i GenerertFlervalg. SKJERM.

8. **[g] AiFeedback.jsx:36-42** (samme i SentenceTranslationScreen.jsx:141). Feil svelges. Knappen kommer bare tilbake, eller forsvinner uten nett. Fiks: «Fikk ikke svar. Prøv igjen.» RAMME.

9. **[c] design-system.css:515-519, 770-773.** Nettleseren nullstiller `letter-spacing`/`word-spacing` på button, input og textarea. Svaralternativer, ordbrikker og svarfelt får ikke lesevennlig avstand. Fiks: `:root[data-reading="easy"] :is(button,input,textarea,select){letter-spacing:inherit;word-spacing:inherit}`. RAMME (delt).

10. **[a] GenerertFlervalgScreen.jsx:233-246.** Etter svar kan alternativene ikke høres (deaktiverte knapper), heller ikke det du valgte feil. Fiks: gjør franske alternativer og riktig svar til `SpeakableWord` etter sjekk. SKJERM.

11. **[a] GenerertFlervalgScreen.jsx:230.** Norsk til fransk: franske alternativer kan ikke høres før svar. Fiks: eventuelt egen høyttaler per alternativ. SKJERM. **LÆRINGSMÅTE: needs Peter.**

12. **[e] GameUI.jsx:91-106.** `OptionButton` viser rett/feil bare med farge (Lyttedetektiv, Tour-kommentar, reparasjonsfraser). Fiks: `FeedbackIcon` i knappen ved correct/reveal/wrong. RAMME (delt).

13. **[b] AudioControls.jsx:17-18.** «Les opp»/«Sakte» er 13 px (brukes i GenerertFlervalg og Oversett setningen). Fiks: `var(--ex-small-size)`. RAMME (delt).

14. **[b] GrammatikkbankenScreen.jsx:18-25, 149, 155, 191, 208-210, 223-225.** Norsk oversettelse 13 px, lydskrift 12 px, nivå og poeng 10 px, filter 11 px og seksjoner 12 px i STORE BOKSTAVER. Fiks: tokens og vanlig skrift. SKJERM.

15. **[e] GrammatikkbankenScreen.jsx:22, 191-192 (constants.js:1124), 245.** Nivåfarger på små bokstaver i lys modus har kontrast 2,3-3,3. «✓ Kopiert!» er hvit på lys grønn i mørk modus (2,2). Fiks: `var(--text)` på etiketten og farge bare på prikken. `var(--on-accent)` eller `--fb-correct-bg` på Kopiert. SKJERM.

16. **[b] BoyningsTabellScreen.jsx:61-63, 250, 266-283, 289, 315, 334.** 10-13 px på oversettelse, lydskrift, hjelpetekst, modusknapper. Gruppenavn i STORE BOKSTAVER. «○» bruker `var(--border)` (kontrast 1,2, linje 321). Fiks: tokens, `--text-subtle`. SKJERM.

17. **[a] ByggSetningenScreen.jsx:320-335, 345-350.** Fransk setning du bygde riktig kan ikke høres igjen (bare automatisk én gang). Fiks: `SpeakableWord` med hele setningen i riktig-boksen. SKJERM.

18. **[a] ByggSetningenScreen.jsx:367-372.** Franske brikker kan ikke høres før sjekk. Fiks: eventuelt les brikken når den legges ned. SKJERM. **LÆRINGSMÅTE: needs Peter.**

19. **[f] ByggSetningenScreen.jsx:198, 215.** Leser opp automatisk ved Sjekk og Gi opp, også når autoavspilling er av. Fiks: følg profilens `autoPlay`, eller behold. SKJERM. **LÆRINGSMÅTE: needs Peter.**

20. **[d] SentenceTranslationScreen.jsx:265 / sentence-check.js:73.** Opptil tre beskjeder på én linje med «·». Fiks: én linje per beskjed. SKJERM.

21. **[d] GrammatikkTeoriScreen.jsx.** Lange avsnitt. SKJERM.
    - :810 «Her er en oversikt over grammatikken i franskspråket — fra de mest grunnleggende konseptene til mer avanserte former. Klikk på et tema for å lese og stille spørsmål.» → «Trykk på et tema.»
    - :15 «La oss starte med grunnsteinen i franskgrammatikken. Présent er den første tidsformen …» → «Présent er nåtid. Start her.»
    - :114 «Imparfait er fortid for tilstander, vaner og handlinger som var i gang — ikke avsluttet. Du tenker på det …» → «Imparfait er bakgrunnen: vaner og det som var i gang.»
    - :318 «I norsk har vi grammatisk kjønn …» → «Alle franske substantiv er le eller la. Lær ordet med artikkel.»
    - :448 «Être (å være) og avoir (å ha) er de to absolutt viktigste verbene …» → «Être er å være. Avoir er å ha. De hjelper også i fortid.»

22. **[d] GenerertFlervalgScreen.jsx:188-190.** SKJERM.
    - «Claude klarte ikke å generere oppgaver denne gangen. Prøv igjen — det hjelper av og til å prøve på nytt.» → «Klarte ikke å lage oppgaver. Prøv igjen.»
    - «Du trenger minst 6 ord i ordbanken for denne øvelsen. Gjør noen Dagens øvelser først.» → «Du trenger minst 6 ord. Gjør Dagens gloser først.»
    - «Ingen internettforbindelse — Claude er ikke tilgjengelig.» → «Du er ikke på nett.» (samme i SentenceTranslationScreen.jsx:193)

23. **[d] ByggSetningenScreen.jsx:292, 318, 340, 257.** Tre instruksjoner samtidig. «Trykk ord nedenfor…» → «Trykk på ordene.»; «Dra for å flytte ord · trykk for å fjerne» → «Dra for å flytte. Trykk for å fjerne.»; «Kunne ikke laste setninger. Sjekk nettverkstilkoblingen og prøv igjen.» → «Fikk ikke laget setninger. Sjekk nettet.» SKJERM.

24. **[d] BoyningsTabellScreen.jsx:237, 283.** «Fyll inn tabellen.» + «Trykk på et felt for å teste deg» → én: «Trykk et felt og skriv formen.» SKJERM (instructions.js: RAMME).

25. **[a,b,e] CorrectionCard.jsx:24-48, 60.** «LITEN RETTELSE» 13 px i store bokstaver. Feil setning er gjennomstreket og dempet (vanskelig å lese). Høyttaleren står under forklaringen, ikke ved rettet setning. Fiks: «Liten rettelse» 15 px vanlig, «Du sa:» / «Bedre:» på hver sin linje, `SpeakableWord` på rettet setning. SKJERM.

26. **[b] GameUI.jsx:60-62, 91-105; design-system.css:766.** `PromptLabel` i STORE BOKSTAVER med sperring. Linjehøyde 1,35 (`OptionButton`) og 1,3 (`.ex-option`). Fiks: vanlig skrift, 1,4. RAMME (delt).

27. **[f] GameUI.jsx:141, 184, 197; frame/ResultScreen.jsx:12; GrammatikkTeoriScreen.jsx:737.** Sprett, bølger, pulsringer og lærerfigur som «puster» følger redusert bevegelse, men ikke Animasjon-bryteren. Fiks: felles `data-fx="off"` på rot som slår av animasjonene. RAMME.

#### Utenfor a–g, men bør tas
- exercises.jsx:23: `grammatikk-teori` mangler `langs: ["fr"]`. På tysk vises fransk teori (strider mot beslutning 8). Delt.
- GrammatikkTeoriScreen.jsx:37: «uttales likt (parlø)» er feil. Uttalen er omtrent «parl». Linje 437: «(grå) vs. (grand)» bruker et fransk ord som lydskrift, bruk «grang» / «grangd».
- sentence-check.js:8: typografisk apostrof (’) normaliseres ikke, så «j'ai» mot «J’ai» kan gi «Nesten riktig». **LÆRINGSMÅTE** (svarsjekk).

---

### Vedlegg C. Uttale, lytting og snakk

#### Funn (viktigst først)

1. **[a]** `ChatScreen.jsx:182`, `utils.jsx:960-968`. Ingen franske/tyske ord i AI-svarene kan trykkes. Svarene blander norsk og målspråk. Fiks: be modellen merke alt på målspråket (f.eks. `[[bonjour]]`), la `renderMessage` vise hver merking som `SpeakableWord`, og fjern merkene i `tts.js` `cleanText` og i kopiert historikk etter behov. **RAMME** (utils.jsx, src/languages/*, tts.js).

2. **[a]** `ChatScreen.jsx:177-178`, `tts.js:34-40`. 🔊/🐢 leser hele svaret med fransk/tysk stemme, også norsk tekst og lydskrift i parentes. Uforståelig å høre på. Fiks: med merkingen i funn 1 leses bare de merkede delene. **RAMME**.

3. **[f, lesbarhet]** `ChatScreen.jsx:165`. `justifyContent: "flex-end"` sammen med `overflowY: "auto"` gjør normalt at eldre meldinger ikke kan rulles frem (må testes på telefon). `:45` hopper dessuten til bunnen av et langt svar, så man må rulle opp for å begynne å lese. Fiks: `marginTop: "auto"` på første barn; rull til starten av det nye svaret. **SKJERM**.

4. **[feil i koden]** `HistoriediktatScreen.jsx:196`. Enter/«neste» på tastaturet retter hele diktaten med én gang: `focus()` returnerer alltid `undefined`, så `checkAnswers()` kjøres også når det finnes et neste felt. Fiks: `const n = inputRefs.current[idx+1]; if (n) n.focus(); else checkAnswers();`. **SKJERM**.

5. **[g]** `useConversation.jsx:46-55, 71-73, 84-85`, `VoiceOrb.jsx:71`. Alle feil gir «Noe gikk galt — prøv igjen» i 3 sekunder. Dagsgrense, blokkert mikrofon og nettfeil skilles ikke. `fetch` har heller ingen tidsgrense (kan stå på «Tenker…»). Fiks: bruk `proxyFetch` (path `/voice`), `apiErrorText` og `micErrorText`, og la meldingen stå til neste trykk. **SKJERM** (hooks).

6. **[a]** `HistoriediktatScreen.jsx:318-348`. Resultatet (historien og fasitordene) kan ikke høres, og avspillingsknappen er borte. Fiks: `SpeakableWord` på hvert fasitord og per setning, pluss «Hør historien». **SKJERM**.

7. **[a]** `ChatScreen.jsx:168/182` (egne meldinger), `:149` (nylig brukt), `:159` (bokutdrag), `:224` (svarforslag). Målspråk uten lyd; trykk sender eller fyller inn. Fiks: egen 🔊-knapp ved siden av hver. **SKJERM**.

8. **[a]** Målspråk uten lyd i samtalene. **SKJERM**:
   - `RollespillScreen.jsx:317` egne svar. Bruk `SpeakableWord` som for motparten.
   - `InterviewSimulator.jsx:294` egne spørsmål; `:252` «Du sa».
   - `InterviewSimulator.jsx:321-326` reparasjonsfraser sendes ved trykk, ingen 🔊. `:45` spørsmålslisten. `:328-331` valgt spørsmål viser lydskrift, men kan ikke høres før du sier det.
   - `QuestionPractice.jsx:64` spørsmålslisten (ett trykk unna 🔊, lav prioritet).
   - `ConversationBubble.jsx:49-51` egne meldinger.
   - `SayWordScreen.jsx:184,192` og `SaySentenceScreen.jsx:290,298` «Hørte: …».

9. **[a]** Norske forklaringer med målspråkord i seg kan ikke trykkes: `CorrectionCard.jsx:57`, `InterviewSimulator.jsx:245,255,264`, `RollespillScreen.jsx:254,260`, `AiFeedback.jsx:62,67`, tipsene i `sounds.js:137` m.fl. Fiks: samme merking og visning som funn 1. **RAMME**.

10. **[b]** For liten tekst. **SKJERM**, men bytt til `--ex-small-size`/`--ex-body-size`:
    - `VoiceScreen.jsx:85,105,125,177,186`: 11-13 px (introtekst, «Tilbake», nivå, «Ny»).
    - `VoiceOrb.jsx:127`: 13 px status og feil.
    - `SnakkScreen.jsx:13,15,26` og `InterviewScreen.jsx:57,59,67`: 9 px (store, sperrede) og 13 px.
    - `ChatScreen.jsx:122,145,158,174`: 13-14 px.
    - `PronunciationCoach.jsx:264,281,307`: 13-14 px; `:298,327,334,379,382`: 15 px brødtekst.
    - `PronunciationFallback.jsx:19`: 14 px. `AzureUsageMeter.jsx:36,40`: 14/13 px.
    - `WeakSoundsPanel.jsx:62` tips 15 px, `:68` oversettelse 13 px.
    - `InterviewSimulator.jsx:183,203,212,296,319,322,324,329,334`: 12-14 px. `:46` 14 px. `QuestionPractice.jsx:49,65,126`: 14 px.
    - `AudioControls.jsx:17-18,32`: 13 px (brukes i mange øvelser, **RAMME**).

11. **[b]** `GameUI.jsx:60-62` `PromptLabel` er store, sperrede bokstaver, også på setninger («SI SPØRSMÅLET HØYT», «HVA SIER DU?»). Samme i `ChatScreen.jsx:145,174` og `CorrectionCard.jsx:24-33`. Fiks: fjern `textTransform` og `letterSpacing`. **RAMME** (PromptLabel).

12. **[c, g]** `uttale-diktat.css:3` + `HistoriediktatScreen.jsx:221`. Feilmeldingen vises i monospace og brytes midt i ord. Fiks: fjern `.diktat-error`. **SKJERM**.

13. **[g]** Dagsgrense vises som nettfeil: `RollespillScreen.jsx:154-156`, `HistoriediktatScreen.jsx:131-133`, `SaySentenceScreen.jsx:148-162`, `LyttedetektivScreen.jsx:136,193`. Fiks: `apiErrorText(data, res.status)`. `AiFeedback.jsx:38` svelger feil helt (knappen kommer bare tilbake); vis «Fikk ikke svar. Prøv igjen.». **SKJERM** (AiFeedback: **RAMME**).

14. **[d]** For mye tekst. **SKJERM**:

    | Sted | Nå | Forslag |
    |---|---|---|
    | `ChatScreen.jsx:17` | «Lim inn tekst på fransk, still spørsmål om ord, eller be meg oversette noe. Du kan også velge en setning fra bøkene dine nedenfor.» | «Lim inn en tekst, eller spør om et ord.» («nedenfor» er dessuten feil, knappen står øverst) |
    | `ChatScreen.jsx:18` | «Hva lurer du på om fransk? Du kan også skrive «Henri» hvis du vil øve med en virtuell samtalepartner.» | «Hva lurer du på om fransk?» |
    | `VoiceScreen.jsx:182` | «Trykk på mikrofonen og si noe på fransk. Claude svarer på fransk og retter forsiktig én feil om gangen.» | «Trykk på mikrofonen og si noe på fransk.» |
    | `HistoriediktatScreen.jsx:210` | «Historien er skjult. Hør den så mange ganger du trenger, skriv ordene fra hukommelsen.» | «Hør historien. Skriv ordene du husker.» |
    | `HistoriediktatScreen.jsx:242-250, 263` | tre-fire tekster samtidig | «Hør historien.» |
    | `RollespillScreen.jsx:339-341` | «Fikk ikke svar fra Henri. Prøv å sende svaret ditt en gang til.» + «Du kan også svare med et av standardsvarene nederst, eller skrive selv.» | «Fikk ikke svar fra Henri.» + knappen |
    | `PronunciationFallback.jsx:20` | «Appen sjekker bare om nettleseren forstår ordene, ikke hvor god uttalen er.» | «Appen sjekker bare om ordene blir forstått.» |

15. **[e]** Svak kontrast eller vanskelig stil. **SKJERM** hvis ikke annet:
    - `LyttedetektivScreen.jsx:197-199` gul tekst «Ord» på lys bakgrunn, ca. 2:1. Bruk `var(--text)`.
    - `utils.jsx:962-963` faste grønn/rød (`constants.js:1215-1216`), ca. 3-4:1 i mørk modus. Bruk `--fb-correct`/`--fb-wrong`. **RAMME**.
    - `utils.jsx:943` kursiv med `opacity: 0.75`. **RAMME**.
    - Lange kursive tekster i vanlig lesemodus: `uttale-diktat.css:20`, `ChatScreen.jsx:149,159`, `SaySentenceScreen.jsx:272`, `snakk-rollespill.css:9`. Fjern kursiv.

16. **[e]** Rett/feil eller nivå bare med farge eller svakt merket. **SKJERM**:
    - `WeakSoundsPanel.jsx:85` «Ord som sliter»: poeng med farge, uten ikon. Legg til `lv.icon`.
    - `RepairPhrasesDrill.jsx:101` feil svar vises bare som «Riktig frase», uten ✗ eller «Feil». Bruk `FeedbackBox`.

17. **[f]** `VoiceOrb.jsx:36-39` pulserer hele tiden, også i ro. Stopper med «reduser bevegelse» i telefonen (`main.jsx:62`), men ikke med appens Animasjon-bryter. Samme for `RollespillScreen.jsx:331`, `PulsingDot` (`SayWordScreen.jsx:222`, `SaySentenceScreen.jsx:328`) og `Tutor.jsx:517`. Fiks: ingen puls i ro, og la bryteren styre alle løkker (én `data-anim="off"`-regel + `MotionConfig`). **RAMME**.

18. **[a]** `RepairPhrasesDrill.jsx:94-95` franske svaralternativer uten lyd før svar. **LÆRINGSMÅTE: needs Peter**.

19. **[a]** `RepairPhrasesDrill.jsx:110` eksempelsetningen (`card.say`) kan ikke høres. `WeakSoundsPanel.jsx:57` lydnavn med eksempelord («tu», «nous») er uten lyd (ordene finnes i øvelisten under, lav prioritet). **SKJERM**.

20. **[a, færre trykk]** `PronunciationCoach.jsx:347` trykk på et ord i setningen spiller ikke lyd; man må trykke «🔊 Fasit» etterpå. Fiks: spill ordet ved trykk. **SKJERM**.

21. **[forstyrrelse]** `HistoriediktatScreen.jsx:159-160` markøren hopper til neste felt når ordet er langt nok, også midt i en staveretting. Fiks: ikke hopp automatisk. **SKJERM**, **LÆRINGSMÅTE** (hoppet røper også ordlengden).

#### Små ting
- `PronunciationCoach.jsx:105,381`: holder man fingeren 1,5 s på personvernteksten (lett mens man leser), åpnes diagnostikkpanelet (`PronunciationDebug.jsx:40,47,64`: monospace 12-13 px).
- `InterviewSimulator.jsx:114,158`: `e?.message` vises direkte; uventede feil kan gi engelsk tekst.
- Utenfor min liste (HomeScreen): `usePushSubscription.js:42-49, 62` viser «(kode …)» og «VAPID-nøklene (Worker-secrets)».

---

### Vedlegg D. Spill

#### Funn, mest nyttig først

1. [a,b] `SudokuScreen.jsx:224-236` – Tallordlisten har **9 px** tekst (l. 231), maks 56 px brede kolonner med sidelengs rulling; lange ord brytes («quatre-vingt-dix-sept»). Ingen lyd; `speak` sendes inn fra App, men tas ikke imot (l. 23). Fiks: 3×3-rutenett, ord `var(--ex-body-size)`, hvert ord som `SpeakableWord`. Lyd røper ingenting (ordet står der alt). – SKJERM
2. [g,e] `SudokuScreen.jsx:95,125,310` – Feil/ukjent tallord gir bare risting og en nesten usynlig rød kant (`--color-error-bg`, 8 % i lys) i 0,5 s. Ingen tekst. Fiks: `FeedbackBox kind="wrong"` eller fast linje med ikon: «Jeg kjenner ikke ordet. Prøv igjen.» – SKJERM
3. [e] `SudokuScreen.jsx:256,265,276` – Konflikt vises bare med farge. I fransk lys modus er egne tall `--cream` #b8302a og konflikttall `--color-error` #b23131: praktisk talt like, så riktige tall ser ut som feil. Fiks: egne tall i `var(--color-info)` eller `var(--text)`; konflikt med `--fb-wrong*`, 2 px kant, kryssmerke og linja «Samme tall to ganger.» – SKJERM
4. [a] `MemoryMatchScreen.jsx:61` – Et fransk/tysk kort kan bare høres idet det snus. Trykk på snudd eller funnet kort gjør ingenting. Fiks: før `return`, kall `speak(card.text, 0.8)` når kortet er synlig og `side === "fr"`; lite høyttalerikon på kortet. Ingen poengendring. – SKJERM
5. [b] `MemoryMatchScreen.jsx:13,103,121-122` – Korttekst 15 px, linjehøyde 1,2, ca. 66 px tekstbredde; `overflowWrap: anywhere` deler ord midt i (verre med Lexend). Fiks: `--ex-body-size`, linjehøyde 1,4, 3 kolonner med lavere kort (ca. 76 px) når ordene er lange. – SKJERM
6. [annet: tidspress] `TidspressScreen.jsx:48-51`, `MemoryMatchScreen.jsx:51-55` – Egne `setInterval`: klokka går mens «Vil du avslutte spillet?» leses. Fiks: `useGameClock` (HOWTO krever det; Kryssord gjør det riktig). – SKJERM
7. [f] `MemoryMatchScreen.jsx:11,84-88` – Feil par snus tilbake etter 0,9 s; kort tid til å lese to ord. Forslag: 2 s, eller vent til neste trykk. Beslutning 10 sier «Memory uendret», så Peter må si ja. – SKJERM, LÆRINGSMÅTE
8. [g] `components/AiFeedback.jsx:33-39,42` – Ved nettfeil eller ugyldig svar skjer ingenting; knappen kommer bare tilbake. Uten nett forsvinner den uten forklaring. Fiks: «Fikk ikke svar. Prøv igjen.» (brukes av Kryssord og flere øvelser). – RAMME (delt komponent)
9. [a] `components/AiFeedback.jsx:61-68` (vises fra `KryssordScreen.jsx:243`) – Franske/tyske ord i forklaring og huskeregel kan ikke høres. Fiks: be om ordene i eget felt, eller send `speakWords` fra skjermen og vis dem som `SpeakableWord` under teksten. Kursiv på huskeregel (l. 67) bør bort. – RAMME
10. [b] `SudokuScreen.jsx:133,139,151,168-169,184,186,219,230,274,300,310,318` – Tekst 11–14 px gjennomgående; tall i rutene ca. 14 px (`cellSize * 0.4`). Faste px vokser ikke med «Lesevennlig tekst». «← Tilbake», «← Bytt», «Vis fasit» har `padding: 0` (små treffflater). Fiks: `GameShell` + `--ex-*`-tokens, rutetall `cellSize * 0.55`, knapper minst 44 px. – SKJERM
11. [e] `SudokuScreen.jsx:252-255` – Hardkodet `rgba(230,211,168,…)`: valgt rute og rad/kolonne er nesten usynlig i lys modus. Fiks: `--color-info-bg` + 2 px `--color-info`-kant (som Kryssord). – SKJERM
12. [d] `SudokuScreen.jsx:140` «Velg tallrekke og vanskelighetsgrad. Skriv tallene på fransk.» → «Velg tall og nivå.» L. 301 «Skriv et tall (1–9) på fransk:» → `instruction("sudokuNumbers")` («Fyll inn tallene på fransk.»). L. 331 «Ny puzzle» → «Nytt brett». L. 187 «Lett/Middels/Avansert» kolliderer med nivåknappene «Lett/Middels/Vanskelig»: kall det noe annet eller fjern (sistnevnte: spør Peter). – SKJERM
13. [b] `styles/spill-b.css` – l. 49 og 76: hint og aktivt hint har linjehøyde 1,3 → `var(--ex-line)`. L. 39: rutenummer 11 px → 13 px. L. 84: skrevne ord i store bokstaver med sperring → fjern `text-transform` og `letter-spacing`. – SKJERM
14. [b] `OrdstokkenScreen.jsx:194` – Uttalen er 13 px kursiv → `--ex-small-size`, ikke kursiv (bruk `Phonetic`). L. 175: poeng 13 px → `--ex-small-size`. L. 217: plassholder i kursiv → rett. – SKJERM
15. [e] `KategorisorteringScreen.jsx:163-171` – Riktig/feil på kategoriknappene vises bare med farge og bevegelse (`FeedbackBox` over har ikon). Fiks: `FeedbackIcon` i knappen, som Tidspress l. 118. – SKJERM
16. [f] `KategorisorteringScreen.jsx:163` – `fb-anim-*` legges på uten å sjekke animasjonsbryteren. Fiks: `effectPrefs().animation`. – SKJERM
17. [f] `SudokuScreen.jsx:209-210,270,279,310,328`, `OrdstokkenScreen.jsx:178-184,214`, `frame/ResultScreen.jsx:12` – risting, «pop» og feiring ignorerer animasjonsbryteren (redusert bevegelse dekkes av CSS). `KryssordScreen.jsx:84`: myk rulling i JS uansett innstilling. Fiks én gang: `data-effects="off"` på `<html>` + CSS-regel i `design-system.css`; Kryssord bruker `behavior: "auto"` da. – RAMME
18. [b] `design-system.css:766` – `.ex-option` har linjehøyde 1,3 (svarknapper i Tidspress og Kategorisortering, også øvelser) → 1,4. – RAMME
19. [a] `TidspressScreen.jsx:105-122` – Franske/tyske svarvalg kan ikke høres; trykk = svar. Lyd under runden er avklart nei ved feil (beslutning 25). Mulig: liste med ordene du bommet på, med `SpeakableWord`, på resultatskjermen (l. 160-167). – SKJERM, LÆRINGSMÅTE: needs Peter
20. [d] `OrdstokkenScreen.jsx:141` «Trenger flere gloser. Øv mer gloser for å låse opp Ordstokken.» → `NotEnoughWords` med «Du trenger minst 3 ord. Du har X.» (sier hvor mange). – SKJERM
21. [d] `SudokuScreen.jsx:309` – Plassholderen er et tilfeldig tallord (`Math.random` ved hver tegning): skifter og kan leses som fasit for ruta. Fiks: «Skriv tallet…». – SKJERM
22. [b] `components/BottomNav.jsx:76-77` – Menytekst 12–14 px (vises på alle spillskjermene) → minst 15 px. – RAMME (delt)

#### Kan vurderes (alle LÆRINGSMÅTE: needs Peter)
- Ordstokken: «Hør ordet»-knapp før svar (hjelp til staving; i dag bare etter svar).
- Memory-resultat: liste over rundens ord med lyd.
- Sudoku: trykk på et tall i brettet leser tallordet (røper svaret når fasiten er skjult).

#### I orden
- Ordstokken og Kryssord: riktig svar kan høres etter svar. Kategorisortering: spørreordet kan høres.
- Ingen hardkodet skriftfamilie; inndatafelt og svarknapper bruker `--font-body`.
- Norske, enkle meldinger for tom bank (Memory, Tidspress, Kategorisortering, Kryssord).

---

### Vedlegg E. Hjem, Øv og skall

#### Funn (sortert etter nytte)

1. [c] `design-system.css:298-304` (delt). Ingen regel lar `button`, `input`, `select`, `textarea` arve skrift. Knapper uten egen `fontFamily` får systemskrift, også med Lexend på: «Dagens øvelse»-kortene (`screens/HomeScreen.jsx:1372`), lærerhilsenen (`:1251`), «Endre →» (`:653`), lærernavnene (`screens/OnboardingScreen.jsx:102,122`). Knapper arver heller ikke bokstav- og ordavstand eller linjehøyde fra lesevisningen. Fiks: `button,input,select,textarea{font-family:inherit;letter-spacing:inherit;word-spacing:inherit}`. RAMME

2. [b] `design-system.css:11-19, 510-520, 739-746` (delt). Lesevisning forstørrer bare `--ex-*`. `--font-size-*` og faste px vokser ikke, så Hjem, Øv, profil og meny blir ikke større. `--font-size-sm` er 13px og brukes til mye hjelpetekst. Fiks: sett `--font-size-sm` til 15px og `--font-size-base` til 16px, og øk begge i `[data-reading="easy"]`. Bytt faste px til tokens (punkt 9). RAMME

3. [g, d] Meldingen vises ikke der man trykker. `screens/HomeScreen.jsx:1472-1476` legger `noWordsMsg` nederst på Hjem, utenfor skjermen. `App.jsx:446-451, 482, 507` fjerner den etter 3 sekunder. «Ingen ord i ordbanken ennå.» blir derfor borte uten å bli lest. Fiks: felles fast melding over menyen (som `screens/OvelserScreen.jsx:137`), som står til man trykker den bort. RAMME

4. [b] `components/GroupPicker.jsx:17, 32` med `screens/OvelserScreen.jsx:69,74`. Feil: grammatikktemaene har `title`, ikke `label` (`constants.js:722`, `languages/de-ch.js:67`). Gruppevalget for grammatikk viser rader uten navn (bare «7 ord»), og valgt gruppe vises som «Gruppe». Fiks: `g.label || g.title`, eller send `label: t.title` fra OvelserScreen. SKJERM (OvelserScreen er delt)

5. [e] `components/OrdmesterTeller.jsx:126, 134, 152, 222, 237, 268`. Beige `rgba(230,211,168,…)` på hvitt i lys modus (ca. 1,3:1). Midttall, tall i grafen, spor og prikker er nesten usynlige. Fiks: bruk `--text-subtle`, `--track` og `--cream`. SKJERM

6. [e] `screens/HomeScreen.jsx:653, 686` (#5a9af0, 2,4:1), `:396-401, 404` (#fbbf24 1,4:1, #34d399 1,6:1, #818cf8 2,5:1), `:495, 515, 529, 538` (#00b894 2,5:1, #FF8C42 2,3:1, #f59e0b 1,8:1), `constants.js:1124-1131` (MASTERY_COLORS 2,1–3,6:1 på 10–11px). Fiks: bruk tokens som tåler lys og mørk (`--accent`, `--text`, `--fb-*`). La fargen ligge i prikk eller strek, ikke i teksten. SKJERM (delt)

7. [a] `screens/HomeScreen.jsx:541-545` «Svar i dag»: det franske/tyske ordet (`:543`) kan ikke høres. Det kuttes også med «…». Fiks: `SpeakableWord`, og la ordet brytes over to linjer. SKJERM (delt)

8. [f] Bryteren «Animasjon» stopper bare `FeedbackBox`. Den stopper ikke konfetti og uendelig pokal-, stjerne- og glødanimasjon (`screens/HomeScreen.jsx:870-1003`), `celebrate` (`components/frame/ResultScreen.jsx:12`), hjertet som vugger (`components/StreakTaptModal.jsx:47`), tallet som teller opp (`components/OrdmesterTeller.jsx:194-205`) eller lærerens «pusting» (`components/Tutor/Tutor.jsx:495-521`). Fiks: sett `data-fx="off"` på `<html>` når bryteren er av, lag CSS-blokk lik redusert bevegelse (`design-system.css:522`), og bruk samme sjekk i JS. Vis ikke konfetti da. RAMME

9. [b] Liten tekst (8–13px). Aktivitet `screens/HomeScreen.jsx:405, 427-457` (8–11px). «Svar i dag» `:494, 544, 550`. Mål-arkene `:233, 246-251, 314, 324-331`. Søketreff `:1344, 1351`. Profilark `:639-822` (13px). OrdmesterTeller `:119-163` (SVG 7–8px), `:217, 222, 232, 249`. Meny `components/BottomNav.jsx:77` (12px). Gruppevalg `components/GroupPicker.jsx:18, 38-40` (10–12px). Onboarding `:72-131` (10–13px). Tour `components/habit/TourCountdown.jsx:38-44` (13px). Feil-knapp `components/ErrorBoundary.jsx:54` (12px). Fiks: minst 15px hjelpetekst og 16px brødtekst, via tokens. SKJERM

10. [b] Store bokstaver med sperring: `screens/HomeScreen.jsx:405, 612, 650-817, 1211, 1418, 1452`, `components/OrdmesterTeller.jsx:119, 217, 232, 254`, `components/GroupPicker.jsx:10, 38`, `screens/OnboardingScreen.jsx:72-117`, `components/StreakTaptModal.jsx:51`, `design-system.css:541-545` (`.home-label`, slått av bare i lesevisning). Noen er skrevet med store bokstaver i koden («LÆREREN DIN», «PÅMINNELSER», «HUN», «HAN»). Fiks: vanlig skrift i én felles overskriftsklasse, uten `uppercase` og sperring. RAMME

11. [g] `hooks/usePushSubscription.js:41-64` viser teknisk tekst i profilen: «Serveren mangler VAPID-nøklene (Worker-secrets).», «Push-tjenesten avviste varselet…», «(kode 410)», «(500)». Fiks: «Varselet virker ikke nå.» eller «Slå påminnelser av og på igjen.» Ingen koder. SKJERM

12. [d, c] `screens/HomeScreen.jsx:700-703, 856, 840-844`. «Lesevennlig tekst» virker først etter «Lagre profil», og ligger langt nede. «Dysleksi-tilpasning» er en egen bryter med nesten samme formål. Fiks: flytt begge øverst i samme boks «Lesing», og vis lesevisningen med en gang bryteren trykkes (angre ved «Forkast»). Ikke slå bryterne sammen uten Peters ja. SKJERM (delt)

13. [a, d] Norsk og fremmedspråk blandes. `screens/HomeScreen.jsx:1213` («Bonjour, Peter»), `:1216` (datoen på fransk eller tysk, `languages/fr.js:102`), `:1281` («Bonjour, Peter — har du tid til dagens gloser?»), `:1301` («Bonjour, igjen.»). Ingenting kan høres. Fiks: gjør hilsenen i overskriften til `SpeakableWord`, skriv datoen på norsk, og la lærerboblen være bare norsk: «Klar for dagens gloser?» SKJERM (delt)

14. [a] `components/OrdmesterTeller.jsx:255` «✦ Alle mål nådd — Bon voyage! ✦». Fransk også i tysk, i store bokstaver, uten lyd. Fiks: «Alle mål er nådd!» SKJERM

15. [g] `screens/HomeScreen.jsx:1053-1056, 1315-1322`. Søket krever riktige aksenter («ecart» finner ikke «écart»). Autokorrektur er på. Teksten lover søk på «tema», men det finnes ikke. Fiks: fjern aksenter før sammenligning, sett `autoCorrect="off" autoCapitalize="off" spellCheck={false}`, skriv «Søk på ord…». SKJERM (delt)

16. [b] `design-system.css:298-304` mangler `line-height`, så utenfor lesevisning er den ca. 1,2. `.ex-option` har 1,3 (`:766`), `.ex-card-sub` 1,35 (`:619`), `screens/HomeScreen.jsx:247` 1,3. Fiks: `body{line-height:1.5}` og minst 1,4 i klassene. Sjekk menyer og kort etterpå. RAMME

17. [b, e] `design-system.css:78, 208-211, 253-256`. Linjert papir (fransk) og rutenett (tysk) går bak teksten. Fiks: i `[data-reading="easy"]` settes `--app-bg: var(--color-bg)`. RAMME

18. [b] `components/frame/ExerciseFrame.jsx:17-19` og `GameShell.jsx:19-21`. Tittelen kuttes med «…». Med Lexend 19px får «Oversett grammatikken» trolig ikke plass. GameShell har fast 19px. Fiks: tillat to linjer og bruk `--ex-instruction-size`. RAMME

19. [e] `screens/OnboardingScreen.jsx:83-105, 124-138`. Hvite kanter og flater er usynlige i lys modus. Valgt lærer vises bare med blåfarge. Hvit tekst på #5a9af0 er 2,9:1. Fiks: `--border`, `--surface`, `--accent`, og hake på valgt navn. Rett også «eftertenksom» til «ettertenksom» (`:20`). SKJERM

20. [e] `screens/HomeScreen.jsx:686, 768, 784, 797, 809, 822`. Valgt verdi vises bare med svak farge. Avslått bryter (`:654-836`) er nesten usynlig i lys modus. Fiks: felles valgknapp (`.ex-option` med `aria-pressed`, tydelig kant og hake) og felles bryter med synlig kant. SKJERM (delt)

21. [d, f, b] `components/StreakTaptModal.jsx:40-81`. Fullskjerm med vuggende hjerte, ordet «streak» i store bokstaver, «Øyeblikket er over.» og «Alle mestere har brutt en streak. Det som skiller dem er at de startet igjen.» Fiks: «Rekken på N dager er brutt. Start igjen i dag.» Ingen loop-animasjon. SKJERM

22. [f, b] `screens/HomeScreen.jsx:912-999`. Konfetti dekker skjermen i ca. 5 sekunder. «Trykk for å lukke» er 11px og 2,6:1. Fiks: 16px og minst 4,5:1. Se punkt 8. SKJERM (delt)

23. [d] `exercises.jsx` (delt) og `habit/recommend.js`. Forslag: «AI-lager setninger fra ordbanken» (`:30`) til «Setninger laget av AI». «AI-lager flervalg, begge retninger» (`:31`) til «Flervalg laget av AI». «Lær og test hele paradigmet» (`:27`) til «Alle formene av et verb». «Ord du kan godt — vedlikehold og mestre» (`:18`) til «Ord du kan godt». «Ord du kjenner litt, men ikke behersker» (`:17`) til «Ord du kan litt». «Hold reglene varme» (`recommend.js:30`) til «Repeter reglene». SKJERM (delt)

24. [b] `design-system.css:617-619, 655-660` (delt). Nivåkortene er tre i bredden (ca. 103px) med «Øv: Kjennskap – Bekjent» og lang undertekst på 13px over foto. Fiks: undertekst 15px, og vis nivåkortene to i bredden eller uten undertekst. RAMME

25. [d] `components/ExitDialog.jsx:7`, `components/frame/instructions.js:96-102`. Teksten i «avslutte appen»-dialogen er ny hver gang («Sikker? Du var så nær fremgang!»). Fiks: alltid «Vil du avslutte appen?». RAMME

26. [g, d] `App.jsx:899-900` (delt). «Ingen internettforbindelse — Claude er ikke tilgjengelig», 13px sperret. Fiks: «Du har ikke nett.», 15px uten sperring. SKJERM

27. [g] `screens/HomeScreen.jsx:602`. Systemvindu: «Gjenopprette 57 lagrede verdier? Dette overskriver nåværende ord og fremgang.» Fiks: `ExitConfirm` med «Hente tilbake kopien?» / «Ordene du har nå, blir byttet ut.» SKJERM (delt)

28. [e] `screens/HomeScreen.jsx:452-457`. Aktivitetsgrafen skiller typer bare med farge. «Rettelse» mangler i forklaringen. Fiks: vis antall per type som tekst når man trykker en dag, og legg til «Rettelse». SKJERM (delt)

29. [g] `components/ThemeToggle.jsx:33`. Engelsk skjermlesertekst «Switch to light mode». Fiks: «Bytt til lys modus» / «Bytt til mørk modus». SKJERM

30. [b, d] `App.jsx:949-962` (delt). «Alle temaer fullført» bruker egen topplinje, 14px, sperret og kursiv tekst. Fiks: `ExerciseFrame` + `EmptyState`. SKJERM

31. [a] `components/frame/ExerciseFrame.jsx:131-137` (`ChoiceGrid`). Fremmedspråklige svarvalg kan ikke høres før man svarer. **LÆRINGSMÅTE: needs Peter.** Forslag hvis ja: egen liten høyttaler per valg, av som standard. RAMME
