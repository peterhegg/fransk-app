# Plan: gjennomgang av alle funksjoner

Start: 2026-12-13. Eier: hovedøkt. Integrasjonsgren: `gjennomgang` (ikke `main` før Peter sier ja).
Regler som gjelder alle: `REGLER.md`.

## Mål
1. Lett å bruke og nok læringsbytte per funksjon.
2. Tilbakemeldinger (rett/feil, prøv igjen, riktig svar).
3. Visuelt: farger/effekter ved rett og feil, telling av svar, tekst kortere og tydeligere.
4. Rød tråd: samme følelse overalt i appen.
5. Se om vi trenger nye funksjoner/øvelser (særlig spill).
6. Bedre enkeltfunksjoner. Se hvordan de henger sammen med resten, i lys og mørk modus.
7. Helt likt oppsett på alle språk (fransk, tysk-CH) og fremtidige språk.

## Økttre

```
Hovedøkt  (styrer nivå 2, filkø for delte filer, konsistens, Peter)
├── grunnmur     felles ramme + tokens + språktest        (Fase 0)
├── ordforrad    Gloser | Ordflervalg | Ordbank
├── skrive       Oversetting | Setningsbygging
├── grammatikk   Øvelser | Tabeller og teori | Flervalg
├── spill        Eksisterende A | Eksisterende B | Nye spill | Spillramme + highscore
├── uttale       Si ordet/setningen | Lytting
├── snakk-hjem   Snakk/rollespill/teksthjelp | Intervju (fr) | Hjem + Dagens økt + Øv-fane
└── sikkerhet    sikkerhet + bugg, etter hver fase og til slutt
        (hver funksjonsøkt kan starte egne oppgaveøkter: tekst, lys/mørk, språktest, tilbakemelding ...)
```

### Nivå 2 og modeller
| Økt | Oppgave | Modell |
|---|---|---|
| `grunnmur` | Tegne og bygge felles ramme, rett/feil-stil, effekter, innstillinger, språktest | Fable høy mens rammen tegnes → byttes ned til Opus medium |
| `ordforrad`, `skrive`, `grammatikk`, `spill`, `uttale`, `snakk-hjem` | Områdeledere. Kartlegger, deler ut, merger | Opus medium |
| funksjonsøkter (nivå 3) | Forbedre funksjonene | Sonnet medium. Opus medium for pedagogikk/spilldesign |
| oppgaveøkter (nivå 4) | Smale oppgaver | Sonnet lav/medium |
| `sikkerhet` | Sikkerhets- og buggjennomgang, retter | Opus medium per fase, høy til slutt |

Bytt ned så snart oppgaven som trengte tung modell er ferdig.

## Faser
**Fase 0 (nå).**
- `grunnmur` bygger felles grunnmur (under).
- `ordforrad`, `skrive`, `grammatikk`, `spill` gjør **kun kartlegging** (ingen kodeendringer): vurderer hver funksjon mot sjekklisten i `REGLER.md` §7, finner felles problemer, foreslår forbedringer. Rapporterer til hovedøkt. Hovedøkt samler det felles og gir det til `grunnmur`.
**Fase 1.** Når grunnmuren er merget inn i `gjennomgang`: Ordforråd, Skrive, Grammatikk, Spill flytter over til felles ramme og forbedres (Peters prioritet). `sikkerhet` kjører etter hvert område.
**Fase 2.** Uttale og lytting, Snakk og Hjem.
**Fase 3.** Hovedøkt: konsistensrevisjon, språkparitet, lys/mørk-kontrast, full sikkerhetsrunde. Peter får eksempler → ja → merge til `main` + deploy.

