# Tellere og belastning

Laget 21. desember 2026. Gren: `claude/wonderful-booth-1448b5`. Ikke flettet til `main`.

Tre deler:

- **A.** Hva teller hvor? Tabell og funn.
- **B.** Hva er rettet nå? Fire tellefeil, alle med test.
- **C.** Tåler planen 200 dager? Simulering med appens egen kode.

Alt som endrer hva som teller mot streak, dagsmål eller poeng, står som **forslag med ja/nei**. Ingenting av det er gjort.

---

## Kort fortalt

1. **Streaken kunne gå tapt selv om målet var nådd.** Den ble bare skrevet når du var innom Hjem. Rettet.
2. **Mange spill og skriveøvelser teller ikke som «Svar».** En dag med bare slike ser tom ut på Hjem og i widgeten, og gir ikke streak. Det gjelder også Tour-kommentar. Forslag T1.
3. **Seks øvelser gir streak-dag uten at målet er nådd.** Det motsatte hullet. Forslag T4.
4. **Køen av ord som venter på repetisjon vokser hele tiden.** Dagens økt tar inn 5 nye ord, men repeterer bare 10. Etter 200 dager venter 600–800 ord. Økten blir ikke lengre (12–14 minutter), men ordene blir liggende.
5. **Mestrede ord tar plassen i repetisjonen.** De kommer tilbake etter 20–40 *svar*, altså neste dag. Med din ordbank (129 mestrede ord) blir 98–100 % av repetisjonen mestrede ord. Ord du holder på å lære, slipper ikke til.

Punkt 4 og 5 er læringsmåte. Der har jeg bare forslag (S1–S5), prøvd i simuleringen.

---

## A. Hva teller hvor?

### Tellerne

| Teller | Hva den er | Hvor du ser den |
|---|---|---|
| **Svar** | `answers` i aktivitetsloggen | «Svar i dag» på Hjem, dagsmål, streak, widget, ukesøyler |
| **Type** | Glose, Gram., Snakk, Rettelse (følger med hvert svar) | Flisene i Aktivitetshistorikk |
| **Spill** | `games`, egen teller ved siden av Svar | Flisen «Spill» |
| **Setninger** | `sentences` | Setningsmålet i «Svar i dag» |
| **Ordpoeng** | Poeng på ordet (0–20), 20 = mestret | Ordbanken, Ordmester, Beredskap |
| **Repetisjon** | Når ordet skal spørres om igjen | «N gloser klar for repetisjon», Dagens økt |
| **Dagens ord** | Liste over ord du har svart på i dag | «Svar i dag»-arket |
| **Tour-logg** | Svar i Tour-kommentar | Beredskap (lytting), nivå, steget «Hør» i Dagens økt |
| **Streak** | Dag teller når Dagens økt er ferdig **eller** Svar ≥ dagsmål | Hjem, widget |

Widgeten får «Svar i dag», dagsmål, streak og 84 dagers historikk fra appen. Historikken bygger på **Svar**.
Beredskap = 60 % lytting (Tour-loggen) + 40 % mestrede Tour de France-ord.

### Tabellen

✓ = teller. – = teller ikke. «Slutt» = telles først når runden er ferdig.

**Ordforråd**

| Øvelse | Svar | Type | Spill | Setn. | Ordpoeng | Repetisjon | Dagens ord | Merknad |
|---|---|---|---|---|---|---|---|---|
| Dagens fem gloser | ✓ hvert svar | Glose | – | – | ✓ | ✓ | ✓ | |
| Gloseøvelse (også nivåene og «Repetisjon» i Dagens økt) | ✓ hvert svar | Glose | – | – | ✓ | ✓ | ✓ | Forsøk 2 teller (beslutning 14) |
| Ordoversettelse | ✓ hvert svar | Glose | – | – | ✓ | ✓ | ✓ | Forsøk 2 teller |
| Flervalg | ✓ hvert svar | Glose | – | – | ✓ 0,25 | ✓ | ✓ | |
| Dagens rettelse | ✓ hvert svar | Rettelse | – | – | ✓ | ✓ | ✓ | **Gir streak uten mål (T4)** |
| Si ordet | ✓ hvert forsøk | Snakk | – | – | – | – | – | |
| Tøm hodet | **–** | – | ✓ slutt | – | – | – | – | Beslutning 33 fulgt. **Ikke Svar (T1)** |

