# Spec: nye spill (Lyttejakt, Galgespill, Hør tallet, Tour-spurt)

Økt: `spill`. Dato: 2026-12-13. Status: **valgt av Peter** (beslutning 12): disse fire bygges. Byggingen starter når spillskallet fra `grunnmur` er flettet inn i `gjennomgang`.

**Peters valg (beslutninger.md nr. 10–12):** Galgespill-figur = **syklist**. Standardvalgene i specen er godkjent: knapper låst til ordet er spilt, 10-ords- og 60 s-modus, rekka slutter ved første tapte ord.
Bakgrunn: `spillforslag.md` (nr. 1, 2 og 3). Peter likte både lyttespill og galgespill.

## Felles for alle spillene

**Problem.** Spill-raden har ingen lyttespill og ikke noe stavespill med støtte (Kryssord er krevende). Peters hovedmål er å forstå fransk Tour de France-kommentar i juli 2027, og han har dysleksi. Han trenger korte, morsomme runder som trener **lyd → skrift** og **staving bokstav for bokstav**, uten fritekst.

**Bygger på (fra `grunnmur`):** spillhode, tynn fremdriftslinje, rett/feil-stil (farge + ikon + animasjon + lyd + vibrasjon, bryter i innstillinger), start- og resultatskjerm, highscore-hook (`useGameRecord(gameId)` el.l.), `SpeakableWord`, standardformuleringer, tom-bank-melding. Spillene skal **ikke** lage egne varianter av disse.

**Felles krav (gjelder alle, P0):**
- Ord fra ordbanken: `gloseWords` (gruppefiltrert, som i dag), svake/forfalne ord først (samme logikk som `selectExerciseWords`).
- Egen rekord per spill og per språk. **Ingen ordpoeng**: spillene endrer ikke `points` på ord. De kan kalle `logGameSession` og `logDailyAnswer("vocab")` som andre spill.
- Fransk og de-CH helt likt. Språkspesifikke ting (TTS-stemme, bokstavsett, artikler) hentes fra språkfilen. Ingen hardkodet «fransk». Tysk: alltid «ss», aldri «ß».
- Lys og mørk modus med målt kontrast (≥ 4,5:1 for tekst).
- Store trykkflater (≥ 44 px), mobil først (Android, 375 px bredde).
- Lyd fra spillet dempes mens TTS snakker.
- Ingen AI-kall. Virker offline (TTS er nettleserens).
- Ingen nye lagringsnøkler utenom rekorden via felles hook.
- Test: vitest for ordutvalg, distraktorer/bokstavlogikk og poeng, på både `fr` og `de-CH`.

**Fra brukervennlighetstesten (`brukervennlighet-spill.md`), P0 for alle nye spill:**
- Svarknapper og spillets eget tastatur i nedre halvdel av skjermen (tommel). Ingen tekstfelt som havner under Android-tastaturet.
- Ved feil: vent på «Neste», eller vis riktig svar minst 2,5 s før spillet går videre (60 s-moduser: 1 s, som Tidspress).
- Lange norske tekster vises bare med første betydning (før «/»), minst 15 px.
- Avbryt midt i runden gir spørsmål fra spillskallet med spilltekst («Runden blir ikke lagret.»). Det gjelder også Androids tilbake-knapp.
- Tom eller liten bank gir felles melding med riktig minstekrav, aldri tomt brett med klokke som går.

**Felles ikke-mål:**
- Ingen ordpoeng eller endring av ordenes mestringsnivå (Peters beslutning).
- Ingen mikrofon/uttalevurdering (det er Uttale-området).
- Ingen AI-genererte setninger (holder spillene raske, gratis og offline).
- Ingen flerspiller eller deling.

---

## 1. Lyttejakt

### Problemstilling
Peter forstår ord bedre når han ser dem enn når han hører dem. Lyttedetektiv (Uttale) trener «hør → norsk betydning». Ingenting trener «hør → hvordan skrives det», som er nøkkelen til å kjenne igjen ord i rask TdF-kommentar og til å koble lyd og skrift ved dysleksi.

