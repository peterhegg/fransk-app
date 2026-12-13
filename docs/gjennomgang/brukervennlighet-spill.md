# Brukervennlighet: de 5 spillene i bruk

Økt: `spill`. Dato: 2026-12-13. Kun dokument, ingen kodeendring.
**Oppsett:** `gjennomgang` per 0cd58b0, Vite dev-server, innebygd nettleser i mobilvisning 375×812. Testet i lys og mørk, fransk og de-CH.
- **Testdata:** fransk med Peters ordbank (277 ord, lokal testdata, ikke i git). Tysk med 39 ord fra de-CH-ordlistene. Liten bank (5 ord) og tom bank testet i de-CH.
- **Ikke brukt:** mikrofon og AI. Kryssordets AI-forklaring ble bare vist som knapp.
- **Slik ble det spilt:** én hel runde av hvert spill med skriptstyrte trykk og skriving. Trykkflater, skriftstørrelser og posisjoner er målt i siden.
- **Virker likt for Peter:** antall trykk, ventetider og tilbakemelding.
- **Ikke målt:**
  - Ekte Android-tastatur. Det er anslått til ca. 300–330 px høyt (40 % av skjermen).
  - Tommelrekkevidde. Den er vurdert ut fra hvor ting står på skjermen.

Merk: Kategorisortering er allerede flyttet til felles ramme (`grunnmur`, 4604440). Funnene for den gjelder den nye versjonen.

**Verdi** = hvor mye endringen betyr for Peter: høy / middels / lav. **LM** = endrer læringsmåte, må til Peter først.

## Kort oppsummert

| Spill | Runde | Trykk | Største problem |
|---|---|---|---|
| Memory | 8 par, 37 s | 32 (2 per forsøk) | Feil par vises ikke som feil (ingen rød). Lange norske ord på 11 px. Tom bank gir tomt brett med klokke som går. |
| Tidspress | 60 s, 46 svar | 1 per svar | Riktig svar vises ikke ved feil (vedtatt endret). Feil i rekordteksten («Forrige rekord: 350 → 350»). Tom bank gir tomt spørsmål med klokke som går. |
| Kategorisortering | 15 ord | 1 per svar | Går videre etter 0,93 s. Boksen «Riktig svar: …» rekker ikke å bli lest. |
| Kryssord | 8 ord | 1 + skriving per ord, + Sjekk | Rutene er **25 px** og tallene 7 px. I lys modus er sperrede ruter nesten like de åpne. Ingen bekreftelse ved avbryt (skrevne svar forsvinner). |
| Tallsudoku | 51 ruter (middels) | 102 + 51 skrevne tallord | Svært lang runde. Hodeknappene er 16–19 px høye. Skrivefeltet står nederst og havner trolig under tastaturet. Ukjent ord gir bare risting, ingen tekst. |

## Felles funn (til `grunnmur` / spillskallet)

| # | I dag | Bedre | Verdi |
|---|---|---|---|
| F1 | Bare Kategorisortering (ny ramme) spør «Vil du avslutte?». Memory, Tidspress og Kryssord avslutter med én gang. Runden og skrevne svar er tapt. | Spillskallet spør ved avbryt når runden er i gang. Teksten må passe spill: dagens «Svarene du har gitt er lagret» er ikke sant i spill. Forslag: «Runden blir ikke lagret.» Sudoku lagrer allerede og trenger ikke spørsmålet. | Høy |
| F2 | Knappen «Hjem» på resultatskjermen går til Øv, ikke Hjem. | Kall den «Til øvelser» (eller «Tilbake»), eller send til Hjem. Én standardformulering. | Middels |
| F3 | Tom bank: Memory viser 0 par med klokke som går. Tidspress viser tomt spørsmål og 60 s nedtelling. Kryssord sier «minst 8–10 ord», men starter med 3. | Felles tom-bank-melding (godkjent, flettet) i alle spill, med riktig minstekrav per spill. | Høy |
| F4 | Liten bank (5 ord): Tidspress gjentar de samme 5 ordene i 60 s. | Minstekrav (f.eks. 8 ord) eller melding «Få ord – samme ord kommer igjen». | Lav |
| F5 | Ingen spill kan dras. Alt er trykk. | **Behold trykk.** Det er raskere med én tommel og tryggere ved dysleksi. Dra er ikke verdt det i noen av de fem. | – |
| F6 | Tilbake-knappen står øverst til venstre (vanskelig med én tommel). | Greit, siden den brukes sjelden. Androids tilbake-knapp/gest må gi samme spørsmål som F1. | Middels |
| F7 | «fransk» står i Memory og Tidspress også i tysk modus (bekreftet i nettleseren). | Hentes fra språkfilen (`nameNo`), pakke A. | Høy |

## Memory

**Hva Peter gjør i dag:** trykker to kort, ser fransk (blå) og norsk tekst. Like par blir grønne. Ulike par snus tilbake etter 0,9 s.

