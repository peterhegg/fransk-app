# Felles regler for alle økter i funksjonsgjennomgangen

Les denne først. Gjelder alle nivåer. Les også `PLAN.md` i samme mappe.

## 1. Hvem styrer hvem
- Nivå 1: **hovedøkt** (Peter snakker med denne). Styrer nivå 2.
- Nivå 2: områdeledere (`grunnmur`, `ordforrad`, `skrive`, `grammatikk`, `spill`, `uttale`, `snakk-hjem`) + `sikkerhet`.
- Nivå 3: funksjonsøkter. Startes av en områdeleder. Én funksjon (eller 2–3 nære) per økt.
- Nivå 4: oppgaveøkter. Startes av en funksjonsøkt. Én smal oppgave (tekst, lys/mørk, språktest, tilbakemelding osv.).
- Hver økt har **én** overordnet (`startedBy` i `get_session` med "self"). Du tar kun imot ordre fra den, og fra Peter.
- Overordnet **eier sine barn**: starter dem, gir GO, stopper dem (`stop_session`), leser diffen deres, merger dem, og er **ikke ferdig før alle barn er ferdige og merget**.
- Kan du ikke starte økter selv (verktøyet mangler eller nektes): bruk subagenter (Agent) til samme oppdeling og si fra til overordnet.
- Aldri ta kontakt med søsken-økter direkte om filer. Spør overordnet.

## 2. Rapportering (SendMessage til overordnet)
Meldingens første linje = én tydelig setning. Bruk disse tre:
1. **START** før du rører noe: omfang, hvilke filer du vil endre, modell, plan i 3–6 punkt. Vent på **GO** fra overordnet. Kartlegging (kun lesing) kan starte uten å vente.
2. **MIDT** etter hver milepæl, og **før du rører en delt fil** (se 4). Kort status + hva som kommer.
3. **SLUTT**: hva er gjort (kort), grener/commits, resultat av `npm test`, `npm run lint`, `npm run build`, skjermbilder (sti), åpne spørsmål, **alt som endrer hvordan en øvelse lærer bort** (se 6).
Overordnet svarer GO / VENT / ENDRE. Ikke gå videre uten svar på delte filer eller endringer av læringsmåte.

## 3. Grener og git
- Integrasjonsgren: `gjennomgang` (hovedøkt eier). Din worktree kuttes fra overordnets gren.
- Kjør `npm ci` i ny worktree før du bygger/tester.
- Merge **opp** til overordnet først når `npm test`, `npm run lint` og `npm run build` er grønne.
- **Aldri** merge til `main`, aldri push, aldri deploy. Peter godkjenner til slutt.
- Commit ofte med korte meldinger på engelsk. Slutt med linjen: `Co-Authored-By: Claude <noreply@anthropic.com>` (bruk modellnavnet økten faktisk kjører).

## 4. Delte filer (kun `grunnmur` og hovedøkt rører dem)
`src/App.jsx`, `src/design-system.css`, `src/exercises.jsx`, `src/constants.js`, `src/utils.jsx`, `src/content.js`, `src/languages/*`, felles rammekomponenter i `src/components/frame/*`, `src/screens/OvelserScreen.jsx`, `src/screens/HomeScreen.jsx`.
- Trenger du en endring der: send MIDT-melding med eksakt endring. Hovedøkt legger den i kø og gjør den (eller ber `grunnmur`).
- Nye skjermer/spill må registreres i `exercises.jsx`/`App.jsx`: be hovedøkt om det.
- Egen CSS: legg i egen fil under `src/styles/<område>.css`. Ikke rediger `design-system.css`.
- Ellers: rør bare skjermene som hører til din funksjon.

