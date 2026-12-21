# Tour de France 2027: plan fram til 2. juli

Skrevet 21. desember 2026. Det er 193 dager og 28 uker til start.
Dette er et forslag. Ingenting i appen er endret.

## Kort sagt

1. **Lyttingen får for lite tid.** Dagens økt er ca. 12 minutter. Bare 2 av dem er Tour-lytting. Det blir 4 setninger om dagen.
2. **Lyden er det svakeste.** Appen bruker telefonens ene stemme. Den er rolig og ren. TV er rask, ivrig, med flere stemmer og støy. Dette kan fikses billig: bedre stemmer fra Azure er trolig gratis for deg.
3. **Beredskap-tallet måler innsats, ikke forståelse.** Du kan få 81 % uten å ha hørt en eneste rask setning.

Si ja til disse først: **forslag 1** (bedre stemmer), **forslag 2** (Tour-prøven) og **forslag 3** (mer lytting i Dagens økt).

### Hva er realistisk?

28 uker med 10–15 minutter om dagen er ca. 40 timer. Det er lite. Men sykkel er et lite språk: de samme 200 ordene, tall og navn går igjen. Og du kan sporten fra før.

Et ærlig mål for 2. juli:

- Du skjønner **hva som skjer**: hvem som er foran, hvor stor luka er, hvor langt det er igjen, velt, angrep, hvem som vinner.
- Du skjønner **ikke alt**: historier, vitser og taktikkprat fra ekspertkommentatoren blir for vanskelig. Det er helt greit.

---

## 1. Status nå: hva appen trener

| Øvelse | Hva den trener mot TV-målet | Hva den ikke gjør |
|---|---|---|
| **Tour-kommentar** | Hør én setning, svar på norsk. 3 nivåer. 40 håndskrevne setninger pluss AI-setninger fra ordbanken. | Bare én setning om gangen. Én stemme. Ingen støy. |
| **Tour-spurt** | Blanding på tid: hør ord, velg betydning, hør tall. Tour-ord først. | Enkeltord, ikke setninger. |
| **Du er kommentatoren** | Du bygger setningen selv (21 maler). Bra for å huske ordene. | Skriving, ikke lytting. |
| **Lyttejakt** | Hør et ord, velg skrivemåten. | Enkeltord. |
| **Lyttedetektiv** | Hør en setning, velg riktig oversettelse. | Vanlig fransk, ikke sykkel. |
| **Hør tallet** | Hør et tall og tast det. Har egne «TdF-tall»: etappe, plass, km igjen, sekunder, minutter. | Bare ett tall om gangen. Ikke «ett minutt tjue», prosent eller fart. |
| **Før, nå eller senere?** | Hør verbet, velg tid. | Ikke sykkelsetninger. |
| **Dagens økt** | Repetisjon 4 min, gloser 4 min, Si ordet 2 min, Tour-lytting 2 min. | Hovedmålet får 2 av 12 minutter. |
| **Tour-ord i ordbanken** | 163 ord i lista. Målet er 200. | Flere av de vanligste TV-ordene mangler (se vedlegg B). |

Jeg prøvde øvelsene i nettleseren. De virker og er lette å bruke. Jeg fikk ikke hørt lyden der, fordi nettleseren ikke har fransk stemme. Lydvurderingen bygger på koden og på hva Android-stemmen kan.

Grunnmuren er god. Det som mangler er **lyd som ligner TV** og **nok mengde**.

## 2. Hullene: hva TV krever som appen ikke trener

| Dette møter du på TV | Slik er det i appen i dag | Hull |
|---|---|---|
| Rask tale. Mitt anslag: ca. 1,3 ganger vanlig tempo i innspurten | Nivå 3 går i 1,15. Du må selv velge «Rask» for å komme høyere. | Middels |
| Ivrig stemme som roper | Flat, rolig telefonstemme | **Stort** |
| To–tre stemmer som bytter på | Én stemme | **Stort** |
| Publikum, helikopter, motorsykkel | Helt stille | **Stort** |
| Lange strekk, 20–60 sekunder | Én setning, 3–15 ord | **Stort** |
| Muntlig fransk: «on», «y a», «il vient d'attaquer», «il va attaquer» | Ryddige lærebok-setninger. Ingen med «va» (snart). Ingen med «vient de» (nettopp). | Middels |
| Tall i klynger: «une minute vingt», «8,5 %», «60 km/t», «troisième» | Ett tall om gangen | Middels |
| Navn på ryttere, lag, byer og fjell | Ingen navn. Bare «nordmannen», «den gule trøya». | Middels |
| Sjargong | 163 ord, mye er dekket | Lite (se vedlegg B) |
| Vanlige tider: nåtid, fortid, snart | Nåtid dominerer. Bare noen få av de 40 setningene er fortid. | Lite |