| # | Funn | Bedre måte | Verdi |
|---|---|---|---|
| M1 | Et feil par får bare krem kantlinje (`rgba(230,211,168,0.4)`), ikke rødt. Peter ser ikke tydelig at det var feil, særlig i lys modus der begge kortene blir grå. | Kort rødt glimt + kryss på begge kortene (felles feil-stil), så snus de. | Høy |
| M2 | Kortene er 80×80 px (bra trykkflate), men brettet står i øvre halvdel (y 82–377). Nedre 40 % av skjermen er tom. Øverste rad er langt unna tommelen. | Flytt brettet ned eller gjør kortene høyere (f.eks. 80×105), så tommelen når alle og lange ord får plass. | Middels |
| M3 | Lange norske tekster (f.eks. «massøren / medisinsk personell») vises i 11 px over 3 linjer. | Vis bare første betydning på kortet (før «/»), minst 15 px. | Høy |
| M4 | Ingen lyd. `speak` sendes inn, men brukes ikke. | Les opp det franske ordet når et fransk kort snus. Det er ikke ny læringsmåte, bare trykk-for-lyd. | Middels |
| M5 | Klokka starter før første trykk (vedtatt uendret, beslutning 10). | – | – |
| M6 | Ingen rekord (vedtatt: tid). | Rekord = beste tid, vist på start og resultat. | Middels |
| M7 | «?» på baksiden er svak (opasitet 0,3). | Tydeligere bakside (mønster eller ikon), ikke viktig. | Lav |

## Tidspress

**Hva Peter gjør i dag:** trykker Start, ser norsk ord og trykker ett av 4 franske. 46 svar på 60 s i testen.

| # | Funn | Bedre måte | Verdi |
|---|---|---|---|
| T1 | Ved feil blir valgt knapp rød i 0,4 s. Riktig svar vises ikke. | **Vedtatt:** vis riktig svar (grønn) 1 s ved feil (pakke A). | Høy |
| T2 | **Feil:** resultatskjermen viser «Forrige rekord: 350 → 350». Teksten leser rekorden etter at den nye er lagret. Lik score gir også «Ny rekord!». | Les gammel rekord før lagring. «Ny rekord» bare når scoren er høyere. | Middels |
| T3 | Svarknappene står godt for tommelen (y 515–633, 163×54 px). | Behold. | – |
| T4 | Hodet har egen stil («← Avslutt», 11 px «HVA ER FRANSK FOR…»). | Spillskallets hode og tekst fra språkfil. | Middels |
| T5 | Ingen lyd på ordet. | Les opp riktig fransk ord når det vises etter svar, så lyden ikke forstyrrer tempoet. | Lav |
| T6 | Startknappen er 144×55 px. Regelteksten («5 riktige på rad gir 1,5× poeng») er forståelig. | Behold. | – |

## Kategorisortering (ny felles ramme)

**Hva Peter gjør i dag:** ser fremmedord (med lyd og uttale), norsk under, og trykker 1 av 2–4 kategorier. Feil: rød på valgt, grønn på riktig, og en boks med «Feil. Riktig svar: …». Riktig og feil vises tydelig i lys modus.

| # | Funn | Bedre måte | Verdi |
|---|---|---|---|
| K1 | Går videre automatisk etter **0,93 s**, også ved feil. Boksen med riktig svar rekker knapt å bli lest (dysleksi). | **Vedtatt (nr. 21):** ved feil venter spillet på «Neste». Ved riktig: 0,9 s som i dag. | Høy |
| K2 | Kategoriknapper 162×53–74 px midt på skjermen. Bra for tommelen. | Behold. | – |
| K3 | Kategorier som ikke er valgt blir svært bleke etter svar (lav kontrast), med vilje. | Greit, siden de er inaktive. | – |
| K4 | Avbryt spør «Vil du avslutte øvelsen? Svarene du har gitt er lagret.» Det er feil for spill. | Se F1. | Middels |
| K5 | Ingen rekord. | **Vedtatt (nr. 20):** rekord = prosent riktige i runden. | Middels |

## Kryssord

**Hva Peter gjør i dag:** trykker et hint i lista (eller en rute), skriver ordet i feltet og trykker → eller Enter for neste. Til slutt «Sjekk svar». Feil ord blir røde, og riktig ord vises. Ingen prøv-igjen (vedtatt).

| # | Funn | Bedre måte | Verdi |
|---|---|---|---|
| X1 | Rutene er **25×25 px** (krav 44), og tallene i rutene er 7 px. «Nytt ↺» er 38×25 px. | Hintlista (44+ px) er den egentlige trykkflaten. Gjør det tydelig: «Trykk et hint for å skrive». Tall i rutene minst 11 px. «Nytt» som knapp på 44 px. Rutene blir ikke større på 375 px med 13 kolonner, så færre og kortere ord gir et mindre rutenett. | Høy |
| X2 | I **lys modus** har sperrede ruter samme farge og kant som åpne. Rutenettet ser ut som 13×13 like ruter. Det er vanskelig å se hvor ordene går. | Sperrede ruter skal være tomme (ingen kant) eller tydelig mørke. Bruk token. | Høy |
| X3 | Skrivefeltet dukker opp ved y≈460, rett over der Android-tastaturet begynner (ca. 480). Rutenettet er da synlig, men feltet kan bli delvis dekket. | Legg skrivefeltet rett under rutenettet, eller skriv i selve rutene. Test på Android. | Middels |
| X4 | Ingen regeltekst. Det er ikke klart om man skal trykke rute eller hint. | Én setning: «Trykk et hint og skriv ordet.» | Middels |
| X5 | Hint med flere betydninger («å bære / å ha på seg») passer bare med én skrivemåte, så fasiten virker vilkårlig. | Vis bare første betydning som hint. | Middels |
| X6 | Avbryt (Tilbake eller «Nytt ↺») sletter skrevne svar uten spørsmål. | Se F1. «Nytt» spør også. | Middels |
| X7 | Tom bank: meldingen sier «minst 8–10 ord», men spillet starter med 3. Med 5 ord blir det et kryssord med 5 ord (greit). | Riktig tall i meldingen (F3). | Lav |
| X8 | Ingen fremdrift eller rekord (vedtatt rekord: tid). | Pakke B. | Middels |

