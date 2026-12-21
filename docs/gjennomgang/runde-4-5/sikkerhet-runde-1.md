# Sikkerhetsanalyse runde 1 — Språkappen (fransk-app / L'Atelier)

Uavhengig, read-only. Ingen eksisterende rapporter lest. Ingen secrets lest (`.env`/`.dev.vars` ikke åpnet). Alt under er verifisert mot kode på `main` (HEAD 975f092).

## Kartlegging

**Stack:** React 18 + Vite 8 + framer-motion, `vite-plugin-pwa` (injectManifest, egen `src/sw.js`), ingen backend. Deploy: push `main` → GitHub Actions (lint, test, build) → GitHub Pages på `https://peterhegg.github.io/fransk-app/`. Repoet er offentlig (`github.com/peterhegg/fransk-app`).

**Dataflyt:** klienten → `proxyFetch` (`src/api.js`) → Cloudflare Worker `fransk-proxy.peterhegg.workers.dev` → Anthropic (`/` generell, `/voice`, `/pronounce/coach`) og Azure Speech (`/pronounce` STT/uttale, `/tts`). Worker har også `/push/*` (Web Push, VAPID, cron hver time), `/widget/sync`, `/widget/pair` og en offentlig `GET /widget/<24 hex>` for Android-widget. Lagring: localStorage i klient (namespacet per språk via Proxy, `src/storage-namespace.js`), Cache Storage for TTS-klipp, én KV-namespace (`RATE_LIMIT_KV`) i Worker til rate limit, budsjett, Azure-/TTS-tellere, push-abonnement, widget-data.

**Eksisterende kontroller:** Origin-allowlist (`PROD_ORIGIN` + valgfri `DEV_ORIGIN`), delt `X-App-Token`, modell-allowlist, `max_tokens` ≤ 3000, meldingstall/-lengde-grenser, kappet bodylesing (1,1 MB), rate limit per IP (minutt, KV + per-isolate minne), daglig IP-grense (200), globalt dagsbudsjett $1 (Oslo-dato), egne Azure-/TTS-tak (dag/måned), allowlist for push-endepunkt-verter, `meta`-CSP, `script-src 'self'`.

**Vektet tungt:** Worker (auth, kostnad, KV-nedbrytning, widget/push), CI/CD, CSP/PWA, backup/import, XSS-sinks, localStorage-parsing.
**Utelatt/lett:** innholdsfiler (`static_vocab`, grammatikk, `sim/`), designsystem-CSS, rene UI-skjermer uten nettverk/HTML-sinks, `docs/`, `node_modules`.

**Verifisert OK (ikke funn):**
- Ingen `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`document.write`/`window.open`/dynamiske `href`/`src` fra ikke-tillitsverdig data i `src/`. AI-svar rendres som React-tekst.
- Ingen secrets i git-historikken (søkt etter `sk-ant-`, tokens, VAPID-privatnøkkel; ingen `.env`-filer noen gang committet utenom `.env.example`).
- `npm audit --omit=dev`: 0 sårbarheter i produksjonsavhengigheter.
- Web Push-krypto (`encryptPushPayload`, `hkdf`, VAPID-JWT) følger RFC 8291/8188/8292; ny salt og ephemeral nøkkel per melding.
- SSRF-vern på push-endepunkt (`isPushEndpoint`, `cloudflare-worker.js:1018-1029`) er korrekt (hostname-sjekk via `URL`, `https`).
- SSML i `/tts` er XML-escapet; stemme og språk er allowlist (`:444-446, 477-484`).
- Backup-import filtrerer nøkler via `isAppKey` (kan ikke skrive `__proto__` eller andre apps nøkler) og krever strengverdier (`src/backup.js:57-76`).
- Widget-ID valideres strengt (`/^[a-f0-9]{24}$/`) både i Worker og klient; `#widget=`-hash og `?widget=` parses med streng regex; `intent://`-lenker bygges bare med validert pakkenavn (`widget-link.js:99-103`).
- Service worker cacher bare precache + `/img/photos/*.webp`; API-kall og TTS-klipp (Cache Storage, egen nøkkel) går ikke gjennom SW-ruter.

---

## Funn

### HØY

**[HØY] Delt `X-App-Token` er kompilert inn i den offentlige bundlen — ingen reell autentisering; Worker er en åpen LLM-/Azure-proxy og budsjettet kan brennes av hvem som helst**
Fil: `.github/workflows/deploy.yml:44-56`, `src/constants.js:2`, `src/api.js:19`, `cloudflare-worker.js:1431-1456, 1546-1563`