Et eget hull: **ingen av de 40 setningene er sjekket av en fransk person.** Det står i koden. Det bør gjøres før vi lager lyd av dem.

## 3. Beredskap: måler tallet det riktige?

**Slik regnes det i dag:**

- Lytting (60 %) = halvparten er *antall svar* opp til 200, halvparten er *andel riktige* av de siste 40.
- Tour-ord (40 %) = mestrede Tour-ord delt på 200.

**Problemene:**

1. **Nivået teller ikke.** Riktig svar på «Rolig» teller like mye som «Rask, som på TV».
2. **Mengde gir poeng i seg selv.** 200 svar gir 50 % lytting uansett hvor godt det går.
3. **Du lærer svarene utenat.** Det er 40 faste setninger. Etter noen runder husker du dem.
4. **Gjetting gir poeng.** Med fire valg får du 25 % riktig uten å høre noe.
5. **Ordene telles som lest, ikke hørt.** Et ord kan bli «mestret» uten at du har kjent det igjen på øret.
6. **Tallet synker aldri.** Tar du en måned pause, står det like høyt.

Eksempel: 200 svar på nivå 1 med 9 av 10 riktige, pluss 120 mestrede Tour-ord, gir **Beredskap 81 %**. Men du har aldri hørt en rask setning.

**Forslag til ny Beredskap:**

| Del | Vekt | Hva det er |
|---|---|---|
| **Tour-prøven** | 50 % | Hver 14. dag: 10 klipp du aldri har hørt. TV-tempo, ulike stemmer, litt støy. Du hører hvert klipp én gang. |
| **Lytting i trening** | 25 % | Siste 40 svar på setninger du hører for første gang. Nivå 3 teller fullt, nivå 2 teller 0,7, nivå 1 teller 0,4. |
| **Ord på øret** | 15 % | Tour-ord du har kjent igjen på øret minst to ganger. |
| **Tall på øret** | 10 % | Andel riktige av de siste 30 TdF-tallene. |

I tillegg: gjetting trekkes fra, og svar som er eldre enn 30 dager teller ikke.

Ved siden av prosenten bør det stå en vanlig setning:
**«Du forstår 6 av 10 nye klipp i TV-tempo.»** Den er lettere å kjenne seg igjen i enn et prosenttall.

## 4. Lyden: kan den bli bedre?

**Ja. Og det er trolig gratis.**

Appen bruker allerede Azure til uttalescore. Samme tjeneste lager også tale med nevrale stemmer. Det er samme nøkkel og samme Worker. Vi trenger én ny rute i Workeren.

### Slik kan det virke

1. Appen ber Workeren om lyd til en setning.
2. Workeren henter lyden fra Azure og sender den tilbake.
3. Appen lagrer lyden på telefonen. Neste gang spilles den uten nett.
4. Finnes ikke lyden, og du er uten nett, brukes telefonstemmen som i dag.

### Hva er mulig?

| Ønske | Mulig? | Hvordan |
|---|---|---|
| Bedre stemmer | Ja | Azure har over ti franske stemmer. Jeg foreslår fire: to menn, to kvinner. |
| Flere stemmer i ett klipp | Ja | Azure kan bytte stemme midt i et klipp. |
| Ivrig stemme | Delvis | Noen stemmer har «glad» stil. Det må prøves. De roper ikke som på TV. |
| Tempotrapp 0,8 til 1,3 | Ja | Telefonen spiller samme lydfil raskere eller saktere. Tonehøyden holder seg. |
| Støy og publikum | Ja | Appen lager sus og dur selv og blander det inn. Ingen lydfil å låne. Tre styrker: av, litt, mye. |
| Virker uten nett | Ja | Klipp du har hørt før, ligger på telefonen. |