**Grammatikk**

| Øvelse | Svar | Type | Spill | Setn. | Ordpoeng | Repetisjon | Dagens ord | Merknad |
|---|---|---|---|---|---|---|---|---|
| Daglig grammatikk | ✓ hvert svar | Gram. | – | – | – | – | – | Ordene legges i banken når temaet er ferdig |
| Grammatikkøvelse | ✓ hvert svar | Gram. | – | – | ✓ | ✓ | ✓ | |
| Oversett grammatikken | ✓ hvert svar | Gram. (var Glose, **rettet**) | – | – | ✓ | ✓ | ✓ | |
| Grammatikkflervalg | ✓ hvert svar | Gram. (var Glose, **rettet**) | – | – | ✓ 0,25 | ✓ | ✓ | |
| Artikkeltest | ✓ hvert svar | Gram. | – | – | – | – | – | **Gir streak uten mål (T4)** |
| Bøyingstest | ✓ hvert svar | Gram. | – | – | ✓ | **–** | ✓ | Poeng, men ingen ny repetisjonsdato. **Streak uten mål (T4)** |
| Før, nå eller senere? | ✓ hvert svar | Gram. | – | – | – | – | – | Beslutning 33 fulgt. **Streak uten mål (T4)** |
| Én eller flere? | ✓ hvert svar | Gram. | – | – | – | – | – | Som over |
| Skjedde det eller ikke? | ✓ hvert svar | Gram. | – | – | – | – | – | Som over |
| Bøyningstabellen (test) | ✓ **bare riktige** | Gram. | – | – | – | – | – | **Feil svar teller ikke (T2)** |
| Oversett setningen | ✓ hvert svar | Gram. | – | ✓ riktig | – | – | – | |
| Generert flervalg | ✓ hvert svar | Gram. | – | – | – | – | – | |
| Si setningen! | ✓ hvert forsøk | Snakk | – | ✓ riktig | – | – | – | |
| Grammatikkteori | – | – | – | – | – | – | – | Lesing. Riktig at den ikke teller |

**Skrive**

| Øvelse | Svar | Type | Spill | Setn. | Ordpoeng | Repetisjon | Merknad |
|---|---|---|---|---|---|---|---|
| Ordstokken | **–** | – | ✓ slutt | ✓ riktig | – | – | **Ikke Svar (T1).** Ett *ord* teller som setning (T6) |
| Bygg setningen | **–** | – | ✓ slutt | ✓ riktig | – | – | **Ikke Svar (T1)** |
| Du er kommentatoren | **–** | – | ✓ slutt | ✓ riktig | – | – | Beslutning 33 fulgt. **Ikke Svar (T1)** |
| Lydbiter | **–** | – | ✓ slutt | ✓ riktig | – | – | Som over |
| Min egen setning | **–** | – | ✓ slutt | ✓ riktig | – | – | Som over |

**Spill og lytting**