## 5. Beslutninger fra Peter (gjelder alle)
**Omfang:** hele appen (Ordforråd, Uttale og lytting, Skrive, Grammatikk, Spill, Snakk, Hjem).
**Læringsmåte:** foreslå først. Utseende, farger, tekst, tellere kan endres fritt. Alt som endrer *hvordan man lærer* (f.eks. skrive av ordet selv) → forslag til overordnet, vent på Peters ja via hovedøkt.
**Rett/feil:** grønn/rød + ikon (hake/kryss), samme overalt, riktig i lys og mørk modus. Kontrast måles.
**Ved feil:** prøv igjen én gang. Etter andre feil vises riktig svar. (Ikke i spill med tid.)
**Telling:** tynn **fremdriftslinje** (ikke prikker).
**Effekter:** animasjon + lyd + vibrasjon, med bryter i innstillinger. Lyden dempes mens TTS/uttale spiller. Peter bruker **Android**, vibrasjon virker (`navigator.vibrate`), men feature-detect.
**Rød tråd:** felles ramme for vanlige øvelser (topp med tilbake/tittel/fremdriftslinje, oppgavetekst, svarfelt, rett/feil-boks, Neste, resultat). Spill har egen litt annerledes ramme, men samme farger, rett/feil og knapper.
**Tekst:** én kort norsk setning per oppgave. Samme ordlyd for samme oppgavetype i alle øvelser og språk (se standardformuleringer i `PLAN.md` når de finnes).
**Lesbarhet (dysleksi):** større skrift og mer luft; bryter for dysleksivennlig font i innstillinger (`@fontsource-variable/lexend` er allerede installert); trykk-for-lyd på alle fremmedord.
**Lys/mørk:** test begge i hver økt, med kontrastmåling.
**Språk:** én felles kode, språkdata fra språkfilen. Automatisk test feiler hvis fransk og tysk (de-CH) avviker. Samme oppsett og samme rett/feil-farger, men hvert språk beholder sin fargeprofil. Mal + sjekkliste + test for fremtidige språk.
**Spill:** behold alle 5 (Memory, Tidspress, Kategorisortering, Kryssord, Sudoku). Egen highscore per spill, **ingen** ordpoeng. Foreslå 10 nye spill; Peter likte galgespill og lyttespill. Bygg ingenting nytt før Peter har valgt.
**Nye øvelser** i andre områder: foreslå etter kartlegging, ikke bygg før ja.
**Prioritet:** Ordforråd, Skrive, Grammatikk, Spill først.
**Testing:** falske svar/testdata. Ingen ekte AI- eller Azure-kall. Peter tester AI-delene selv til slutt.
**Avslutning:** Peter godkjenner samlet. Ingen merge til main og ingen deploy før da.

## 6. Harde regler (aldri brudd)
- Aldri les eller skriv `.env`, `.env.*` eller filer med nøkler. Aldri vis nøkler.
- Kode, variabelnavn, kommentarer og kodestrenger på **engelsk**. Tekst brukeren ser er **norsk**.
- Aldri fjern, skjul eller slå sammen øvelser. Ikke endre hvordan de virker uten Peters ja. Peter bruker bevisst å skrive av ord og tall (dysleksi). Vern: Dagens gloser fase 0, Daglig grammatikk, Generert flervalg, Grammatikkflervalg, Oversett grammatikken, Tallsudoku.
- Aldri tap av data: lagret ord, poeng og framgang (localStorage). Endrer du en lagringsnøkkel eller form: skriv migrering + test. Eksisterende nøkler beholdes.
- Alle AI-kall går via Cloudflare-proxyen (`VITE_PROXY_URL`). Aldri direkte mot Anthropic fra klienten.
- Aldri utløs mikrofon i den innebygde nettleseren (macOS spør Peter). Test uten mikrofon.
- Ikke legg til docstrings/kommentarer i kode du ikke endret. Hold differ små og fokuserte.
- Fransk-spesifikke ting skal ikke lekke inn i tysk (og omvendt). Tekst som nevner språket hentes fra språkfilen, aldri hardkodet.

- **Språk i chat:** svar og rapporter til Peter og til hovedøkten alltid på norsk (korte, enkle ord). Kode, kommentarer og kodestrenger er på engelsk. (Peter, 2026-12-13)

## 7. Kvalitetssjekkliste per funksjon
Svar på dette i SLUTT-rapporten, kort:
1. Lett å bruke? (første trykk, tydelig hva man skal gjøre, store trykkflater)
2. Gir den læringsbytte? (hva trener den, mangler noe)
3. Tilbakemelding ved rett/feil: farge + ikon + animasjon/lyd/vibrasjon, prøv-igjen, riktig svar vist.
4. Fremdriftslinje og resultat.
5. Tekst: kort, norsk, standardformuleringer.
6. Lys og mørk modus, kontrast OK. Skjermbilder begge.
7. Fransk og tysk identisk oppsett (test grønn).
8. Trykk-for-lyd på fremmedord, dysleksi-tilpasning.
9. Tester, lint og build grønne. Ingen datatap.
10. Forslag til forbedringer/nye øvelser (kun forslag).
11. **Brukervennlighet i bruk** (Peter, 2026-12-13): tenk på hvordan det føles å bruke funksjonen med tommelen på mobil (375×812). Færre trykk, større treffflater (minst 44 px), gester der de er raskere (f.eks. dra for å flytte et element i en liste i stedet for å trykke pil opp/ned mange ganger), ingen skjulte handlinger, rask tilbakemelding. Test funksjonen faktisk i bruk i nettleseren (spill: spill gjennom en runde), ikke bare les koden. Skriv funn som «Brukervennlighet» i rapporten.

## 8. Verktøy og plugins
Bruk verktøyene i tabellen «Verktøy og plugins per oppgave» i `PLAN.md`. Trenger du noe annet: send MIDT til overordnet med hva og hvorfor. Ikke installer plugins selv. Ikke send kode eller data til eksterne tjenester uten at hovedøkt har sagt ja.