### Pris

| Post | Mengde i måneden | Pris |
|---|---|---|
| Azure tale, gratisnivå | 500 000 tegn er gratis hver måned | 0 kr |
| Det appen trenger | ca. 50 000–80 000 tegn (10–16 % av kvoten) | 0 kr |
| Hvis du har betalt nivå | ca. 15–16 dollar per million tegn | ca. 10–15 kr |
| AI som lager nye setninger | som i dag, litt mer | ca. 10–20 kr |
| Plass på telefonen | 1 000 klipp er ca. 25 MB | 0 kr |

To ting er usikre:

- Jeg fikk bekreftet gratiskvoten på nett i dag, men ikke prisen per tegn. Den er fra hukommelsen.
- Koden sier at Azure-kontoen din er på gratisnivå, men at det ikke er sjekket. På gratisnivå kan det aldri komme regning. Tjenesten stopper bare når kvoten er brukt.

### Risiko

| Risiko | Hvor stor | Tiltak |
|---|---|---|
| Noen misbruker den nye ruta | Liten | Samme vern som i dag, pluss tak på tegn per dag og korte tekster. |
| Lyden starter ikke av seg selv på Android | Middels | Må testes på telefonen din. Løses med ett trykk hvis det skjer. |
| Stemmene høres fortsatt «pene» ut | Sikker | Derfor ekte TV én gang i uka fra mars (se ukeplanen). |
| Sikkerhetsreglene i appen stopper lydfiler | Liten | Én linje må legges til. |
| Kvoten brukes opp | Liten | Telefonstemmen tar over. Måleren for Azure-bruk finnes allerede. |
| En annen økt endrer Workeren samtidig | Middels | Vent til sikkerhetsøkta er ferdig. |

Jeg anbefaler ikke å legge lydfiler i selve appen. Da må alt lages på forhånd, og AI-setninger fra ordbanken får ikke god lyd.

## 5. Ukeplan: 28 uker, 10–15 minutter om dagen

Hver dag: **Dagens økt**. Planen sier hva du legger vekt på, og hva du skal kjenne igjen når uka er over.
Uka starter mandag. «Prøve» betyr Tour-prøven (forslag 2). Fram til den finnes, bruker du en vanlig runde Tour-kommentar.
Planen regner med at du sier ja til forslagene i del 6. Sier du nei til noe, bruker du øvelsene som finnes i dag i de ukene.

### Fase 1: Ord og tall på øret (uke 1–6)

| Uke | Dato | Gjør dette | Målepunkt |
|---|---|---|---|
| 1 | 21.–27. des | Tour-kommentar nivå 1. Tour-spurt, rolig etappe. | Du har gjort 7 økter. |
| 2 | 28. des–3. jan | Nivå 1. Hør tallet: 1–59. | 6 av 8 riktige på nivå 1. |
| 3 | 4.–10. jan | Nivå 1 og 2. Hør tallet: 61–99. | Du taster 70-, 80- og 90-tall uten å nøle. |
| 4 | 11.–17. jan | Nivå 2. Hør tallet: TdF-tall. | 8 av 10 TdF-tall riktige. |
| 5 | 18.–24. jan | Nivå 2. Lyttejakt med Tour-ord. | 100 Tour-ord kjent på øret. |
| 6 | 25.–31. jan | Nivå 2. **Prøve 1.** | 3 av 10 på prøven. |

### Fase 2: Setninger i vanlig tempo (uke 7–12)

| Uke | Dato | Gjør dette | Målepunkt |
|---|---|---|---|
| 7 | 1.–7. feb | Nivå 2 med nye stemmer. | Du kjenner igjen setninger med ny stemme. |
| 8 | 8.–14. feb | Nivå 2. Du er kommentatoren. **Prøve 2.** | 6 av 8 på nivå 2 uten «Vis teksten». |
| 9 | 15.–21. feb | Nivå 2 og 3. Tidsluker («une minute vingt»). | 7 av 10 tidsluker riktige. |
| 10 | 22.–28. feb | Nivå 3 i 1,0. **Prøve 3.** | 4 av 10 på prøven. |
| 11 | 1.–7. mars | Nivå 3. Ekte TV: 5 min fra Paris–Nice. | Du fanger 5 ord du kan, på 5 minutter. |
| 12 | 8.–14. mars | Nivå 3. Ekte TV: 5 min. **Prøve 4.** | 140 Tour-ord kjent på øret. |