| Spill | Svar | Type | Spill | Setn. | Ordpoeng | Merknad |
|---|---|---|---|---|---|---|
| Tidspress | **–** | – | ✓ slutt | – | – | **Ikke Svar (T1)** |
| Memory | **–** | – | ✓ slutt | – | – | **Ikke Svar (T1)** |
| Kategorisortering | **–** | – | ✓ slutt | – | – | **Ikke Svar (T1)** |
| Lyttedetektiv | **–** | – | ✓ slutt | – | – | **Ikke Svar (T1)** |
| **Tour-kommentar** | **–** | – | ✓ slutt | – | ✓ 0,25 for ord i setningen | Tour-loggen ✓ hvert svar. **Ikke Svar (T1)** |
| Lyttejakt | ✓ bare riktige, slutt | Glose | ✓ slutt | – | – | **T2, T3** |
| Hør tallet | ✓ bare riktige, slutt | Glose | ✓ slutt | – | – | **T2, T3** |
| Tour-spurt | ✓ bare riktige, slutt | Glose | ✓ slutt | – | – | **T2, T3** |
| Kryssord | ✓ bare riktige, slutt | Glose | ✓ slutt | – | – | **T2, T3** |
| Galgespill | ✓ bare løste ord, slutt | Glose | ✓ slutt | – | – | **T2, T3** |
| Historiediktat | ✓ bare riktige, ved «Sjekk svar» | Glose | ✓ | ✓ per riktig *ord* | – | Dobbelttelling **rettet**. T6 |
| Sudoku | ✓ hvert tall du skriver | Glose | ✓ når løst | – | – | Teller også tall du retter |

**Snakk**

| Øvelse | Svar | Type | Merknad |
|---|---|---|---|
| Snakk fritt (stemme) | ✓ hver tur læreren svarer på | Snakk | |
| Teksthjelp, Spør fritt (chat) | ✓ hver tur læreren svarer på | Snakk | |
| Rollespill | ✓ hver tur | Snakk | |
| Intervju: øv på spørsmål | ✓ hvert forsøk | Snakk | |
| Intervju: simulator | ✓ hver gang du sender | Snakk | Teller før læreren har svart. Liten forskjell fra Snakk fritt |
| Intervju: reparasjonsfraser | ✓ valg + ✓ uttale | Glose + Snakk | To svar per kort |

**Skjermer som leser tellerne**

| Skjerm | Leser | Merknad |
|---|---|---|
| Hjem: «Svar i dag» og dagsmål | Svar | Spill-bare-dager viser 0 |
| Hjem: streak | Svar ≥ mål, eller Dagens økt ferdig | Ble bare skrevet på Hjem. **Rettet** |
| Hjem: «borte i 14 dager»-banner | Svar | En dag med bare spill regnes som borte (T1) |
| Aktivitetshistorikk | Svar, typer, Spill | Søylen viser Svar. Bare når Svar er 0, viser den Spill + Snakk |
| Widget | Svar, mål, streak, Dagens økt | Spill-bare-dager er tomme ruter (T1) |
| Beredskap | Tour-logg + mestrede Tour de France-ord | Bare Tour-kommentar gir lytting. Tour-spurt og Lyttejakt gjør ikke |
| Ordmester (mestret-telleren) | Ordpoeng | Loggen skrives bare når Hjem vises. Ufarlig |

---

### Funn: de fem mistankene

**1. Spill logger bare Spill, ikke Svar. Stemmer.**
11 øvelser og spill teller ikke som Svar: Tidspress, Memory, Kategorisortering, Lyttedetektiv, Tour-kommentar, Tøm hodet, Ordstokken, Bygg setningen, Du er kommentatoren, Lydbiter og Min egen setning.
En dag med bare disse: «Svar i dag» viser 0. Dagsmålet nås ikke. Streaken teller ikke (med mindre Dagens økt er ferdig). Widgeten viser tom rute.
Aktivitetshistorikken viser likevel en søyle (rettet 19. desember).
Det er ujevnt: Lyttejakt, Hør tallet, Tour-spurt, Kryssord, Galgespill, Historiediktat og Sudoku teller *både* som Spill og som Svar.

**2. Øvelser som ikke teller noe. Ingen, bortsett fra Grammatikkteori (lesing).**
Men flere teller bare *riktige* svar: Bøyningstabellen og fem spill. Alle vanlige øvelser teller hvert svar, riktig eller galt.

