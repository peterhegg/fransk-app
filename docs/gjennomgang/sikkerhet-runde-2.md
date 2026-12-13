# Sikkerhetsrunde 2 (2026-12-13)

Gren: `claude/gj-sikkerhet-2`, kuttet fra `gjennomgang` 663027d og flettet med 849ae1b.
Gjennomgått med fire Sonnet-subagenter, én per område. Hvert funn er sjekket på nytt før det ble rettet.
Resultat: `npm test` 2154/2154 grønne, lint 0 feil, build grønn.

## Hva Peter må vite (kort)
- **21 av ordene dine har mistet en parentes i oversettelsen.** «å kjenne (noen/noe)» ble for eksempel til «å kjenne». Feilen er rettet. Disse 21 ordene får ikke parentesen tilbake av seg selv, og det trengs en egen reparasjon (se nederst). Tallet er målt mot STATIC_VOCAB i `peters-ordbank-2026-12-13.txt`. Ord du har skrevet selv kan ikke måles.
- **Du må selv legge til** linjene `.env.*` og `!.env.example` i `.gitignore`. Repoet er offentlig. En hook stopper Claude fra å skrive dette.
- Proxyen (Cloudflare Worker) må deployes på nytt etter Peters godkjenning for at worker-rettelsene skal virke.
- `npm audit`: 22 varsler, men **0 i koden appen kjører** (`--omit=dev`). Alle gjelder bygg- og testverktøy. Ikke farlig nå. Kan oppdateres senere.

## Funn sortert etter alvor