### Fase 3: TV-tempo (uke 13–18)

| Uke | Dato | Gjør dette | Målepunkt |
|---|---|---|---|
| 13 | 15.–21. mars | Nivå 3 i 1,15. Muntlig fransk («on», «y a»). | Du hører forskjell på «il attaque», «il a attaqué» og «il va attaquer». |
| 14 | 22.–28. mars | Nivå 3. Prosent og fart. **Prøve 5.** | 5 av 10 på prøven. |
| 15 | 29. mars–4. apr | Nivå 3 i 1,2. Litt støy. | 6 av 8 på nivå 3. |
| 16 | 5.–11. apr | Ekte TV: Paris–Roubaix, 10 min. | Du følger luka mellom brudd og felt. |
| 17 | 12.–18. apr | Nivå 3 i 1,2. **Prøve 6.** | 170 Tour-ord kjent på øret. |
| 18 | 19.–25. apr | Nivå 3 i 1,3. | 8 av 10 tidsluker i fullt tempo. |

### Fase 4: Lange klipp, støy og navn (uke 19–24)

| Uke | Dato | Gjør dette | Målepunkt |
|---|---|---|---|
| 19 | 26. apr–2. mai | «Direkte»: klipp på 20 sekunder. **Prøve 7.** | 2 av 3 spørsmål per klipp. |
| 20 | 3.–9. mai | Direkte med to stemmer. | 6 av 10 på prøven. |
| 21 | 10.–16. mai | Navn på fjell og byer i 2027-ruta. | Du kjenner igjen 15 stedsnavn på øret. |
| 22 | 17.–23. mai | Direkte med støy. **Prøve 8.** | 6 av 10 med støy. |
| 23 | 24.–30. mai | Direkte på 30–40 sekunder. | Du mister tråden, og finner den igjen. |
| 24 | 31. mai–6. juni | Lagnavn. Ekte TV: 10 min. **Prøve 9.** | 200 Tour-ord kjent på øret. |

### Fase 5: Generalprøve (uke 25–28)

| Uke | Dato | Gjør dette | Målepunkt |
|---|---|---|---|
| 25 | 7.–13. juni | Ekte TV hver dag: 10 min fra Dauphiné. | Du sier på norsk hva som skjedde, etter hvert klipp. |
| 26 | 14.–20. juni | Rytternavn fra startlista. **Prøve 10.** | 7 av 10 på prøven. |
| 27 | 21.–27. juni | Blanding. Bare det som er gøy. | Du gleder deg. |
| 28 | 28. juni–2. juli | Lett uke. Fredag 2. juli: start i Edinburgh. | **Du følger etappe 1 på fransk.** |

Datoene for Paris–Nice, Paris–Roubaix og Dauphiné er omtrentlige. De må sjekkes når terminlista er klar. Vi må også finne ut hvor du kan se fransk sending fra Norge.

**Henger du etter?** Hopp over ukas tema, ikke over Dagens økt. Prøven sier fra hvis tempoet må ned.

## 6. Forslag: maks åtte, viktigst først