**3. Telling som skjer først når økten er ferdig. Stemmer for spillene.**
Alle spill og skriveøvelsene skriver «Spill» først på slutten. Går du ut, er det borte.
Lyttejakt, Hør tallet, Tour-spurt, Kryssord og Galgespill skriver også «Svar» først på slutten.
Appen sier «Runden blir ikke lagret» når du går ut (beslutning 23). Så dette er som avtalt. Men svarene du faktisk ga, forsvinner også. Forslag T3.
Vanlige øvelser teller hvert svar med en gang. Der går ingenting tapt.
**Streaken** hadde samme feil på en annen måte. Se B1.

**4. Dobbelttelling ved «prøv igjen». Én feil funnet, rettet.**
Historiediktat talte alle riktige ord på nytt hver gang du trykket «Sjekk svar» etter «Prøv igjen». Se B2.
Ellers er det riktig: «prøv igjen én gang» i skriveøvelser teller som eget svar (beslutning 14).
Si ordet og Si setningen teller hvert forsøk. Det er meningen (rettelsen 19. desember).

**5. Beslutning 33 (nye øvelser: ingen ordpoeng, ingen endring i repetisjon, teller i daglig aktivitet). Fulgt for poeng og repetisjon.**
Ingen av de sju nye øvelsene gir ordpoeng eller endrer repetisjon.
«Teller i daglig aktivitet» er løst på to måter:
- De tre grammatikkøvelsene teller som **Svar** (Gram.).
- De tre skriveøvelsene og Tøm hodet teller bare som **Spill**. De teller ikke mot dagsmål og streak.
Og: de tre grammatikkøvelsene gir streak-dag når runden er ferdig, uansett mål (T4). Det står ikke i beslutningen.

### Andre funn

- **Seks øvelser gir streak-dag uten at målet er nådd:** Artikkeltest, Bøyingstest, Dagens rettelse, Før/nå/senere, Én eller flere, Skjedde det. De skriver streak direkte når runden er ferdig. Regelen ellers er: Dagens økt ferdig eller Svar ≥ dagsmål. Forslag T4.
- **Dagens økt blir «ferdig» også hvis du hopper over alle stegene.** Da teller dagen for streak uten ett svar. Forslag T5.
- **«Setninger» teller også enkeltord:** Ordstokken (ett ord per oppgave) og Historiediktat (ett ord per hull). Forslag T6.
- **Bøyingstest** gir og tar ordpoeng, men flytter ikke repetisjonsdatoen. Alle andre øvelser med poeng gjør begge deler. Ikke endret (læringsmåte).
- **Tour-kommentar** gir 0,25 poeng til ordbank-ord i setningen. For mestrede ord forlenger det pausen. Ikke endret.
- **Widgeten** har 20 som reservemål hvis dagsmål mangler, appen har 40. Kan ikke inntreffe i praksis (profilen har alltid et mål). Ikke endret.
- I utviklingsmodus kan «Dagens ord»-listen få doble linjer (React kjører noe kode to ganger der). Ikke i den ekte appen.

---

## B. Rettet nå

Fire feil. Alle er ren bokføring. Hver har test som feiler uten rettelsen.

**B1. Streaken ble bare skrevet på Hjem.**
Før: Nådde du dagsmålet i en øvelse du startet fra «Øv», og lukket appen derfra, ble dagen ikke skrevet. Neste dag brukte appen ukens fridag, eller streaken røk. Widgeten viste samtidig dagen som ferdig.
Nå: Appen sjekker målet ved hvert skjermbytte og når appen forlates. Regelen er den samme som før.
Test: `src/streak-registration.test.jsx`.

**B2. Historiediktat: «Prøv igjen» talte de samme ordene på nytt.**
Nå: Hver historie teller én gang som spill. Hvert ord teller én gang. Et ord som var galt og blir riktig i neste forsøk, teller da (som beslutning 14).
Test: `src/screens/HistoriediktatScreen.test.jsx`.

**B3. Oversett grammatikken og Grammatikkflervalg ble talt som «Glose».**
Nå: De teller som «Gram.». Antall Svar er uendret.
Test: `src/components/frame/frame.test.jsx`, `src/components/MultipleChoiceOnlyScreen.test.jsx`.