## Grunnmur (fase 0, `grunnmur`)
1. Inventar av alle øvelsesskjermer: hvilken ramme hver bruker i dag, hva som er hardkodet til fransk.
2. **Felles ramme** for vanlige øvelser: topp (tilbake, tittel, tynn fremdriftslinje), oppgavetekst, svarfelt, rett/feil-boks, Neste, resultatskjerm, avslutt-dialog. Eget lett skall for spill (samme farger/knapper/rett-feil).
3. **Rett/feil-stil**: grønn med hake / rød med kryss, tokens for lys og mørk, animasjon (glimt/risting), lyd (dempes under TTS), vibrasjon (feature-detect), bryter i innstillinger.
4. **Prøv igjen én gang**, så riktig svar. Hook/komponent, ikke kopiert per skjerm.
5. **Tekst:** liste med standardformuleringer for oppgavetyper (norsk, én setning). Legges i én fil.
6. **Lesbarhet:** større skrift + luft som token, bryter for dysleksifont (Lexend), `SpeakableWord`-komponent med trykk-for-lyd.
7. **Språktest** som sammenligner `fr` og `de-CH` konfig + øvelsesregister og feiler ved avvik. Mal + sjekkliste for nytt språk i `docs/gjennomgang/NYTT-SPRAK.md`.
8. **Kontrastmåler**: skript/test som måler tekst/bakgrunn for sentrale tokens i lys og mørk.
9. Overlever data: ingen endring av lagringsnøkler uten migrering.
Ferdig når: 1 øvelse per type er flyttet som bevis, test/lint/build grønne, skjermbilder lys+mørk, fr+de-CH.

## Spill (Peters ønsker)
- Behold de 5 eksisterende (minst det). Se på hva som mangler av læringsspill.
- **Foreslå 10 nye spill** (kort beskrivelse, hva det trener, tid å bygge, passer det A1/A2 + dysleksi). Peter likte **galgespill** og **lyttespill**. Ikke bygg før Peter har valgt.
- Egen highscore per spill. Ingen ordpoeng.

## Sikkerhet og bugg (`sikkerhet`)
- Går gjennom diffen per fase mot `gjennomgang`: skills `bugreview` og `sikkerhetsanalyse` kan brukes.
- Sjekker: XSS fra AI-svar, proxy/Worker-validering, hemmeligheter i klientkode, localStorage-migrering og datatap, feil i nye lyd/vibrasjon-API-er, offline/PWA-cache, krasj, tilbakegang i tester, race conditions i økter.
- Retter selv på egen gren (kutt fra `gjennomgang` etter at området er merget), og rapporterer til hovedøkt. Rører ikke et område mens det området har en aktiv økt.

## Hovedøkt-ansvar
- Filkø for delte filer. Registrering av nye skjermer.
- Etter hver fase: konsistensrevisjon (grep etter avvik fra felles ramme, tekst, farger), skjermbilder, rapport til Peter.
- Peter spørres kun ved **veldig store ting**: fjerne/slå sammen øvelse, endre læringsmåte, endre lagrede data, merge/deploy. Da: kort, tydelig, dagligdagse ord.

## Verktøy og plugins per oppgave
Kan endres underveis (se «Endre underveis» under). Skills startes med Skill-verktøyet.