| Nr | Forslag | Nytte | Arbeid | Spørsmål til deg |
|---|---|---|---|---|
| 1 | **Bedre stemmer.** Azure-stemmer via Workeren. Fire stemmer. Lagres på telefonen. Telefonstemmen er reserve. | Størst. Alt annet om lyd bygger på dette. | 1–2 dager | Vil du ha nye franske stemmer fra Azure? |
| 2 | **Tour-prøven og ny Beredskap.** 10 nye klipp hver 14. dag. Tallet på Hjem bygger på prøven. | Du ser ærlig hvor du står. | 1 dag | Skal Beredskap bygge på en prøve hver 14. dag? |
| 3 | **Mer lytting i Dagens økt.** Tour-lytting går fra 2 til 5 minutter. Økta blir ca. 15 minutter. | Dobler mengden. Det viktigste for øret. | 2–3 timer | Kan Dagens økt bli 15 minutter, med mer lytting? |
| 4 | **120 nye setninger i TV-stil.** Muntlig fransk, «snart» og «nettopp», steder fra 2027-ruta. Alle sjekkes for fransk-feil. | Du lærer ikke svarene utenat. Nærmere ekte TV. | 1 dag | Vil du ha 120 nye setninger i Tour-kommentar? |
| 5 | **Ny øvelse: «Direkte».** Klipp på 20–40 sekunder med to stemmer. Tre spørsmål: hvem, hva, hvilket tall. Bruker ord fra ordbanken. | Trener det TV faktisk er: en strøm, ikke én setning. | 2 dager | Vil du ha en ny øvelse med lange klipp? |
| 6 | **Tempotrapp og støy.** Tempoet øker litt når det går bra, fra 0,8 til 1,3. Støy i tre styrker. Du kan slå av begge. | Gjør overgangen til TV mykere. | 1 dag | Vil du ha tempo som øker av seg selv, og valgfri støy? |
| 7 | **Tall som på TV.** Nye TdF-tall: «ett minutt tjue», prosent, fart, plassering. | Tall er det du oftest trenger. | En halv dag | Kan jeg legge nye talltyper til i «TdF-tall»? |
| 8 | **Navn og steder 2027.** Hør og kjenn igjen fjell, byer og lag. Ryttere i juni. Franskmenn sier navnene annerledes. | Navn er faste holdepunkter i en rask strøm. | 1 dag, pluss litt i juni | Vil du øve på ekte navn fra 2027-ruta? |

Forslag 5 og 6 trenger forslag 1. Forslag 3, 4 og 7 endrer noe du har i dag. De gjøres bare hvis du sier ja.

Alle nye øvelser henter ord fra ordbanken, slik regelen er.

**Min anbefaling:** Ja til 1, 2 og 3 nå. Da er lyd, måling og mengde på plass før februar. Ta 4 og 7 i januar, 5 og 6 i februar–mars, og 8 i mai.

---

## Vedlegg A: Slik høres TV-kommentar ut

Eksemplene er laget for denne planen. De er ikke hentet fra TV.

**Rolig fase:**
«On est à quatre-vingts kilomètres de l'arrivée. L'échappée compte toujours trois minutes d'avance. Dans le peloton, ça roule tranquillement.»
(80 km igjen. Bruddet har fortsatt tre minutter. Feltet tar det rolig.)

**Det skjer noe:**
«Attention, attention ! Chute dans le peloton ! Le maillot vert est à terre. Il vient de se relever, il va repartir.»
(Velt i feltet! Den grønne trøya ligger nede. Han har nettopp reist seg, han skal i gang igjen.)

**Innspurten:**
«Flamme rouge ! Plus qu'un kilomètre ! Il lance le sprint, il remonte, il remonte… et c'est gagné !»
(Én kilometer igjen! Han åpner spurten, han tar innpå … og han vinner!)

**Mønstre å lytte etter:**

| Mønster | Fransk | Norsk |
|---|---|---|
| Nåtid, det vanligste | il attaque | han angriper |
| Fortid | il a attaqué | han har angrepet |
| Nettopp | il vient d'attaquer | han angrep nettopp |
| Snart | il va attaquer | han kommer til å angripe |
| «On» i stedet for «nous» | on arrive au sommet | vi nærmer oss toppen |
| «Y a» i stedet for «il y a» | y a une chute | det er en velt |
| Passiv | il est repris | han blir hentet inn |
| Tidsluke | une minute vingt | ett minutt og tjue sekunder |
| Prosent | huit virgule cinq pour cent | 8,5 % |

## Vedlegg B: Ord som mangler i Tour-lista

Disse er svært vanlige på TV, men står ikke i lista «Tour de France» i ordbanken. Noen kan finnes andre steder i banken.