**B4. Bøyingstest la igjen en intern lapp på ordet.**
Svarte du feil på et *mestret* ord, ble en intern beskjed lagret sammen med ordet. Neste øvelse leste den som sin egen og satte en gammel repetisjonsdato.
Nå: Lappen lagres ikke. Poeng og alt annet er som før.
Test: `src/screens/FormExerciseScreen.test.jsx`.

---

## Forslag om telling (ja/nei)

Ingen av disse er gjort. Alle endrer noe du kan merke.

| # | Forslag | Hva du merker | Ja / nei |
|---|---|---|---|
| **T1** | Alle spill og skriveøvelser teller som **Svar** (også Tour-kommentar). «Spill»-flisen beholdes. | Dagsmål og streak blir lettere å nå. Spilldager synes på Hjem og i widgeten. | |
| **T1b** | Bare **Tour-kommentar** teller som Svar (hvis nei til T1). | Lytting, som er hovedmålet, teller mot dagsmålet. | |
| **T2** | Tell **hvert svar**, ikke bare riktige, i Lyttejakt, Hør tallet, Tour-spurt, Kryssord, Galgespill, Historiediktat og Bøyningstabellen. | Litt flere Svar. Samme regel overalt. | |
| **T3** | Tell svarene **underveis** i spill, ikke først på slutten. Rekorden lagres fortsatt bare når runden er ferdig. | Svar går ikke tapt når du går ut midt i. | |
| **T4** | De seks øvelsene (Artikkeltest, Bøyingstest, Dagens rettelse, Før/nå/senere, Én eller flere, Skjedde det) gir **ikke** streak-dag alene. Samme regel som resten. | Streaken blir strengere. Dager med bare én slik runde teller ikke lenger. | |
| **T5** | Dagens økt gir bare streak når **minst ett steg er gjort** (ikke bare hoppet over). | Hopper du over alt, teller ikke dagen. | |
| **T6** | Ordstokken og Historiediktat teller **ikke** som «setninger». | Setningsmålet (5 per dag) viser bare hele setninger. | |

Min anbefaling: ja til T1, T2, T3 og T6. T4 og T5 gjør streaken strengere, så de er helt ditt valg.

---

## C. Belastningssimulering

### Hva jeg gjorde

Et skript spiller en elev i 200 dager. Det bruker appens **egen** kode for:
hvilke ord som er forfalt, poeng, mestring, neste repetisjon, de fem nye ordene, planen for Dagens økt og utvalget i Gloseøvelse.

Eleven gjør **Dagens økt** hver dag: Repetisjon (10 kort), Dagens gloser (5 nye ord), Si ordet, Hør.
Jeg prøvde 70, 80 og 90 % riktige svar. Og: øver hver dag, eller hopper over hver femte dag.
Jeg prøvde to starter: tom ordbank, og din ordbank fra 13. desember (394 ord, 129 mestret).

Tid: 15 sekunder per svar. Det er appens eget mål (40 svar ≈ 10 minutter).

Alle tall står i `tellere-og-belastning-simulering.md`.

### Svar på de fire spørsmålene

**Hvor mange ord forfaller per dag?**
Flere og flere. Ny elev, 80 % riktig, hopper over hver femte dag:

| Dager | Ord som venter (snitt per dag) | Ord i banken |
|---|---|---|
| 1–50 | 33 | 200 |
| 51–100 | 181 | 400 |
| 101–150 | 361 | 600 |
| 151–200 | 556 | 800 |

Siste dag venter 653 ord. 225 av dem har ventet over 30 dager.
Tallet «N gloser klar for repetisjon» på Hjem vil vokse like mye.
Med din ordbank som start: over 1100 ord venter etter 200 dager.

