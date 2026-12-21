# Sikkerhetsrunde 3 (2026-12-21)

Gren: `claude/sikkerhet-runde-3`, kuttet fra `origin/main` 0bf71f1. Ikke pushet, ikke flettet.
Gjennomgått: det som er nytt siden runde 2 (widget og synk), AI- og Azure-proxyen, GitHub Actions, avhengigheter og klientsiden.
Resultat: `npm test` 2236/2236 grønne, lint 0 feil, build grønn.

## Kort svar på det du bryr deg om

**Kan fremmede brenne opp kreditten din?**
- Før denne runden: ja. Dagsgrensen på $1 kunne slås ut av hvem som helst. Se funn 1.
- Nå: grensen holder også når lageret (KV) er nede. Verste fall er noen få dollar per dag, ikke hundrevis.
- Den eneste helt sikre grensen setter du selv hos Anthropic. Se «Dette må du gjøre selv», steg 1.

**Kan fremmede komme til dataene dine?**
- Ordbanken, tekstene og framgangen din ligger bare på telefonen. De sendes aldri til Workeren.
- Det eneste som ligger på Workeren er tall om øvingen: streak, svar i dag, dagsmål og en logg med ett siffer per dag.
- Disse tallene kan en fremmed få tak i gjennom widget-koblingen, hvis de er tålmodige. Se funn 3. Det kan ikke stenges helt, men du har nå en knapp som kaster dem ut: «Koble fra alle widgeter» i Brukerprofil.

**Nøkler:** ingen nøkler funnet i koden, i bygget eller i git-historikken. Du trenger ikke bytte noen nøkkel nå.

## Kartlegging (kort)

- App: React 18 + Vite, PWA på GitHub Pages. Ingen innlogging.
- Proxy: én Cloudflare Worker (`cloudflare-worker.js`). Den holder nøklene til Anthropic og Azure, og bruker ett KV-lager til grenser, push-abonnement og widget-data.
- Widget: Android-widget (`android-widget/`) som henter tall fra Workeren med en hemmelig id i lenken.
- Deploy: push til `main` bygger appen. Workeren deployes også av seg selv (`WORKER_AUTO_DEPLOY` er `true`).
- Vektet tyngst: kostnadsvern i Workeren og widget-koblingen. Lite vekt på XSS og ordbank, som ble grundig sjekket i runde 1 og 2 og ikke er endret.

Viktig å vite: Worker-adressen og app-tokenet er **ikke hemmelige**. Begge ligger i appen som alle kan laste ned, og adressen står i `android-widget/widget.json`. Origin-sjekken stopper bare nettlesere. Den som vil, kan kalle Workeren med et skript. Det eneste som verner kreditten, er grensene i Workeren.

## Funn