### Mål
1. Peter kan spille en hel runde uten å lese mer enn 4 korte ord per skjerm.
2. Etter feil ser og hører han alltid riktig ord før neste runde.
3. En runde tar 1–3 minutter.
4. Rekorden gir grunn til å spille igjen (målt: spilles minst 2 ganger samme uke i de første ukene).

### Ikke-mål
- Ikke norsk betydning som svar (det gjør Lyttedetektiv).
- Ikke setninger, bare enkeltord (A1/A2, rask runde).
- Ikke skriving av svaret (det er Galgespill/Kryssord).

### Slik spilles det
1. Startskjerm: tittel, én setning («Hør ordet og trykk riktig skrivemåte.»), rekord, valg **10 ord** eller **60 sekunder**, Start.
2. Ordet leses opp automatisk. Stor avspillingsknapp (hør igjen) og sakte-knapp.
3. Fire knapper med skrevne fremmedord: riktig ord + 3 som ligner (lik start, lik lengde, eller samme vanskelige bokstavgruppe).
4. Riktig: grønn + hake + lyd/vibrasjon, videre etter kort pause.
   Feil: rød + kryss på valgt knapp, riktig knapp blir grønn, ordet leses opp igjen og norsk betydning vises under. Peter trykker **Neste**.
   - 10 ord-modus: prøv igjen én gang, så vises riktig svar (felles regel).
   - 60 sek-modus: ingen prøv-igjen (tidsspill), men riktig svar vises 1 s før neste.
5. Resultat: riktige, feil, rekord / «Ny rekord!», liste over ord som ble feil (trykk for lyd).

### Brukerhistorier
- Som Peter vil jeg høre et ord og velge riktig skrivemåte, så jeg lærer å koble lyd og skrift.
- Som Peter vil jeg kunne høre ordet igjen og sakte, så jeg ikke stresses av rask uttale.
- Som Peter vil jeg se og høre riktig ord når jeg tar feil, så feilen blir læring.
- Som Peter vil jeg se ordene jeg bommet på til slutt, så jeg vet hva jeg skal øve på.
- Som Peter med få ord i ordbanken vil jeg få en tydelig melding i stedet for et tomt spill.

### Krav

**P0**
| Krav | Akseptkriterier |
|---|---|
| Ordutvalg | Minst 6 ord i banken, ellers felles tom-bank-melding. Enkeltord og korte uttrykk (maks 3 ord). Ingen ord gjentas i samme 10-runde. Svake/forfalne ord først. |
| Distraktorer | 3 andre ord fra ordbanken, ikke samme ord, ingen duplikater, ikke samme norske betydning. Velges etter likhet: samme første 2 bokstaver > liten forskjell i lengde > tilfeldig. Hvis banken har < 4 ord egnet: færre knapper, aldri tomme knapper. |
| Lyd | `speak(ord, normal)` ved ny runde; sakte-knapp `speak(ord, 0.5)`. Riktig stemme per språk. Knappene er låst til første avspilling har startet (hindrer gjetting uten å lytte). |
| Rett/feil | Felles rett/feil-stil. Prøv igjen én gang i 10-modus; riktig svar vist etter andre feil og i 60 sek-modus. |
| Fremdrift | Tynn linje: andel av 10 ord, eller gjenstående tid i 60 sek-modus. |
| Rekord | 10-modus: flest riktige på første forsøk (lik score: raskest tid). 60 sek-modus: flest riktige. To rekorder, egen per språk. |
| Resultat | Felles resultatskjerm + liste over bommede ord med trykk-for-lyd. |
| Tekst | Én kort norsk setning per skjerm, fra standardformuleringer. |

**P1**
- Distraktorer fra feilloggen (`fransk-word-errors`): ord Peter ofte blander.
- «Kun TdF-ord»-valg (gruppen `tdf`) for målet.
- Vis uttaleskrift (`p`) under riktig ord etter svar.