| # | Alvor | Område | Funn | Status |
|---|---|---|---|---|
| 1 | **Middels** | Ordbank-migrering | `migrateWord` (`utils.jsx`) kuttet en avsluttende parentes fra oversettelsen ved **hver** lasting. Den angret også WORD_FIXES for connaître. Gjaldt 146 STATIC_VOCAB-ord (også tysk «kennen») og egne ord. | **Rettet** av hovedøkt (MIDT-patch med test). 21 av Peters ord er allerede berørt, så det trengs en reparasjon. |
| 2 | **Middels** | Ordbank-import | JSON-import lagret felt uten typesjekk. For eksempel ble `{"fr":5}` lagret. Ordboka krasjet, og ved reload ga `loadWords` en tom bank som ble lagret over den gamle. Bare kopien i `-corrupt-backup` var igjen. | **Rettet**: `src/wordbank/import.js` (`sanitizeImportedWord`) + test |
| 3 | **Middels** | Worker | Push- og widget-rutene kjøres før rate limit, og tokenet er offentlig (ligger i klienten). Mange kall kan bruke opp KV-kvoten. Da virker ikke grensene lenger (fail-open), og budsjettet på $1/dag teller ikke. | **Rettet** (oppdrag 2): grense i minnet per IP, uten KV. Push/widget-skriving maks 30/min, widget-siden maks 60/min, begge før KV. De vanlige grensene har samme tall i minnet som reserve når KV-skriving feiler. Lengdetak på push-nøkler. Rest: grensen gjelder per Worker-instans, og budsjett-telleren kan fortsatt ikke skrives når kvoten er brukt opp. + 4 tester |
| 4 | **Middels** | Git | Vern av testdata (`.claude/testdata/`, `public/__*`) lå bare i lokal `.git/info/exclude`. En ny kloning kunne committe ordbanken til det offentlige repoet. | **Rettet** i `.gitignore`. `.env.*` gjenstår for Peter. |
| 5 | Lav | Worker | `/voice` slo opp språk i prototypekjeden. `constructor` ga Claude uten Pierre-personaen. | **Rettet** (`Object.hasOwn`) + test |
| 6 | Lav | Worker | JSON-body `null` ga 500 i stedet for 400. | **Rettet** + test |
| 7 | Lav | Worker | Push tillot alle `*.googleapis.com`, også lagringsbøtter. | **Rettet**: bare `fcm.googleapis.com` + test |
| 8 | Lav | Worker | Ukjente POST-stier (`/foo`) går til den generelle proxyen. | Åpen (krever sjekk av `PROXY_URL`-formen i klienten) |
| 9 | Lav | Worker | `debug:true` styres av klienten. Den gir rå Azure-svar og opptil 3 ekstra Azure-kall. Ingen nøkler lekker. | Åpen, foreslår å gate med `env.PRONOUNCE_DEBUG` |
| 10 | Lav | Worker | IPv6-adresser forkortet med `::` kan rotere rate-limit-nøkkelen innen en /64. | Åpen |
| 11 | Lav | Min egen setning | `profile.level` gikk rett inn i system-prompten. En manipulert backup kunne lime inn tekst. | **Rettet**: bare kjente nivåer (A1–C2) + test |
| 12 | Lav | AiFeedback | Den late regexen kuttet JSON ved `}` i teksten. Ikke-tekst-felt kunne gis til React. | **Rettet** + test |
| 13 | Lav | AI-ordforråd | `App.jsx` lagret AI-genererte ord uten typesjekk. | **Rettet** av hovedøkt (MIDT) |
| 14 | Lav | Lyttejakt | 6 ord eller flere, men 0 byggbare spørsmål (for eksempel samme betydning), ga hvit skjerm. | **Rettet**: viser «trenger flere ord» + test |
| 15 | Lav | Ordbank | Ødelagt `fransk-custom-cats` (`null` eller objekt) krasjet Ordbanken. | **Rettet** + test |
| 16 | Lav | Språk | `sprakappen-lang` = `constructor` ga hvit skjerm i hele appen (`languages/index.js`, `LANGUAGES[id]`). | Åpen, delt fil. Fiks: `Object.hasOwn(LANGUAGES, id)` på linje 22 og 36 |
| 17 | Lav | Spillrekorder | `loadRecord` godtar `Infinity`, negative tall og 0. En håndredigert backup kan låse en rekord for alltid. | Åpen, delt fil (`components/frame/gameRecord.js:32`). Fiks: `Number.isFinite(raw.score) && raw.score >= 0` |
| 18 | Lav | Tour | `tour/progress.js:77` krasjer på `null`-elementer i lagret svarlogg. | Åpen. Fiks: filtrer bort ikke-objekter |
| 19 | Lav | Sudoku | `isValidSave` sjekker ikke `clues` mot puslespillet. Et tuklet lagret brett kan gi en rekord på 1 sekund. | Åpen, bare ved manuell tukling |
| 20 | Lav | Migrering | Fonetikk v<2 overskriver egen uttale hvis en gammel backup uten migreringsnøkkel importeres. | Åpen, risiko bare ved import av svært gammel backup |
| 21 | Lav | Migrering | Unntak i migreringskode (ikke bare JSON-feil) gir `[]` fra `loadWords`, som så lagres. Kopien ligger i `-corrupt-backup`, men ingen skjerm gjenoppretter den. | Åpen, delt fil |
| 22 | Info | Git | `.wrangler/cache/wrangler-account.json` (Cloudflare-konto-id og navn, ingen token) ligger i den offentlige historikken. | Godta, eller skriv om historikken |
| 23 | Info | Worker | Repoet har en hardkodet e-post i VAPID. `deploy-worker.yml` mangler `permissions:`. Ingen `Vary: Origin`. | Info |
| 24 | Info | npm audit | 1 kritisk, 9 høye, 10 moderate, 2 lave. Alle gjelder bare utviklingsverktøy. | Bare rapport |