Beskrivelse: `VITE_APP_TOKEN` bygges inn i JS-bundlen (alle `VITE_*` er public) og sendes som `X-App-Token`. Den eneste «hemmeligheten» som beskytter Worker ligger altså i en offentlig fil. `Origin`-sjekken (`:1431`) stopper kun nettlesere; `curl -H "Origin: https://peterhegg.github.io" -H "X-App-Token: <fra bundle>"` passerer begge. Konsekvenser:
1. Generell rute (`:1546-1563`) tar vilkårlig `system` (≤6000 tegn) og `messages` (20 × 4000 tegn) mot `claude-sonnet-4-6` med `max_tokens` 3000: gratis, ubegrenset-innhold LLM-tilgang på eierens regning, opp til $1/dag (≈ $365/år) pluss overskudd (se funn om budsjett-TOCTOU).
2. Budsjettet (`DAILY_BUDGET_USD = 1.00`) er globalt: en angriper som bruker opp det (≈ 8 forespørsler à $0,13 worst case) gir eieren 429 «Daglig grense er nådd» resten av dagen, hver dag. Per-IP-grensene (20/min, 200/dag) hjelper ikke mot flere IP-er/IPv6-/64-er.
3. Azure-takene (`AZURE_DAILY_CALLS` 400, `TTS_DAILY_CALLS` 600, månedlige sekund-/tegntak) deles likt: én angriper kan tømme månedskvoten og slå av uttale-scoring og nevral tale for resten av måneden.
4. `/pronounce` og `/tts` bruker Azure-nøkkelen; med bildet av betalt tier koster det penger.

```js
// cloudflare-worker.js:1453
const token = request.headers.get("X-App-Token");
if (!env.CLIENT_TOKEN || token !== env.CLIENT_TOKEN) { /* 403 */ }
```
```yaml
# deploy.yml:44
- run: npm run build
  env:
    VITE_APP_TOKEN: ${{ secrets.VITE_APP_TOKEN }}   # → ends up in dist/assets/*.js
```

Anbefalt fix (i prioritert rekkefølge):
- Fjern tokenet fra bundlen. Appen har én bruker: be om en lang enhetshemmelighet én gang (Profil → «Koble enhet»), lagre i localStorage, send som header. Worker sjekker mot `env.CLIENT_TOKEN` med konstant-tid-sammenligning (under). Uten hemmeligheten i bundlen mister angriperen tilgang.
- Bruk Cloudflare Rate Limiting-binding (`[[unsafe.bindings]] type="ratelimit"`) eller WAF-regel i stedet for/ved siden av KV-tellerne.
- Del opp budsjettet: egen post for Claude-prompts fra appen vs. generell rute, slik at misbruk av den generelle ruten ikke stenger `/voice`. Vurder å fjerne den generelle ruten til fordel for faste, server-side prompts per funksjon (appen sender bare `task` + data).
```js
async function safeEqual(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(s ?? ""))))));
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
if (!env.CLIENT_TOKEN || !(await safeEqual(token, env.CLIENT_TOKEN))) { /* 403 */ }
```

---

### MIDDELS

**[MIDDELS] Alle KV-baserte vern feiler åpent når KV-kvoten er brukt opp — og en token-innehaver kan bruke den opp**
Fil: `cloudflare-worker.js:106-108, 152, 173-181, 193, 413-416, 1239-1241, 1302`

Beskrivelse: `kvGet` returnerer `null` ved feil, og alle `put` er pakket i `try { … } catch {}`. Når KV-kvoten (gratisnivå: 1000 skrivinger og 100 000 lesinger per dag, *antatt plan, ikke verifisert*) er brukt opp, leser rate limit/daglig IP-grense/Azure-tellere «0» og skrivinger forsvinner. Per-isolate-minnekopier (`sharedTotals`, `memoryAllow`) er eneste gjenværende vern, og de er per Worker-instans (Cloudflare starter mange isolater/regioner), ikke globale. Én `/widget/sync` gjør 1–4 `put`, `/tts` gjør 2 `put` per kall, `/push/subscribe` 1, hver med tokenet fra bundlen: 1000 skrivinger nås på minutter. Uautentiserte `GET /widget/<tilfeldig-hex>` (`:1416-1424`, 2 KV-lesinger hver, kun per-isolate-grense 60/min) kan i tillegg tømme lesekvoten uten token. Koden dokumenterer degraderingen (`:110-115`), men angriperen styrer utløseren.
Anbefalt fix: bruk Durable Object (atomisk teller) eller Rate Limiting-binding for budsjett og rate limit; legg til minnekopi også for TTS (neste funn); returner 503 («fail closed») for dyre ruter (`/`, `/voice`, `/tts`, `/pronounce`) når KV-skriving feiler gjentatte ganger; legg IP-basert grense foran `GET /widget` med Cloudflare WAF.