Hvorfor: 5 nye ord per økt, men bare 10 repetisjoner. Hvert ord trenger en repetisjon omtrent hver 14. dag (ved 80 % riktig), fordi et feil svar sender ordet helt til start (1 dag), og lengste pause er 32 dager. 10 kort per dag holder da til ca. 140 ord under læring. Ved 90 % riktig: ca. 210 ord.

**Vokser Dagens økt forbi 15 minutter?**
Nei. Økten har tak (10 kort + 5 nye ord). Snitt 12–14 minutter.
Ved 70 % riktig går 10–24 % av øktene litt over (topp 17,5 minutter). Ved 80 % nesten aldri. Ved 90 % aldri.
Prisen for taket er køen over.

**Stanser nye ord, eller flommer de inn?**
De flommer inn. Alltid 5 per økt, uansett hvor lang køen er.
De stanser ikke i simuleringen. Men: appens innebygde lister tar slutt.
Grunnleggende fransk har ca. 410 ord og «avansert» 148. Neste tema i standard rekkefølge har ingen innebygde ord. Da må AI lage ord hver dag (krever nett). Ny elev: dag 109–136. Med din bank og standard rekkefølge: dag 68.
Tour de France-listen har 200 innebygde ord. Jeg kjenner ikke rekkefølgen du har valgt på temaene.

**Faller ord ut av repetisjonen?**
Ja, på to måter.

1. *Køen.* Ny elev: 26–58 ord er ikke spurt om på 60 dager. Det eldste ventende ordet har ventet ca. 50 dager.
2. *Mestrede ord fortrenger resten.* Et mestret ord skal testes igjen etter 20–40 **svar**. Det er neste dag. Repetisjonen tar ordene med eldst dato først, og mestrede ord har alltid gammel dato. Med din ordbank består repetisjonen av **98–100 % mestrede ord** i alle 200 dager. Ord under læring kommer bare til i Dagens gloser (5 tilfeldige) og i frie øvelser. Det eldste ventende ordet har ventet 203 dager. Over 700 ord er ikke spurt om på 60 dager.

En bivirkning: mestrede ord testes så ofte at mange mister mestringen. Ved 95 % riktig på mestrede ord faller antallet fra 129 til 77.

**Mestring går sakte.** Ett riktig svar gir +1, ett feil −2. Ved 80 % riktig blir det +0,4 per svar. 20 poeng krever da ca. 50 svar per ord. Ny elev med bare Dagens økt: 0 mestrede ord etter 200 dager. Med én runde Gloseøvelse i tillegg hver dag: 8.
Beredskap bygger 40 % på mestrede Tour de France-ord. Den delen vil stå nesten stille.

### Forslag prøvd i simuleringen

Start: din ordbank. 80 % riktig, 95 % på mestrede ord. Hopper over hver femte dag. Etter 200 dager:

| Kjøring | Ord i banken | Venter siste dag | Ventet over 30 dager | Minutter per økt | Nye ord per økt | Mestret | Mistet mestring |
|---|---|---|---|---|---|---|---|
| D0. Som i dag | 1194 | 1144 | 844 | 12,5 | 5 | 77 | 76 |
| D1. Ord under læring først | 1194 | 1038 | 493 | 13,0 | 5 | 151 | 12 |
| D2. Mestrede ord hviler 30 dager | 1194 | 996 | 660 | 12,8 | 5 | 117 | 50 |
| D3. Ingen nye ord når over 20 venter | 394 | 325 | 171 | 9,4 | 0 | 43 | 123 |
| D4. 3 nye ord per økt | 874 | 828 | 574 | 10,8 | 3 | 88 | 80 |
| D5. 20 kort i repetisjonen | 1194 | 1098 | 706 | 15,3 | 5 | 43 | 140 |
| D6. D1 + D2 + D3 | 434 | 181 | 0 | 10,4 | 0,3 | 167 | 0 |
| D7. D6 + mildere feil + lengre pauser | 574 | 162 | 0 | 10,8 | 1,1 | 155 | 3 |
| D8. D7 + én runde Gloseøvelse per dag | 774 | 143 | 0 | 17,7 | 2,4 | 157 | 13 |