## Sjekket uten funn
- **Min egen setning:** feiler alltid lukket. Nettverksfeil, `!ok`, ugyldig JSON, manglende felt, `ok` som ikke er `true`, endret `fixed` eller `max_tokens`/`refusal` gir **aldri** «Riktig!» eller poeng. Kall går bare via `proxyFetch`. Modell er `claude-sonnet-4-6`, som er tillatt i worker, med 600 tokens. Peters tekst sendes som JSON-data, kappet til 200 tegn, og system-prompten sier at det er data. Rest: en «jailbroken» modell kan i teorien godkjenne feil. Prompten motvirker det.
- **XSS:** ingen `innerHTML`, `dangerouslySetInnerHTML`, `eval`, `new Function`, `javascript:` eller `href`/`src` fra data i `src`. `renderMessage` bygger bare React-elementer. Ordbank-tekst rendres som tekst. Ingen prototype pollution ved import.
- **Worker:**
  - Språkliste: bare fr-FR og de-CH (de-CH gir de-DE). Ukjent språk og prototypenøkler gir 400 før Azure eller Claude kalles. Azure-regionen valideres.
  - Ingen SSML.
  - Coach har fast modell og tokens. Modellisten og `max_tokens` er begrenset (3000), og bare godkjente felt sendes videre.
  - CORS sjekker eksakt Origin. Body er begrenset til 1,1 MB.
  - Upstream-feil logges, men vises ikke.
- **Nøkler:** ingen API-nøkler i `src`, `public` eller `index.html`. `wrangler.toml` har ingen hemmeligheter.
- **Spill:**
  - Rekorder tåler 19 typer ødelagte verdier.
  - Sudoku `isValidSave` tåler 21 typer ødelagte lagringer.
  - Tour-spurt `fransk-game-record-tourspurt-stage` er et modusnavn, ikke en indeks. Splitter valideres.
  - Ingen lagret indeks brukes mot en liste.
  - Alle nye skjermer bruker språk-proxyen for localStorage.
- **Migreringer:** poeng, `goal` og `catLocked`-kategori røres aldri av fonetikk v2/v3, grammatikk eller tysk form-fiks. Alle migreringer har versjonsnøkkel. De gamle ordbank-migreringene kjører bare for fransk.
- **public/ og git:** `git log --all -- 'public/__*'` er tom. Ingen fil med Peters ordbank er sporet, verken nå eller i historikken. `.claude/testdata/` er ikke sporet. `dist/` er ikke sporet.

## Commits på grenen
- `92df530` Worker: 400 på null-body, `Object.hasOwn` for /voice-språk, bare FCM for push
- `b9e78d2` Ordbank-import: dropp felt med feil type
- `5cbf288` `.gitignore`: testdata, worktrees, `settings.local.json`, `public/__*`
- AiFeedback-parsing, nivåsjekk i Min egen setning, Lyttejakt-vakt, vakt for egne kategorier (én commit hver)

## Reparasjon av de 21 ordene (bygget etter Peters ja)
`src/wordbank/paren-repair.js`, kalt fra `loadWords`:
- **Retter bare eksakte treff.** `no` settes tilbake til den innebygde teksten bare når lagret `no` er nøyaktig den innebygde teksten med én eller flere avsluttende parenteser kuttet. Kan teksten komme fra flere innebygde tekster, gjøres ingenting.
- **Rører bare `no`.** Poeng, `goal`, `cat`, `catLocked`, `id`, `phonetic`, `forms` og Peters egne ord er urørt.
- **Kjører én gang per språk.** Flagget er `fransk-paren-repair`, og de-CH får egen nøkkel via språk-proxyen. Fransk bruker STATIC_VOCAB, tysk bruker DE_STATIC_VOCAB.
- **Tar sikkerhetskopi først.** Lagret tekst kopieres til `<ordnøkkel>-paren-repair-backup` før første endring, og en eksisterende kopi overskrives aldri.
- **Testet** med falsk bank: kuttet ord, egne endringer, ikke-innebygde ord, riktige ord, tysk, ukjent språk, lagringsfeil og en full `loadWords`-runde.
- **Peters testdata:** 21 av 394 ord blir rettet (bare telling).