**[MIDDELS] TTS-tak (`/tts`) har ingen minnereserve — KV-lesing som feiler gir «0 brukt» og alle tak åpnes**
Fil: `cloudflare-worker.js:451-467, 486-491` (jf. `:388-408` for Azure-uttale som *har* reserve)

Beskrivelse: `readTtsUsage` bruker `kvGet` (→ `null` ved feil) og `addTtsUsage` svelger skrivefeil, uten `memoryTotal`. Når KV ikke svarer (eller skrivekvoten er brukt, se over) er `usage.day.calls`/`chars`/`month.chars` alltid 0, og eneste vern er 18 forespørsler/min per IP × 400 tegn (≈ 10 M tegn/dag per IP). Med betalt Azure-tier (nevral TTS ≈ $16 per million tegn; tier *ikke verifisert*) er det direkte kostnadseksponering; på F0 blir det kvote-tømming.
Anbefalt fix: samme mønster som `azureTotal`:
```js
function ttsTotals(usage, chars) {
  usage.day.calls = memoryTotal(sharedTotals, `${usage.dayKey}:calls`, usage.day.calls, 0);
  usage.day.chars = memoryTotal(sharedTotals, `${usage.dayKey}:chars`, usage.day.chars, 0);
  usage.month.chars = memoryTotal(sharedTotals, `${usage.monthKey}:chars`, usage.month.chars, 0);
}
```
og tell inn i `addTtsUsage` før første `await` (som `recordCost` gjør).

**[MIDDELS] Daglig budsjett er «mykt»: sjekk før kall, registrering etter kall (TOCTOU) og tapte oppdateringer mellom isolater**
Fil: `cloudflare-worker.js:133-153, 1515, 1596-1598, 301-303, 904`

Beskrivelse: `checkBudget` (før kallet) og `recordCost` (etter respons, via `ctx.waitUntil`) er ikke atomiske. Alle forespørsler som er i luften når budsjettet nærmer seg passerer sjekken. Worst case per forespørsel: 86 k tegn input (~29 k tokens × $3/M = $0,087) + 3000 output × $15/M = $0,045 ≈ $0,13. Med 20 samtidige forespørsler per IP (grensen per minutt) og flere IP-er blir overskuddet flere dollar før første `recordCost` lander. I tillegg leser `recordCost` KV (`spent`), legger til og skriver (`put`) uten sammenligning, så to isolater som gjør det samtidig taper den ene oppdateringen (under-telling).
Anbefalt fix: reserver estimert maksimal kostnad *før* kallet (økt teller i Durable Object eller KV med CAS-liknende logikk), og juster etter faktisk `usage`:
```js
const reserve = estimateWorstCaseUSD(safeBody);          // input chars/3 + max_tokens
if (!(await reserveBudget(env, reserve))) return 429;     // atomically adds reserve
… after response: settleBudget(env, reserve, actualCost)  // adds (actual − reserve)
```

**[MIDDELS] Uautentisert paringsvindu for widget kan kapres og brukes til å lese eierens data**
Fil: `cloudflare-worker.js:1171-1172, 1302, 1324-1347, 1416-1424`

Beskrivelse: Paring bruker én *global* nøkkel `widget-pair` (30 min). Mens vinduet er åpent blir *hvilken som helst* `GET /widget/<24 hex>` — uten token, uten Origin-sjekk — knyttet til appen som åpnet vinduet (`:1338-1346`: `put widget:<id> = {owner: pair.uuid}`; svaret inneholder eierens data umiddelbart). En angriper som poller `GET /widget/<tilfeldig>` (60/min per IP, jf. `:1419`) kaprer vinduet i det eieren trykker «Koble widget»: angriperen får eierens streak, daglig mål, i-dag-svar og 84-dagers aktivitetslogg (`log`), og eierens egen widget får aldri paret (`done` er satt til angriperens ID). Samtidig kan en token-innehaver overskrive vinduet med sin egen uuid (`:1302`, kommentaren på `:1334-1337` erkjenner dette). Dataene er lite sensitive, men tilgangen er uten autentisering.
Anbefalt fix: bind parring til en engangskode: appen viser en kode, widgeten/lenken sender `?code=` i `GET`, Worker sammenligner med konstant-tid, og koden brukes opp ved første treff. Alternativt dropp auto-paring og bruk bare `link`-flyten (`:1232, 1240`) som allerede krever at brukeren bekrefter i appen.