Ny elev (80 % riktig), samme forslag:

| Kjøring | Ord i banken | Venter siste dag | Ventet over 30 dager | Minutter per økt | Nye ord per økt |
|---|---|---|---|---|---|
| Som i dag | 800 | 653 | 225 | 12,9 | 5 |
| Ingen nye ord når over 20 venter | 265 | 26 | 0 | 11,1 | 1,7 |
| + mildere feil + lengre pauser | 415 | 29 | 0 | 11,5 | 2,6 |

Hva tallene sier:

- Ett grep alene hjelper lite. D3 alene blir verre for mestrede ord, fordi den doble repetisjonen går til dem.
- **D1 + D2 + D3 sammen** fjerner de lange ventetidene. Ingen ord venter over 30 dager, og ingen mister mestring.
- Prisen er færre nye ord. Dagens regler tåler ca. 1–2 nye ord per dag på 10–15 minutter, ikke 5.
- Mildere feil og lengre pauser (D7) gir plass til flere nye ord.

### Forslag om læringsmåten (ja/nei)

Alt dette er læringsmåte. Ingenting er gjort.

| # | Forslag | Hva du merker | Ja / nei |
|---|---|---|---|
| **S1** | **Ord under læring først** i Repetisjon. Mestrede ord tas når det er plass. | Repetisjonen handler om ord du holder på å lære. | |
| **S2** | **Mestrede ord hviler i dager** (30), ikke 20–40 svar. | Mestrede ord kommer sjeldnere. Færre mister mestring. Tallet på Hjem synker. | |
| **S3** | **Ingen nye ord** en dag når over 20 ord venter. Da repeterer du 20 kort i stedet for 10. | Færre nye ord i perioder. Køen holder seg kort. | |
| **S4** | **Mildere feil:** et feil svar flytter ordet to trinn ned (for eksempel fra 32 til 8 dager), ikke helt til 1 dag. | Ord du nesten kan, kommer ikke tilbake hver dag. | |
| **S5** | **Lengre pauser:** etter 32 dager kommer 64 og 128 dager. | Ord du kan godt, tar mindre plass. | |
| **S6** | **Tour de France-ord først** i Repetisjon fram til 2. juli 2027. Ikke simulert. | Tiden går til ordene du trenger til målet. | |

Min anbefaling: ja til S1, S2 og S3 sammen. De tre løser det som er galt nå. S4 og S5 gir plass til flere nye ord, og kan tas etterpå. S6 er verdt å vurdere fordi det er 193 dager igjen til Touren.

Du kan sjekke selv: Se tallet «N gloser klar for repetisjon» på Hjem. Er det flere hundre, er det dette du ser.

### Forbehold

- Eleven svarer like godt på alle ord (unntatt der det står 95 % på mestrede). Ekte læring er ujevn.
- Eksporten av ordbanken din har ikke repetisjonsdatoer. Jeg har antatt dem. Retningen i tallene tåler det, de nøyaktige tallene gjør ikke det.
- Selve køene (feil kort kommer igjen tre kort senere, Dagens gloser i to runder) er kopiert fra appen, fordi de ligger inne i skjermkoden. Poeng, mestring, forfall og nye ord er appens ekte kode.
- Si ordet og Hør er regnet som 2 minutter hver. Tour-kommentar sine små ordpoeng er ikke med.
- Forslagene S1–S5 finnes bare i simuleringen. De er ikke bygget i appen.

### Slik kjøres simuleringen

```bash
npm run simulate
```

Med din ordbank som start og rapport til fil:

```bash
SIM_BANK=<sti til ordbank-eksporten> SIM_OUT=docs/gjennomgang/tellere-og-belastning-simulering.md npm run simulate
```

Koden: `src/sim/loadSimulation.js` og `src/sim/load-simulation.test.js`. En kort kjøring går med i `npm test`.