| Oppgave | Bruk | Merknad |
|---|---|---|
| Kartlegge kode, finne hardkodet fransk | Read/Grep, `Explore`-agent (kun lesing) | Sonnet. Ingen endringer. |
| Vurdere hvor lett en funksjon er å bruke | `design:design-critique` + skjermbilder | Mobilvisning (375×812), lys og mørk. |
| Tilgjengelighet, dysleksi, kontrast | `design:accessibility-review` + egen kontrasttest (vitest, bygges av `grunnmur`) | Kontrasten måles, ikke bare vurderes. |
| Tekst i øvelser (kort norsk, én setning) | `design:ux-copy` | Resultatet legges i standardformuleringer-filen. |
| Felles ramme, tokens, lys/mørk-farger | `design:design-system`, `src/design-system.css` | Kun `grunnmur` endrer. |
| Se appen, ta skjermbilder, lys/mørk | Innebygd nettleser: `preview_start`, `resize_window` (mobil + `colorScheme`), `computer`/`get_page_text` | Aldri mikrofon. Aldri les `.env`. Falske testdata. |
| Starte appen lokalt | skill `run` + `preview_start` | Vite dev-server. |
| Ideer og rangering av nye spill/øvelser | `product-management:brainstorm`, `product-management:product-brainstorming`, `WebSearch` ved behov | Kun forslag. Skisser kan vises med `visualize`-widget. |
| Beskrive et nytt spill Peter har valgt | `product-management:write-spec` | Først etter Peters valg. |
| Opprydding og kvalitet etter en økt | skills `simplify`, `code-review` (medium) | Før merge opp. |
| Finne og rette bugger | skill `bugreview`, `engineering:debug` | `sikkerhet` + hver funksjonsøkt. |
| Sikkerhet | skills `sikkerhetsanalyse`, `security-review` | `sikkerhet`-økten. |
| Tester | `vitest` (`npm test`), `engineering:testing-strategy`, `npm run lint`, `npm run build` | Grønt før merge opp. |
| Språkparitet fr / de-CH | Egen vitest-test fra `grunnmur` | Feiler ved avvik. |
| AI-kall (Snakk, Tutor, rollespill) | skill `claude-api` | Kun `snakk-hjem`. Alt via Cloudflare-proxyen. |
| Teknisk gjeld | `engineering:tech-debt` | Kun rapport, ingen refaktorering uten avtale. |
| Før merge til main og deploy | `engineering:deploy-checklist` | Kun hovedøkt, etter Peters ja. |

**Ikke brukt:** Figma (ingen Figma-fil), iOS-simulator (Peter bruker Android), Claude i Chrome og datastyring (kun hvis Peter ber om det).

**Valgfrie plugins, ikke installert (krever Peters ja):** `A11y Enforcer` (WCAG-sjekk av React-kode, kontrast; community), `UI Design Review` (UXKIN, designgjennomgang av skjermbilder; community), `Spec Security Review` (Trackmind, sikkerhetsgjennomgang; community), `Axe Accessibility` (Deque, sender kode til ekstern tjeneste; kun hvis Peter ønsker det). Nytte: dobbeltsjekk av kontrast og tilgjengelighet. Risiko: tredjepart, ikke vurdert av oss. Standard: ikke bruk.

### Endre underveis
- En økt som ser behov for et annet verktøy sender MIDT til overordnet: hva, hvorfor, hvilken oppgave.
- Overordnet godkjenner innenfor eget område. Nytt plugin, tredjepartstjeneste eller noe som sender kode ut av maskinen går til hovedøkt, og til Peter hvis det må installeres.
- Hovedøkt oppdaterer tabellen over og skriver en linje i statusloggen.

## Statuslogg (hovedøkt oppdaterer)
- 2026-12-13: plan skrevet, `gjennomgang`-gren opprettet fra `main` (57a378c).
- 2026-12-13: første oppstartsforsøk feilet. Årsak: macOS blokkerte Claude Desktop fra å lese `~/Documents` (git-oppsettet ble «ikke lesbart»). Peter ga Claude tilgang til Documents og startet appen på nytt. Feilsøkingen mot `extensions.worktreeconfig` var feil spor.
- 2026-12-13 ca. 14:25: fase 0 startet på nytt og virker. Kjører: `grunnmur` (Fable → Opus), `ordforrad`, `skrive`, `grammatikk` (Sonnet), `spill` (Opus/Sonnet). Alle fire kartlegginger ferdige og lagt i `docs/gjennomgang/kartlegging-*.md`. `gjennomgang` har fått `origin/main` (931b59d) slik at `--ff-only` virker for nye økter.
- 2026-12-13: første endringer i fase 1: Ordbank-pakken (ordforrad, 6fd410a) flettet inn i `gjennomgang`; test 383/383, lint 0 feil, build OK. Skrive 1a (språk/inndatafelt/trykkflater/kontrast) og Spill Sudoku-feilretting pågår. Grunnmur bygger ramme.
- Reglen fra Peter: GO gis automatisk så lenge endringen ikke er veldig stor (læringsmåte, fjerne/slå sammen øvelser, lagrede data, merge/deploy).
- 2026-12-13: verktøy- og plugin-tabell lagt til (Peters ønske).
- 2026-12-13 kveld: fase 0 ferdig og flettet. Grunnmur (ramme, tokens, effekter, 4 øvelser flyttet, språktest, kontrasttest) flettet. Skrive 1a + ordrekkefølge + tyske substantiv, Grammatikk G1/G2/G3/G8-deler, Spill Sudoku-fiks + spec for 4 nye spill (Lyttejakt, Galgespill-syklist, Hør tallet, Tour-spurt) flettet. Sikkerhet runde 1 flettet: to høye funn (datatap ved import på ny enhet, rød språktest) rettet; Rediger-duplikat (Ordforråd) og Sudoku-gjenopptak (Spill) gjenstår. Nye økter: `dra-sortere` (dra for å sortere lister, brukervennlighetsfunn).
- Gjenstår: Spillskall (highscore-hook, start-/resultatskjerm) fra grunnmur; Ordforråd B–D; Grammatikk G4–G5 og felles kø-hook (grunnmur); 4 nye spill; tilbake-knapp via avslutt-spørsmål; Dagens økt/anbefalinger for tysk (paritetsgap, egen økt); uttale og snakk-hjem (fase 2); tysk grammatikkinnhold (fase 3); full sikkerhetsrunde; Peter godkjenner; merge og deploy.