| # | Alvor | Område | Funn | Status |
|---|---|---|---|---|
| 1 | **Alvorlig** | Worker, kostnad | Dagsgrensen ($1) og grensen per IP (200 per dag) lå bare i KV. Når KV-kvoten for dagen er brukt opp, kan ingenting skrives. Da sto telleren stille og grensene var åpne resten av dagen. Hvem som helst kunne bruke opp kvoten på noen minutter via `/widget/sync` (opptil 5 skrivinger per kall, 30 kall i minuttet). Etterpå: 20 Claude-kall i minuttet uten tak. | **Rettet.** Workeren holder nå en kopi av tellerne i minnet. Den virker uten KV. + 4 tester. Rest: se under tabellen. |
| 2 | **Middels** | Worker, kostnad | Kall som gikk i tidsavbrudd ble aldri talt i budsjettet. Et langt svar (3000 tokens) tar ofte mer enn 25 sekunder. Da ble det to forsøk som Anthropic trolig tar betalt for, og null på telleren. | **Rettet.** Et forsøk uten svar telles med høyeste mulige pris. + 2 tester. |
| 3 | **Middels** | Widget-kobling | «Koble widget» åpner et vindu på 30 minutter. Den **første** widgeten som spør i den tiden, blir koblet til appen din. Workeren kan ikke vite at det er din. En fremmed som spør jevnlig med en egen id, kan komme først. Da leser de tallene dine (streak, svar i dag, dagsmål, dagslogg), og koblingen varer for alltid. Din egen widget blir stående og vente, og appen sier likevel «koblet». Bekreftet med lokal test. | **Dempet** (du sa ja til forslag 2). «Koble fra alle widgeter» kutter alle koblinger, også en fremmeds. Selve vinduet tar fortsatt første widget som spør. |
| 4 | **Middels** | Widget-kobling | Alle med app-tokenet kan åpne et eget koblingsvindu. Neste gang din widget henter tall, flyttes den til den fremmede. Da viser widgeten deres tall (for eksempel streak 9999) til du kobler på nytt. Ingen data lekker, men widgeten din kan ødelegges om og om igjen. Bekreftet med lokal test. | **Rettet** (du sa ja til forslag 1). En koblet widget blir hos appen sin. + 1 test. |
| 5 | **Middels** | Worker, Azure | Azure-grensene (per dag og per måned) hadde samme svakhet som funn 1. | **Rettet** på samme måte. + 1 test. Du må sjekke prisnivået, se steg 2. |
| 6 | Lav | Widget | En kobling varer evig (ingen utløpstid), og appen har ingen knapp for å koble fra. | **Rettet** med knappen i forslag 2. + 5 tester. |
| 7 | Lav | Widget | Widgeten lager sin hemmelige id med `Math.random`. Den er ikke laget for hemmeligheter. Vanskelig å utnytte, men lett å gjøre riktig. | Åpen. Forslag 3 (må gjøres med widget-skillen). |
| 8 | Lav | GitHub Actions | `deploy-worker.yml` hadde ingen `permissions:`. Handlingen fra Cloudflare får Cloudflare-nøkkelen din, og den var bare festet til `v3`, en merkelapp som kan flyttes. | **Rettet.** `contents: read`, og handlingen er festet til en bestemt commit (v3.15.0). |
| 9 | Lav | GitHub Actions | Workeren deployes uten at Worker-testene kjøres først. Appen har tester foran deploy, Workeren har ikke. | Åpen. Forslag 4. |
| 10 | Lav | Klient | Lenken «Åpne appen min» ble bygget fra et pakkenavn Workeren sendte. Klienten sjekket bare tegnene, ikke at det var en installert nettapp. | **Rettet.** Bare pakkenavn for installerte nettapper godtas, som i Workeren. + test. |
| 11 | Lav | Worker, lager | Fremmede kan fylle KV med falske push-abonnement og widget-data (30 per minutt per IP). Det koster ikke penger. Men påminnelser og widget-synk kan stoppe for dagen. | Åpen. Godta, eller ta det sammen med forslag 6. |
| 12 | Lav | Klient | En lenke med `?widget=<id>` fra en fremmed gir spørsmålet «Koble hjemskjerm-widgeten til appen?». Svarer du OK, kan avsenderen lese øvingstallene dine. | Åpen. Trykk Avbryt hvis du ikke nettopp la til en widget selv. |
| 13 | Lav | GitHub | Secret scanning, push-vern og Dependabot-varsler er slått av. De er gratis for åpne repo. | Du må gjøre det, steg 4. |
| 14 | Info | Worker | Feil fra Anthropic (4xx) sendes videre til klienten slik de er. Ingen nøkler i dem. | Godta. |
| 15 | Info | Worker | Workeren lagrer nettleser-navn og hvordan appen ble åpnet i 14 til 60 dager (feilsøking av widget). Bare du kan lese det i Cloudflare. | Godta. Kan fjernes når widgeten virker stabilt. |
| 17 | Lav | Klient | `frame-ancestors 'none'` står i en `<meta>`-tagg. Nettlesere hopper over akkurat den regelen der. Appen kan derfor vises i en ramme på en annen nettside. GitHub Pages kan ikke sende regelen på riktig måte. Liten fare: appen har ingen innlogging, og knappen som kobler fra, spør først. Sett i nettleserens konsoll under prøven av knappen. | Åpen. Godta. |
| 16 | Info | Fra runde 2 | Fortsatt åpne: ukjente stier går til Claude-proxyen (#8), `debug:true` styres av klienten (#9), IPv6-adresser med `::` kan omgå grensen per IP (#10), e-postadressen din står i Worker-koden (#23). | Åpne. Funn 1 gjør #10 mindre viktig: dagsgrensen gjelder uansett IP. |

### Rest etter funn 1 og 2

- Kopien i minnet gjelder per Worker-instans. Cloudflare kan kjøre flere instanser, og en instans kan starte på nytt. Hver starter på null når KV er nede. Verste fall er derfor noen få dollar per dag.
- Mange kall samtidig kan gå litt over $1 før telleren rekker å stoppe dem.
- Funn 2 bygger på en antakelse: at Anthropic tar betalt for et kall som blir avbrutt. Jeg har ikke fått sjekket det. Tellingen er satt høyt med vilje. På en dag med mange tidsavbrudd kan du derfor nå dagsgrensen litt tidligere enn før.
- Helt presis telling krever en annen type lager (forslag 6).

## Dette er rettet

| Fil | Hva |
|---|---|
| `cloudflare-worker.js` | Kopi i minnet av dagsbudsjett, grense per IP og Azure-tellere. Høyeste verdi av KV og minnet brukes og skrives tilbake. |
| `cloudflare-worker.js` | Forsøk mot Anthropic som feiler uten svar, telles med høyeste mulige pris. |
| `cloudflare-worker.test.js` | 7 nye tester. Én gammel test er tilpasset (den brukte to ulike lagre i samme test). |
| `src/widget-link.js` + test | Bare pakkenavn for installerte nettapper i app-lenken. |
| `.github/workflows/deploy-worker.yml` | `permissions: contents: read`, Cloudflare-handlingen festet til commit. |
| `cloudflare-worker.js` + 3 tester | **Forslag 1:** en widget som er koblet til en app som fortsatt synker, flyttes ikke av et annet koblingsvindu. |
| `cloudflare-worker.js` | **Forslag 2:** nytt kall `forget`. Workeren sletter appens tall, så alle koblinger til den slutter å virke. |
| `src/screens/HomeScreen.jsx`, `src/widget-link.js`, `src/utils.jsx`, `src/App.jsx` + 3 tester | **Forslag 2:** knappen «Koble fra alle widgeter» under «Koble widget» i Brukerprofil. Spør først. Appen får ny hemmelig id, synker med en gang, og påminnelsene følger den nye id-en. Får den ikke kontakt, beholdes den gamle id-en. |

Ingen øvelser er rørt. Det eneste du ser i appen, er den nye knappen. Sett i nettleser på mobilbredde: knappen står under teksten til «Koble widget».

### Slik virker låsen og knappen for deg

- **Etter deploy, gjør dette én gang:** Brukerprofil → «Koble fra alle widgeter» → «Koble widget» → trykk ↻ på widgeten. Da er alle gamle koblinger borte, og widgeten din er låst til appen.
- Widgeten kan ikke lenger tas av andre mens appen din synker.
- **Ulempe:** installerer du appen på nytt eller bytter telefon, sitter widgeten fast på den gamle appen i opptil 14 dager. Fjern da widgeten fra hjemskjermen og legg til en ny.
- Ikke prøvd mot den ekte Workeren eller på telefonen. Bare lokale tester.

**Merk:** når grenen flettes til `main`, deployes Workeren av seg selv. Det er først da rettelsene i Workeren virker.

## Forslag (svar ja eller nei)

Forslag 1 og 2 fikk ja og er bygget. Forslag 3 til 6 venter på svar.

1. **(Ja, bygget.) Lås widgeten til appen din.** En widget som alt er koblet til en app med ferske data, kan ikke tas over av et annet koblingsvindu. Løser funn 4. Ulempe: bytter du telefon eller installerer appen på nytt, må du fjerne widgeten og legge til en ny (eller vente 14 dager). *Anbefaler ja.*
2. **(Ja, bygget.) Knapp «Koble fra alle widgeter» i Brukerprofil.** Appen lager en ny hemmelig id. Alle gamle koblinger slutter å virke, også en fremmed sin. Etterpå kobler du din egen widget på nytt. Gir deg en vei ut av funn 3 og 6. *Anbefaler ja.*
3. **Sikrere id i widgeten** (`crypto.getRandomValues` i stedet for `Math.random`). Gjøres med widget-skillen. Widgeten du har nå, beholder sin id. *Anbefaler ja, neste gang widgeten endres.*
4. **Kjør Worker-testene før Workeren deployes.** En egen test-jobb først, deploy bare hvis den er grønn. *Anbefaler ja.*
5. **Kjør `npm audit fix`** (bare trygge oppdateringer av bygg- og testverktøy). Se resultatet av prøven under «Avhengigheter».
6. **Flytt tellerne til en Durable Object.** Da blir budsjettet helt presist, også ved mange kall samtidig. Større jobb, og kan kreve betalt Cloudflare-plan. *Anbefaler nei nå, hvis du setter grensen hos Anthropic (steg 1).*

Funn 3 har ingen enkel full løsning uten at du må taste en kode eller at app og widget må være på samme nett. Med forslag 1 og 2 er resten liten: en fremmed må spørre Workeren døgnet rundt for å treffe vinduet ditt, får bare øvingstall, og du kan kaste dem ut.

## Dette må du gjøre selv

1. **Anthropic (viktigst).** Logg inn på console.anthropic.com. Under Billing og Limits: sett en månedlig utgiftsgrense du er komfortabel med (for eksempel $20), og slå av automatisk påfyll, eller sett det lavt. Da kan ingen feil i Workeren koste mer enn dette.
2. **Azure.** Åpne Speech-ressursen i Azure-portalen. Sjekk at prisnivået er **Free F0**. Da kan den ikke koste penger. Står det S0, si fra, så strammer vi grensene.
3. **Cloudflare.** Sjekk at API-tokenet GitHub bruker (`CLOUDFLARE_API_TOKEN`) bare har rettigheten «Edit Cloudflare Workers» for din ene konto. Har det mer, lag et nytt og smalere token og legg det inn i GitHub.
4. **GitHub.** I repoet: Settings → Code security. Slå på Secret scanning, Push protection og Dependabot alerts.
5. **Etter deploy:** koble fra og koble til widgeten én gang (se «Slik virker låsen og knappen for deg»).
6. **Si ja eller nei** til forslag 3 til 6.

## Avhengigheter

`npm audit --omit=dev`: **0 varsler** i koden appen kjører.
`npm audit` (alt): 23 varsler (2 kritiske, 8 høye, 11 moderate, 2 lave). Alle gjelder bygg- og testverktøy. De kritiske gjelder Windows og utviklingsserveren, ikke telefonen din eller den publiserte appen.

**Prøve av `npm audit fix` (forslag 5).** Kjørt lokalt og angret etterpå, ingenting er lagret i grenen:
- 23 varsler ble til 4 (alle moderate, i `minimatch` under `vite-plugin-pwa`).
- Bare `package-lock.json` endres. vite 8.0.13 → 8.4.4, vitest 4.1.11 → 4.1.12, eslint → 10.17.0.
- `npm test` 2230/2230 grønne, lint 0 feil, build grønn.
- Ikke prøvd på telefon. Bygget fikk 80 filer i stedet for 82, så appen bør åpnes én gang etter deploy.
- De 4 siste kan bare fjernes med `--force`, som setter `vite-plugin-pwa` **ned** til en eldre versjon. Ikke gjør det.
- Sier du ja til forslag 5, dekker det også PR 6 (vite).

Åpne Dependabot-PR-er (ingen er flettet). Ingen av dem har kjørt tester, fordi repoet ikke kjører tester på PR-er. Flettes en til `main`, stopper deploy av appen hvis testene feiler.

| PR | Hva | Vurdering |
|---|---|---|
| 6 | vite 8.0.13 → 8.3.0 | **Trygg å ta.** Liten oppdatering, fjerner de fleste varslene. |
| 10 | vitest 4 → 5 | Bare testverktøy. Kan tas, men stor versjon: sjekk at testene er grønne etterpå. |
| 9 | jsdom 29 → 30 | Bare testverktøy. Samme som over. |
| 2, 3 | actions/setup-node og actions/checkout 4 → 7 | Fra GitHub selv. Trolig trygge. Ta én om gangen og se at deploy går grønt. |
| 4, 5 | actions/deploy-pages 4 → 5 og upload-pages-artifact 3 → 5 | Hører sammen. Ta begge samtidig, ellers kan deploy feile. |
| 1 | cloudflare/wrangler-action 3 → 4 | **Vent.** Stor versjon av det som deployer Workeren. Kolliderer med festingen i denne grenen. Ta den for seg selv etterpå. |
| 7 | react 18 → 19 | **Ikke ta.** Stor versjon, og `react-dom` er ikke med i PR-en. Appen kan slutte å virke. |
| 8 | framer-motion 12 → 13 | **Vent.** Stor versjon av animasjonene. Trenger test på telefonen. |

## Hva sendes ut av telefonen

- **Til Workeren ved synk:** tilfeldig app-id, streak, dato, svar i dag, dagsmål, om dagens økt er gjort, dagslogg (sifre), måldato, widget-id-er, og hvordan appen ble startet. Ingen ord, ingen tekst, ikke navnet ditt.
- **Til Workeren ved påminnelser:** push-adressen fra nettleseren, klokkeslett og app-id.
- **Til Anthropic (via Workeren):** tekstene i AI-øvelsene.
- **Til Azure (via Workeren):** lydopptak og setningen du øver på uttale av.
- Ordbanken og resten av `localStorage` forlater aldri telefonen, bortsett fra sikkerhetskopien du selv eksporterer.

## Sjekket uten funn

- **Tilgang til AI-proxyen:** modell er låst til to modeller, maks 3000 tokens ut, maks 20 meldinger på 4000 tegn, system-prompt maks 6000 tegn. Bare godkjente felt sendes videre. `/voice` og uttale-coach har fast modell og prompt.
- **CORS:** eksakt Origin for alle POST. Widget-GET har ingen CORS-header, så andre nettsider kan ikke lese den.
- **Gjetting:** id-ene er 24 hex-tegn (96 bit). 60 forsøk i minuttet per IP rekker ikke langt. Svaret på en ukjent id røper ingenting.
- **Feilmeldinger:** Workeren logger feil fra Anthropic og Azure, men viser dem ikke (unntatt funn 14). Ingen nøkler eller interne adresser i svar.
- **Størrelse:** alle POST er kappet til 1,1 MB, også uten `Content-Length`. Widget-felt valideres og kappes.
- **Klient:** `?widget=` og `#widget=` godtar bare 24 hex-tegn og fjernes fra adressen med en gang. Ingen `window.open`, ingen `postMessage` mellom vinduer. Service workeren tar bare imot `SKIP_WAITING`. Varsler åpner alltid appens egen adresse.
- **CSP:** `default-src 'none'`, skript bare fra appen selv, nett bare til appen og Workeren. Unntak: `frame-ancestors`, se funn 17.
- **Bygg:** bare tre `VITE_`-verdier bakes inn (proxy-adresse, app-token, offentlig VAPID-nøkkel). Alle er offentlige av natur.
- **Workflows:** kjører bare på push til `main` og manuell start. PR-er fra andre får aldri tilgang til hemmeligheter. `deploy.yml` har smale rettigheter, og hemmelighetene gis bare til byggesteget.
- **Git:** søk i hele historikken etter nøkkelmønstre ga ingen treff. `.env.*` står nå i `.gitignore`.