| Fransk | Norsk |
|---|---|
| l'écart | luka, avstanden |
| l'avance | forspranget |
| le retard | tiden man ligger bak |
| les poursuivants | forfølgerne |
| le favori | favoritten |
| le relais / relayer | føring / å ta føring |
| le vent (de face, de dos, de côté) | vind (mot, med, fra siden) |
| l'éventail | vifte i sidevind |
| le faux plat | slak stigning |
| le pourcentage | stigningsprosent |
| décrocher | å miste hjulet |
| craquer | å sprekke |
| le gruppetto | gruppa bakerst i fjellet |
| les délais | tidsgrensen |
| le poisson-pilote | opptrekker i spurten |
| le dernier kilomètre | siste kilometer |

Det er 16 ord. Tre av dem er blant de aller vanligste: écart, avance og retard. Lista har 163 ord og målet er 200, så det er plass.

## Vedlegg C: 2027-ruta, til forslag 8

Fra nyhetssaker i oktober 2026. Sjekk mot den offisielle ruta før vi lager øvelser.

- Start fredag 2. juli i Edinburgh. Slutt 25. juli.
- Etappe 1: Edinburgh–Carlisle. Etappe 2: Keswick–Liverpool. Etappe 3: Welshpool–Cardiff. Så til Frankrike.
- Fjellmål: Grand Colombier (etappe 9), Les Saisies (etappe 11), Col du Portet (etappe 18).
- 71 km tempo. Det er mye. Ord om tempoetapper blir viktige: «le contre-la-montre», «le chrono», «le temps intermédiaire».

## Vedlegg D: Teknisk skisse, for økta som skal bygge

- **Ny Worker-rute:** `POST /tts` med `{ text, voice, language }`. Kaller `https://{region}.tts.speech.microsoft.com/cognitiveservices/v1` med samme nøkkel som `/pronounce`. Utformat `audio-24khz-48kbitrate-mono-mp3`. Svaret er lydbyte.
- **Vern:** samme opprinnelsessjekk og minuttgrense som `/pronounce`. Tekst maks 400 tegn. Fast liste over stemmer. Eget tak på tegn per dag og måned i KV, slik `AZURE_MONTHLY_SECONDS` gjør for uttale.
- **Klient:** nytt lag i `src/tts.js`. Nøkkel er stemme pluss tekst. Lagring i Cache Storage med tak på ca. 50 MB. Finnes ikke klippet, og nettet er borte: `speechSynthesis` som i dag.
- **Tempo:** `audio.playbackRate` med `preservesPitch`. Ett klipp dekker alle tempo.
- **Støy:** Web Audio. Filtrert rosa støy for publikum og en lav puls for helikopter, blandet inn med egen styrke. Ingen lydfiler.
- **To stemmer:** flere `<voice>`-blokker i én SSML-forespørsel gir ett klipp.
- **CSP:** `index.html` har `default-src 'none'` og ingen `media-src`. Legg til `media-src blob:`.
- **Stemmer å prøve:** `fr-FR-HenriNeural`, `fr-FR-DeniseNeural`, `fr-FR-RemyMultilingualNeural`, `fr-FR-VivienneMultilingualNeural`. Stilen «cheerful» må prøves per stemme.
- **Beredskap:** Tour-prøven trenger egen logg. «Ord på øret» trenger en teller per ord for riktige lyttesvar. «Tall på øret» trenger en liten svarlogg i Hør tallet. I dag lagres bare rekorden.
- **Samtidighet:** en annen økt arbeider i `cloudflare-worker.js` nå. Bygg `/tts` etter at den er ferdig.

## Kilder

- [Azure Speech, priser](https://azure.microsoft.com/en-us/pricing/details/speech/): gratisnivået har 0,5 millioner tegn nevral tale i måneden.
- [Microsoft: nye flerspråklige stemmer](https://techcommunity.microsoft.com/t5/azure-ai-services-blog/introducing-7-new-realistic-ai-voices-optimized-for/ba-p/3971966): Remy og Vivienne.
- [Cycling Weekly: 2027-ruta](https://www.cyclingweekly.com/racing/tour-de-france-2027-route-revealed) og [BikeRadar: Grand Départ 2027](https://www.bikeradar.com/features/racing/2027-tour-de-france-great-britain-grand-depart).
- [Cyclingnews: Tour-leksikon](https://www.cyclingnews.com/features/tour-lexicon/) og [Connexion: franske Tour-uttrykk](https://www.connexionfrance.com/magazine/rouler-en-chasse-patate-and-more-tour-de-france-expressions/404711).