## Før deploy: Worker og Peters egen testing
- **Cloudflare Worker må deployes** (`cloudflare-worker.js`, ikke gjort): språk-allowlist (fr-FR standard, de-CH → de-DE), ukjent språk gir 400, `callAzure` bruker valgt locale, ny `COACH_SYSTEM_DE` (ß → ss). Rettekort på norsk i Snakk fritt (P2) ligger i samme `cloudflare-worker.js`. NB: `deploy-worker.yml` deployer Worker AUTOMATISK ved push til `main`, så Worker går ut samtidig med merge. Deploy Worker før eller samtidig med appen (gammel Worker gir tysk ingen score).
- **Peter tester selv:** ekte mikrofon + Azure (særlig ss/ß i tyske setninger), tastatur i Historiediktat på telefon, nye tyske lydtips (`src/pronunciation/sounds.js`), ekte AI i Oversett setningen (alternativer), dra-sortering og tilbake-knapp på Android.
- **Ikke avklart:** Bøyningstabell (skjule formen), Ordstokken (poeng/uttale), Enter i Historiediktat sjekker alt, markør i diktat hopper for tidlig, U6 (feil kort tilbake i diktat), S6 og P3 (Snakk).

## Opprydding til slutt (lav hast)
- `utils.jsx` `renderMessage`: LÆRT/FEIL/GLOSE-linjer har fast 14 px; i dag overstyrt med CSS i `snakk-chat.css`. Rett i utils.
- 9 gamle lint-varsler (bl.a. SaySentenceScreen, SayWordScreen, utils.jsx).
- Subagent-worktrees `.claude/worktrees/agent-*` ligger igjen (`agent-a35fe8bfdb96008c1` har forkastede ucommittede endringer): slett etter at alt er flettet.
- Ikke testet i bruk: Intervju og Øv, ekte mikrofon/AI, Android-tastatur.

## Ordlister: rettet, og små valg til Peter (usikre ord, ikke endret)
- Rettet 2026-12-13 (`word-fixes-data.js`, migrering v3): ca. 70 lydskrifter, 80 norske tekster, 20 franske former, ca. 200 verbbøyninger (norsk), ca. 160 kategorier i `VOCAB_CAT_MAP`. Migreringen endrer bare verdier som er helt like en kjent feil; poeng, mål, lagret kategori og id røres ikke.
- Peters importfil: IKKE importer `ordbank-rettet.txt` (poeng settes tilbake). De 9 kategoriene (`kategorier-rettet.txt`) rettes nå av appen selv (migrering v4, `CATEGORY_FIXES`): bare når kategorien er nøyaktig den kjente feilen, og for Tour-ordene bare når målet er `tdf`. Ingen import nødvendig.
- Merk: flere norske svar er nå bestemt form («året»). «år» gir «nesten» (som «leilighet» for «leiligheten» i dag).
- Usikre ord til Peter: (1) rouleur = «rulleren» → «flatkjøreren»? (2) Luz Ardiden «lyz ardidæ» eller «lyz ardidæn»? (3) n'importe = «uansett»: beholde? (4) «restauranten (flertall)» → «restaurantene» i hele appen? (5) sprinter = «spurteren / å spurte» i ett kort: beholde?