**[MIDDELS] Ubegrenset opprettelse av push-abonnement; timelig cron skanner og sender til alle**
Fil: `cloudflare-worker.js:1031-1050, 1125-1152, 1001-1014`

Beskrivelse: `/push/subscribe` validerer bare format og at host er en kjent push-tjeneste. Hvem som helst med tokenet kan lagre tusenvis av abonnementer (`fcm.googleapis.com/hva-som-helst` + gyldige P-256-nøkler; 30/min per isolate). Cron (`sendStreakReminders`) lister og leser *alle* `push:sub:`-nøkler hver time, og kjører `sendPush` sekvensielt uten timeout (`:1004` har ingen `AbortSignal`). Resultat: KV-lesekvote tømmes (jf. kvote-funnet), cron overskrider subrequest-/CPU-grense, og eierens egen påminnelse uteblir stille. Abonnementer varer 90 dager (`:1045`).
Anbefalt fix: tillat maks N abonnement totalt (teller i KV eller én nøkkel per `widgetUuid`), krev at `widget:<widgetUuid>` finnes, `AbortSignal.timeout(5000)` på `sendPush`, `Promise.allSettled` i batcher, og avbryt cron ved nærmer seg grensene.

**[MIDDELS — usikker] Hele `peterhegg.github.io`-opprinnelsen deles: localStorage og Worker-CORS gjelder alle apper på brukerens GitHub Pages**
Fil: `cloudflare-worker.js:1` (`PROD_ORIGIN`), `src/storage-keys.js:1-3` (kommentar bekrefter delt origin), `index.html:7`

Beskrivelse: Origin er kun skjema+host, ikke path. Enhver annen app/side som hostes på `peterhegg.github.io` (repoet har søsterprosjekter som Vin og vinyl) deler localStorage med denne appen (leser `fransk-*`, ordbank, profil med navn) og kan kalle Worker med Origin-sjekken oppfylt, så sant den får tak i tokenet (som er offentlig i bundlen). Én XSS i en søsterapp = full tilgang til denne appens data og Worker. *Usikker:* avhenger av hva som faktisk hostes på samme domene.
Anbefalt fix: egen domene/subdomene for denne appen (Pages custom domain) og sett den som `PROD_ORIGIN`; til da: aldri hold sensitive data i localStorage her og behandle søsterapper som del av samme tillitsgrense.

---

### LAV

**[LAV] `clientKey` gir feil IPv6-prefiks for komprimerte adresser**
Fil: `cloudflare-worker.js:198-200`
`ip.split(":").slice(0, 4)` antar fullt ekspandert adresse. For `2001:db8::1:2:3:4` blir nøkkelen `2001:db8::1` (inkluderer første gruppe av interface-id), så en klient som roterer innenfor sin /64 får ny bøtte per variant og omgår rate limit/daglig grense. Fix: ekspander adressen før prefiks (`new URL("http://[" + ip + "]").hostname` gir fortsatt komprimert; skriv en liten `expandIPv6`) eller bruk Cloudflares `request.cf`/Rate Limiting-binding på /64.

**[LAV] `debug: true` på `/pronounce` åpen for alle token-innehavere; gir ekstra Azure-kall utenom takene og lekker region**
Fil: `cloudflare-worker.js:672-676, 699-701, 734-746`
Ved 400 fra Azure kjører Worker opptil 3 ekstra `callAzure`-prober per forespørsel; de telles først etterpå (`:745`) og sjekkes ikke mot daglig/månedlig tak. Responsen avslører `AZURE_SPEECH_REGION` og rå Azure-JSON (trimmet). Fix: krev egen debug-hemmelighet (eller fjern i prod), tell og sjekk prober mot takene.

**[LAV] Hardkodet personlig e-postadresse i VAPID `sub` i offentlig repo**
Fil: `cloudflare-worker.js:960`
`sub: "mailto:…"` med eierens e-post er committet i et offentlig repo (og går i JWT til push-tjenestene, der det er tiltenkt). Fix: `env.VAPID_SUBJECT` (secret/var) eller en dedikert alias-adresse.