**P2 (ta høyde for, ikke bygg)**
- Lyd av korte fraser fra TdF-kommentar («à dix kilomètres de l'arrivée»).
- Lyd fra innspilte stemmer i stedet for TTS.

### Suksessmål
- Ledende (første 2 uker): Peter fullfører ≥ 3 runder; ingen runde avbrytes pga. feil.
- Etterslepende (4–8 uker): rekorden i 10-modus øker; ord som bommes i Lyttejakt forsvinner fra bommelisten over tid.
Måles ved å spørre Peter og se på rekord og `logGameSession` (ingen ny sporing).

### Åpne spørsmål
| Spørsmål | Hvem | Blokkerer? |
|---|---|---|
| Skal knappene låses til ordet er spilt? (forhindrer gjetting, men kan føles tregt) | Peter | Nei (standard: ja) |
| Både 10-ord og 60 sek, eller bare én modus i første versjon? | Peter | Nei (standard: begge) |
| Hvor godt fungerer nettleserens de-CH-stemme på Peters Android? | utvikling (test på enhet) | Nei |

---

## 2. Galgespill

### Problemstilling
Peter trener bevisst staving ved å skrive av ord (dysleksi). Kryssord krever at hele ord skrives fritt i et lite rutenett; det er tungt. Et spill der man gjetter **én bokstav av gangen** gir staving med mindre belastning, og Peter har sagt han liker galgespill.

### Mål
1. Peter kan løse et ord uten å skrive fritekst, bare trykke bokstaver.
2. Hvert ord avsluttes med at hele ordet vises og leses opp (riktig skrivemåte sees og høres).
3. Ingen skremmende eller dyster grafikk: galgen erstattes av et nøytralt bilde.
4. Rekord motiverer til flere ord på rad.

### Ikke-mål
- Ikke hele setninger.
- Ikke tidsgrense (stress hjelper ikke staving; rekord er antall på rad).
- Ikke aksenter som egen vanskelighet i første versjon (se P0 under).

### Slik spilles det
1. Startskjerm: tittel, én setning («Gjett ordet, én bokstav av gangen.»), rekord, Start.
2. Norsk ord vises som hint. Fremmedordet vises som streker (`_ _ _ _ _`). Mellomrom, bindestrek og apostrof vises fra start.
3. Stort skjermtastatur (bokstavsett fra språkfilen). Trykket bokstav blir grønn (finnes) eller rød (finnes ikke) og kan ikke trykkes igjen.
4. 7 liv, vist som en **syklist som går tom for energi** (Peters valg). Bildet endres trinnvis.
5. Etter 3 feil kan Peter trykke **Hør ordet** (hjelp, koster ikke liv).
6. Løst: hele ordet blir grønt, leses opp, neste ord. Tapt: hele ordet vises (manglende bokstaver markert), leses opp, rekken slutter.
7. Resultat: antall ord løst på rad, rekord / «Ny rekord!», ordene i rekken med trykk-for-lyd.

### Brukerhistorier
- Som Peter vil jeg gjette bokstaver i stedet for å skrive ordet, så stavingen blir lettere.
- Som Peter vil jeg alltid se og høre hele ordet til slutt, så jeg lærer riktig skrivemåte.
- Som Peter vil jeg kunne be om å høre ordet når jeg står fast, så jeg kommer videre.
- Som Peter vil jeg ikke måtte skrive aksenter, så aksenter ikke stopper meg.
- Som Peter vil jeg se hvor mange ord jeg klarte på rad, så jeg vil prøve å slå rekorden.

### Krav

**P0**
| Krav | Akseptkriterier |
|---|---|
| Ordutvalg | Ord fra ordbanken, 3–10 bokstaver uten artikkel (samme filter som Kryssord/Ordstokken: artikkelregler per språk). Uttrykk med mellomrom/bindestrek/apostrof tillatt, disse tegnene vises fra start. Minst 5 egnede ord, ellers tom-bank-melding. Svake/forfalne ord først, ingen gjentakelse i samme rekke. |
| Bokstavsett | Fra språkfilen. Fransk: a–z. Aksentbokstaver (é è ê à â ç î ô û ù ë ï ü œ) løses ved grunnbokstav: trykk «e» fyller alle e/é/è/ê/ë. de-CH: a–z + ä ö ü som egne taster (de er egne bokstaver i tysk). **Ingen ß.** |
| Visning | Riktig skrivemåte med aksenter vises når bokstaven er funnet. Store bokstaver (≥ 28 px), god luft mellom strekene. |
| Liv | 7 liv. Bildet endres trinnvis. Ingen galge eller person i fare. |
| Hjelp | «Hør ordet» blir tilgjengelig etter 3 feil, koster ikke liv. |
| Rett/feil | Felles stil per bokstav (grønn/rød + ikon + lyd/vibrasjon). Ord løst: grønt + opplesing. Ord tapt: riktig ord vises + opplesing. (Prøv-igjen-regelen gjelder ikke enkeltbokstaver; spillet er selve gjentakelsen.) |
| Fremdrift | Tynn linje for liv brukt i ordet; teller «Ord på rad: 3». |
| Rekord | Flest ord løst på rad, egen per språk. |
| Resultat | Felles resultatskjerm + ordene i rekken med trykk-for-lyd. |

**P1**
- Vis artikkel (le/la, der/die/das) som ekstra hint for substantiv.
- «Rolig modus» uten at rekken slutter ved tapt ord.
- Valgfri aksenttrening for fransk (aksenter som egne taster).

**P2**
- Vanskelighetsgrader (færre liv, lengre ord).
- Bruke feilloggen til å velge ord Peter ofte staver feil.

### Suksessmål
- Ledende: Peter løser ≥ 60 % av ordene i første uke; ingen klager på tastaturet (trykkflate/plass).
- Etterslepende: rekord (ord på rad) øker over 4–8 uker.

### Åpne spørsmål
| Spørsmål | Hvem | Blokkerer? |
|---|---|---|
| ~~Bilde for liv~~ | Peter | **Avklart: syklist** |
| Skal rekken slutte ved første tapte ord, eller telle «løst av 10»? | Peter | Nei (standard: rekke) |
| Passer et fullt tastatur (26–29 taster) på 375 px med ≥ 44 px høyde? Trolig 3 rader à 9–10 taster, ca. 34 px brede. | design/`grunnmur` | Nei, avklares i skisse |

---

## 3. Hør tallet

### Problemstilling
TdF-kommentar er full av tall: kilometer til mål, minutter og sekunder i tidsforskjell, etappenummer, plasseringer. Tallsudoku trener å **skrive** tallord. Ingenting trener å **høre** tall i fart, og det er dette Peter trenger i juli 2027.

### Mål
1. Peter kan høre et tall og taste det uten å lese noe tallord.
2. Nivåene følger Tallsudoku, så det han skriver der kan han høre her.
3. Et eget TdF-nivå med tall slik de brukes i sykkelkommentar.

### Ikke-mål
- Ikke skriving av tallord (det gjør Tallsudoku).
- Ikke hele setninger fra kommentar (P2).
- Ikke regnestykker.

### Slik spilles det
1. Startskjerm: én setning («Hør tallet og tast det inn.»), valg av nivå, valg **10 tall** eller **60 sekunder**, rekord for valgt nivå og modus, Start.
2. Tallet leses opp automatisk. Knapper for å høre igjen og høre sakte. Tastaturet er låst til første avspilling har startet (samme standard som Lyttejakt).
3. Stort talltastatur (0–9, slett, OK). Svaret vises i store sifre mens Peter taster.
4. Riktig: grønn + hake + lyd/vibrasjon. Feil: rød + kryss, riktig tall vises med tallordet under (når det finnes i `numberRanges`), og tallet leses opp igjen.
   - 10-tall-modus: Peter trykker **Neste** etter feil. Ingen prøv-igjen: tastatur-svar er flervalg-aktig gjetting, og beslutning 4 begrenser prøv-igjen til skrevne svar.
   - 60 s-modus: riktig svar vises 1 s, så neste.
5. Resultat: riktige, feil, rekord / «Ny rekord!», liste over tall som ble feil (trykk for lyd).

### Krav (P0)
| Krav | Akseptkriterier |
|---|---|
| Nivåer | De 12 Tallsudoku-rekkene fra `numberRanges` i språkfilen (1–9 … 100–900), pluss «TdF-tall». Ingen ny tallordliste i skjermen. |
| TdF-tall | Tall trekkes fra faste maler i språkfilen (felt f.eks. `tourNumbers`): etappe 1–21, plassering 1–180, km til mål 1–250, tidsforskjell i sekunder 1–59 og minutter 1–20. Opplest med enhet («à douze kilomètres», «zwölf Kilometer»), svaret er bare tallet. Malene er korte og ligger per språk. |
| Opplesing | Tallet sendes som sifre til TTS med språkets stemme (nettleseren leser «97» som «quatre-vingt-dix-sept» / «siebenundneunzig»). Testes på Peters Android for begge språk før bygging er ferdig. |
| Rekord | Per nivå og modus, egen per språk. 10-modus: flest riktige (lik score: raskest tid). 60 s: flest riktige. Ingen ordpoeng. |
| Fremdrift | Tynn linje: andel av 10, eller gjenstående tid. |
| Tom bank | Ikke relevant. Spillet trenger ikke ordbanken. |

**P1:** tallord-visning for alle tall (krever tall-til-ord-funksjon per språk); nivå «blandet» som trekker fra alle rekkene Peter har spilt i Tallsudoku.
**P2:** korte innspilte kommentarsnutter med tall i.

### Åpne spørsmål
| Spørsmål | Hvem | Blokkerer? |
|---|---|---|
| Leser Android-stemmen tall riktig på de-CH (sveitsiske tall er like de tyske)? | utvikling, test på enhet | Nei |
| Maler for TdF-tall: ligger i språkfilen (delt fil, hovedøktens kø). | hovedøkt | Ja, før TdF-nivået |

**Kost:** S. Bygges etter Lyttejakt (gjenbruker lyd- og avspillingsknapp).

---

## 4. Tour-spurt

### Problemstilling
Peter har et klart mål (TdF juli 2027) og 42 TdF-ord i banken, men ingen øvelse knytter ordene og tallene til selve rittet på en morsom måte. En etappe med fremdrift gir en tydelig fortelling: hvert riktig svar er meter fremover.

### Mål
1. Én etappe tar 3–5 minutter og blander de ferdighetene Peter trenger på TdF: høre ord, kjenne igjen ord, høre tall.
2. TdF-ord kommer først, så andre ord fra banken.
3. Peter konkurrerer mot sin egen beste tid (spøkelsesrytter), ikke mot andre.

### Ikke-mål
- Ingen ny oppgavetype. Tour-spurt bruker oppgavene fra Lyttejakt, Hør tallet og vanlig flervalg.
- Ingen ekte løypedata, kart eller ekte ryttere.
- Ingen skriving av fritekst (holder tempo og dysleksi-vennlighet).

### Slik spilles det
1. Startskjerm: «Svar riktig for å komme fram til mål.», beste etappetid, valg **Etappe** (på tid) eller **Rolig etappe** (uten tid), Start.
2. Øverst: en enkel løypestripe med rytteren din og spøkelsesrytteren (din beste tid). Under: én oppgave av gangen.
3. Etappen har 15 oppgaver, blandet:
   - Lyttejakt-oppgave: hør ord, velg riktig skrivemåte (4 valg).
   - Flervalg fremmed → norsk (4 valg).
   - Hør tallet med TdF-tall (talltastatur).
4. Riktig: rytteren rykker fram én post, grønn + hake + lyd/vibrasjon. Feil: rød + kryss, riktig svar vises 1,5 s, rytteren mister fart (+5 s straff på etappetiden). Ingen prøv-igjen (flervalg/tempo).
5. Mål: etappetid = brukt tid + straff. «Ny rekord!» hvis den slår beste tid. Liste over feil med trykk-for-lyd.

### Krav (P0)
| Krav | Akseptkriterier |
|---|---|
| Ordutvalg | TdF-ord (`goal === "tdf"`) først, svake/forfalne først innen gruppen, så resten av banken. Bruker hele ordbanken uavhengig av valgt gruppe (TdF er poenget). Det krever at `App.jsx` sender `words` i tillegg til `gloseWords`: delt fil, hovedøktens kø. |
| Oppgavemiks | 15 oppgaver: ca. 6 lytte, 6 flervalg, 3 tall. Ingen ord to ganger i én etappe. Ingen tall-oppgave hvis `tourNumbers` mangler for språket (da flere ordoppgaver). |
| Minstekrav | Minst 8 ord i banken, ellers felles tom-bank-melding. Under 8 TdF-ord: fyll med andre ord uten melding. |
| Tid | «Etappe»: klokke går, straff ved feil, rekord = laveste etappetid. «Rolig etappe»: ingen klokke, ingen spøkelse, ingen rekord. |
| Spøkelsesrytter | Viser posisjonen rytteren hadde på samme tidspunkt i beste etappe (lagres som én liste med 15 passeringstider sammen med rekorden via felles hook). |
| Rekord | Laveste etappetid, egen per språk. Ingen ordpoeng. |
| Gjenbruk | Oppgavekomponentene fra Lyttejakt og Hør tallet gjenbrukes, ikke kopieres. |
| Lys/mørk | Løypestripen og rytterne bruker tokens, målt kontrast. Rytteren er samme figur som i Galgespill (syklist, Peters valg). |

**P1:** etappetyper (flat, fjell = flere tall-oppgaver, tempo = kortere); kommentarlyd «Allez !» / «Hopp!» ved rekord.
**P2:** «Tour 2027»: 21 etapper som låses opp én etter én fram mot juli.

### Åpne spørsmål
| Spørsmål | Hvem | Blokkerer? |
|---|---|---|
| Straff 5 s per feil og 15 oppgaver: riktig balanse? Justeres etter test. | Peter | Nei (standard som over) |
| Bruke hele banken i stedet for valgt gruppe er et unntak fra hvordan spill henter ord i dag. OK? | hovedøkt | Nei (standard: hele banken, TdF først) |

**Kost:** M. Bygges sist av de fire, etter Lyttejakt og Hør tallet.

## Tidslinje og avhengigheter
1. `grunnmur` fletter spillskall, highscore-hook, rett/feil-stil og `SpeakableWord` inn i `gjennomgang`.
2. Hovedøkt legger inn delte endringer: registrering av de fire spillene i `exercises.jsx` (rad `games`) og `App.jsx`; `tourNumbers` i språkfilene; `words` til Tour-spurt.
3. Bygg som barneøkter under `spill` (Sonnet medium, egne worktrees), i denne rekkefølgen:
   - Lyttejakt (S) og Galgespill (S–M) parallelt.
   - Hør tallet (S) etter Lyttejakt (gjenbruker lydknapp og oppgaveflyt).
   - Tour-spurt (M) til slutt (gjenbruker Lyttejakt- og Hør tallet-oppgavene og syklisten fra Galgespill).
4. Hvert spill: tester for `fr` og `de-CH`, lys/mørk-skjermbilder (mobil), test med Peters testbank (lokal, ikke i git) inkl. tom og liten bank, `npm test`/`lint`/`build` grønne.