## Tallsudoku (vernet: kun forslag, læringsmåte uendret)

**Hva Peter gjør i dag:** velger vanskelighet og tallrekke, trykker en tom rute, skriver tallordet og trykker Enter/→. En middels runde (1–9) er **51 ruter = 102 trykk + 51 skrevne tallord**. Realistisk 20–30 minutter for Peter. «Fortsett der du slapp» finnes.

| # | Funn | Bedre måte | Verdi |
|---|---|---|---|
| S1 | Hodeknappene «← Tilbake», «← Bytt» og «Skjul fasit» er 16–19 px høye. Vanskelighetsknappene er 39 px. | Minst 44 px (spillskallets hode). | Middels |
| S2 | Valglista bruker «Lett / Middels / Avansert» om tallrekkene og samtidig «Lett / Middels / Vanskelig» om vanskelighet. To ulike «Lett» på samme skjerm. | Fjern merkelappene på tallrekkene, eller bruk andre ord («Start her», «Videre»). | Middels |
| S3 | Oppslagskortet («fasit») har tallord i **9 px** og må rulles sidelengs (21–29: bare 6 av 9 synlige). | To rader à 5/4, minst 13 px, uten sideveis rulling. Kall det «Tallene», ikke «fasit». | Høy |
| S4 | Skrivefeltet står under rutenettet (y≈530–660). Med Android-tastatur blir enten feltet eller den valgte ruta skjult. | Kompakt: skrivefelt rett under hodet, eller vis valgt rute med tallet i feltet («Rute: 23 → skriv …»). Test på Android. | Høy |
| S5 | Ukjent ord («quatorze» i 1–9) gir bare risting. Ingen tekst om hvorfor. | Kort tekst: «Det ordet finnes ikke i 1–9.» | Middels |
| S6 | Celler 35×35 px (under 44, men 9×9 får ikke plass ellers på 375 px). Markering av rad, kolonne og like tall er tydelig. | Behold størrelsen. Det veies opp av S4 og tydelig markering. | – |
| S7 | Runden er lang. | ~~Mini-sudoku 6×6~~ **Avslått (nr. 19).** Tallsudoku beholdes. Lengden løses med bedre bruk: S1, S2, S3, S4, S5, lyd for tallord. | – |
| S8 | Ferdig-skjermen er enkel, uten tid. | Tid og rekord per vanskelighet (vedtatt), pakke C. | Middels |

## Hva dette betyr for pakkene

| Pakke | Legg til fra denne testen |
|---|---|
| Spillskall (`grunnmur`) | F1 (avbryt-spørsmål med spilltekst, også Android tilbake), F2 (navn på «Hjem»-knapp), F3 (tom bank i alle spill), hodeknapper ≥ 44 px (S1). |
| A: Memory, Tidspress, Kategorisortering | M1, M2, M3, M4, M6. T1 (vedtatt), T2 (feilretting), T4. K1 (avklares: vent på «Neste» ved feil), K4. |
| B: Kryssord | X1, X2, X3, X4, X5, X6, X8. |
| C: Tallsudoku | S1, S2, S3, S4, S5, S8, lyd for tallord, robust «Fortsett». Ingen ny variant. |
| Nye spill (spec) | Skrivefelt og tastatur må ikke ligge under Android-tastaturet. Spillene bruker eget skjermtastatur. Svarknapper i nedre halvdel. Ved feil: vent på «Neste», eller minst 2,5 s før automatisk videre. Lange norske tekster kuttes ved «/». Avbryt-spørsmål fra skallet. |

## Peters svar (beslutninger.md nr. 19–21)
- Mini-sudoku 6×6: **nei**. Tallsudoku beholdes, og bruken forbedres (S1–S5, S8, lyd).
- Kategorisortering: rekord = **prosent riktige** i runden.
- Kategorisortering: **venter på «Neste» ved feil**.
- Dra i stedet for trykk: behold trykk.
- Spillskallet (`grunnmur`) får: avbryt-spørsmål med «Runden blir ikke lagret.» (også Androids tilbake-knapp), riktig navn på «Hjem»-knappen, tom-bank-melding, hodeknapper ≥ 44 px, highscore-hook, start- og resultatskjerm.