**[LAV] CSP leveres kun som `<meta>`: `frame-ancestors` ignoreres; mangler `base-uri`/`form-action`; `style-src 'unsafe-inline'`**
Fil: `index.html:7`
Meta-CSP støtter ikke `frame-ancestors` (kun HTTP-header), så `frame-ancestors 'none'` gir ingen clickjacking-vern; GitHub Pages kan ikke sette headers. Fix: legg til `base-uri 'none'; form-action 'none'` (disse virker i meta), fjern den virkningsløse direktivet eller dokumenter at det er kosmetisk, og vurder frame-buster (`if (top !== self) top.location = self.location`) eller Cloudflare i front med `Content-Security-Policy`-header.

**[LAV] Widget-claim kan overta eksisterende widget; widget-ID er bearer-hemmelighet generert med `Math.random`**
Fil: `cloudflare-worker.js:1232, 1240`, `android-widget/widget.js:75`
`link: <id>` skriver `{owner: uuid}` til `widget:<id>` uten å sjekke eksisterende eier, så alle som kjenner en widget-ID (står i `#widget=…`/`?widget=…`-lenker og widgetens GET-URL) kan overta den. Widgetens egen ID lages av `Math.random()` (96 bit, men ikke kryptografisk). Fix: `crypto.getRandomValues` i widget om plattformen har det; avvis `link` når `widget:<id>` allerede har annen eier med fersk data.

**[LAV] Permanente/ubegrensede KV-nøkler uten TTL**
Fil: `cloudflare-worker.js:1240, 1341` (owner-poster uten `expirationTtl`), `1191-1197` (trail, 14 dager)
`widget:<id> = {owner}` skrives uten utløp, og trail-nøkler kan fylles med `note`-kall (regex-begrenset, men uten rate limit utover 30/min). Gir langsom KV-vekst for en token-innehaver. Fix: sett `expirationTtl` (f.eks. 14–60 dager) på alle widget-poster og begrens trail per `uuid`.

**[LAV] Backup-restore er ikke atomisk, har ingen størrelses- eller skjemavalidering**
Fil: `src/backup.js:70-76`, `src/screens/HomeScreen.jsx:580-584`
`file.text()` leser vilkårlig stor fil; `restoreBackup` skriver nøkkel for nøkkel med `setItem`. Går lagringskvoten full midtveis kastes et unntak før `reload()`, og appen står med halvt gjenopprettet tilstand («Filen er ikke en gyldig sikkerhetskopi» vises feilaktig). Verdiene valideres ikke (en feilaktig/ondsinnet fil kan lagre ugyldig JSON i f.eks. `fransk-user-profile`, hvilket andre loadere håndterer ved `try/catch`, men gir tomme data). Fix: avvis filer > 5 MB, snapshot eksisterende verdier og rull tilbake ved feil, valider kjente nøkler (JSON-parsbar, type) før skriving.

**[LAV] Modellens `correction`-objekt videresendes uvalidert og rendres rått**
Fil: `cloudflare-worker.js:313-316`, `src/components/CorrectionCard.jsx:40-58`
`parsed.correction` fra modellen sendes direkte videre. Hvis modellen svarer med objekter i `original`/`corrected`/`explanation` kaster React («Objects are not valid as a React child») og `ErrorBoundary` tar skjermen. Ingen XSS (React escaper), men en robusthetsfeil, også ved prompt-injeksjon i brukerens egen tekst. Fix: i Worker, `correction = isStr(c.original)&&isStr(c.corrected)&&isStr(c.explanation) ? {…slice(0,300)} : null`.

**[LAV] Nøkkel-oppslag med vilkårlige ord i vanlig objekt (`__proto__`/`constructor`/`toString`)**
Fil: `src/memory-aid/index.js:169-173, 183-188`
`log[k] || emptyEntry()` hvor `k = wordKey(fr)` slår opp i `{}` uten `hasOwn`. For ordet «constructor» returneres `Object`-funksjonen; `markAidShown` setter `Object.aidShown = true` (global mutasjon), `recordAidAnswer` kaster `TypeError` (`bucket` er `undefined`). Praktisk risiko liten (franske ord/egne ord), men `pronunciation/log.js:34` gjør det riktig med `Object.hasOwn`. Fix: samme `Object.hasOwn`-sjekk, eller `Object.create(null)`/`Map`.