## Spørsmål til Peter om spill (fra dysleksi-revisjonen)

Endrer læringsmåten, så ikke bygget uten Peters ja:
- Memory: feil par vises 2 sekunder i stedet for 0,9.
- Tidspress: resultatskjerm med liste over bommede ord og lyd.
- Tre mindre forslag under «Kan vurderes» i `dysleksi-funn-spill.md` (notatmappen).
- Historiediktat: Enter retter alt fra første felt (svarsjekk).
- AI-svar kan trykkes for lyd (krever endret AI-instruks).
- Lyd på svarvalg før svar.

## Små spørsmål til Peter: «Du er kommentatoren» (fransk)

Ingenting er endret før Peter svarer. Fra språkgranskingen av de 21 malene:
1. f10 «L'échappée a deux minutes d'avance.»: norsk sier «foran feltet», men «sur le peloton» står ikke på fransk. Legge til på fransk, eller endre norsk?
2. f17: norsk gjentar «foran» («er foran» + «foran feltet»). Bruke «er i tet» i hva-feltet?
3. f15: norsk «gir opp». Sykkelspråk er «bryter».
4. f07: også godta «Lentement, les coureurs montent le col.»?
5. f09: også godta «Vers l'arrivée, le Suisse descend très vite.»?
6. f20: «dans la montagne». TV sier oftere «en montagne».

## Flere spørsmål til Peter fra dysleksi-revisjonen (ikke endret)

- Bygg setningen leser opp automatisk ved «Sjekk» og «Gi opp», også når autoavspilling er av. Skal den følge autoavspilling-valget?
- Huskeregel i AI-svar: størrelse og stil (rettet til lesbar skrift, ingen kursiv).
- Franske teoritekster er lange og har ikke lyd (feil i lydskrift rettes av Grammatikk).
- Peter må teste på ekte telefon: skjermtastatur over svarfelt/knapp, tekststørrelse, lyd ved trykk, vibrasjon, effektbryteren.

## Spørsmål til Peter: franske teoritekster (ikke endret)

Fra gjennomgangen av `src/fr_grammar_lessons.js` (linjenummer i filen):
- 113: «Vi sier ‹spiste› for alt» er forenklet.
- 131: «stedslys» er et merkelig ord. «Stemning» eller «scenelys»?
- 161: «Det skal begynne å regne». Heller «Det kommer til å regne»?
- 167: Futur simple kalles «formell og litterær», men brukes også i tale.
- 286: Partisippet bøyes ikke alltid ved refleksive verb.
- 307: «ingen nøytrum» kan skrives «ikke noe nøytrum».
- 330: «-sion» nevnes uten eksempel.
- 411: «Norsk har bare to former», men det har også flertall.
- 500: «å hete» og «å huske» er refleksive på fransk, ikke på norsk.

## Beslutninger Peter må ta før deploy (fra sikkerhetsrunde 2 og helhetsgjennomgangen)

- Reparere 21 av Peters ord der parentesen i norsk betydning er kuttet av en gammel feil? (Engangsmigrering: setter `no` tilbake bare når lagret verdi er nøyaktig den innebygde uten parentes.)
- Rekord per brettstørrelse i Memory og Kryssord? (Endrer lagrede rekorder: eksisterende rekord beholdes for standardstørrelsen.)
- Worker: push- og widget-rutene kjører før rate limit. Løsning velges av Sikkerhet; Worker deployes først etter Peters godkjenning.
- Peter må selv utvide ignorer-listen i .gitignore for hemmelighetsfiler (se sikkerhet-runde-2.md, repoet er offentlig).