**[LAV] CI/CD: GitHub Actions peker på tagger, `checkout` beholder token, ingen `npm audit`-steg**
Fil: `.github/workflows/deploy.yml:24-25, 60, 64, 73`, `deploy-worker.yml:21`
`actions/checkout@v4`, `setup-node@v4`, `upload-pages-artifact@v3`, `deploy-pages@v4` er ikke pinnet til commit-SHA (kun `wrangler-action` er det). `checkout` lar `GITHUB_TOKEN` ligge i `.git/config` mens `npm run build` kjører med secrets i miljøet (kompromittert byggeavhengighet kan lese begge). Dependabot for `github-actions` er på (positivt). Fix: SHA-pinning (Dependabot oppdaterer dem), `with: persist-credentials: false`, legg til `npm audit --omit=dev --audit-level=high` som steg.

**[LAV] Dev-avhengigheter har kjente sårbarheter (23 totalt, 2 kritiske, 8 høye); 0 i produksjon**
Fil: `package.json` (`vite ^8.0.13`, `vitest`, `eslint`, `vite-plugin-pwa`), `package-lock.json`
`npm audit` (alle): kritiske `vite` 8.0.0–8.1.6 (dev-server: nettverkseksponert dev-server kan gi RCE, `server.fs`-bypass, cross-origin script) og `cross-spawn`; høye bl.a. `postcss`, `undici`, `zod`, `nanoid`, `brace-expansion`; moderat `workbox-build`/`serialize-javascript` (byggkjede for SW). `npm audit --omit=dev` gir 0, så det rammer kun utviklermaskin/byggsteg. Risikoen er lav så lenge dev-serveren kjører på `localhost` (`.claude/launch.json` bruker `--port`, ikke `--host`). Fix: `npm audit fix` (oppgrader `vite`≥8.1.7), kjør `vite` aldri med `--host`.

**[LAV] Små Worker-hygienepunkter: ikke-konstant-tid tokensammenligning, manglende `Vary: Origin`, Anthropic-feilbody videresendt**
Fil: `cloudflare-worker.js:1454` (`token !== env.CLIENT_TOKEN`), `1435-1443` (ingen `Vary: Origin`), `1596-1603`
Tokenet er allerede offentlig (se HØY-funn), så timing-angrep er irrelevant nå, men blir relevant når tokenet gjøres hemmelig. For 4xx fra Anthropic returneres hele upstream-JSON (inkl. `request_id`, valideringsdetaljer) til klienten. Fix: `safeEqual` (se HØY), `Vary: Origin`, normaliser feilsvar til `{error}` uten upstream-detaljer.

---

## Oppsummering

| Alvorlighet | Antall |
|---|---|
| KRITISK | 0 |
| HØY | 1 |
| MIDDELS | 6 (1 merket «usikker») |
| LAV | 12 |
| **Sum** | **19** |

### Topp 3 tiltak
1. **Fjern `VITE_APP_TOKEN` fra bundlen** og erstatt med enhetshemmelighet i localStorage + konstant-tid-sjekk i Worker; legg Cloudflare Rate Limiting-binding foran. Løser rotårsaken til HØY og mildner halve MIDDELS-listen.
2. **Gjør tellere atomiske og fail-closed** (Durable Object eller Rate Limiting-binding; reserver budsjett før kall; minnereserve også for TTS; avvis dyre kall når KV-skriving feiler).
3. **Stram inn uautentiserte/lavterskel-flater:** engangskode for widget-paring (ikke åpent GET-vindu), tak + timeout på push-abonnement/cron, TTL på alle KV-poster.

### Systemiske mønstre
- **«Offentlig hemmelighet»:** sikkerheten hviler på et token som er synlig for alle, samt `Origin`, som kun er en nettleserkonvensjon.
- **Fail-open overalt ved KV-feil:** `catch {}` rundt `put`, `kvGet` → `null`; designet prioriterer tilgjengelighet over kostnadskontroll, og angriperen kan utløse feiltilstanden.
- **Ikke-atomiske read-modify-write på KV** (rate limit, budsjett, Azure/TTS-tellere, widget-paring).
- **Delt tillitsgrense:** hele `github.io`-opprinnelsen og én global paringsnøkkel/ett globalt budsjett i stedet for isolering per bruker/enhet.
- **Mange små `fallback`-sjekker i klient** (localStorage/JSON parses med `try/catch`) holder robust mot korrupt data, men uten skjema-validering; mangel på `hasOwn` ved objekt-oppslag er gjentakende (to ulike steder viser ulik praksis).
