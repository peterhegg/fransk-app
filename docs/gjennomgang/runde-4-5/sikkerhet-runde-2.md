# Sikkerhetsanalyse runde 2 — fransk-app (peterhegg/fransk-app)

Dato: 2026-12-21. Read-only. Uavhengig gjennomgang (ikke lest: BUG-REPORT.md, docs/gjennomgang/sikkerhet-runde-*, *funn*, helhetsgjennomgang, scratchpad). `.env*`/`.dev.vars` ikke åpnet. `npm audit` kjørt mot registry (read-only).

## 1. Kartlegging

**Angrepsflate**
- Frontend: statisk bundle på `https://peterhegg.github.io/fransk-app/` (GitHub Pages, ingen egne headere → CSP via `<meta>` i `index.html:6`). Origin `peterhegg.github.io` deles med alle andre sider under samme bruker.
- `VITE_APP_TOKEN` og `VITE_PROXY_URL` er innbakt i bundlen (`src/constants.js:1-2`, bekreftet `grep -rqF` i deploy.yml). **Tokenet er offentlig.** `Origin`-sjekken kan forfalskes av ikke-nettlesere. Konsekvens: hele POST-flaten til Worker er i praksis åpen for alle som leser bundlen. Eneste reelle vern er rate limit, kvoter og $1/dag-budsjett. (Kjent arkitekturbegrensning, ikke rapportert som funn.)
- Worker `cloudflare-worker.js` (1708 linjer), ruter: `GET /widget/:id` (uten token/origin), `POST` `/push/{subscribe,test,unsubscribe}`, `/widget/{sync,pair}`, `/pronounce`, `/pronounce/usage`, `/pronounce/coach`, `/tts`, `/voice`, alt annet → generell Claude-proxy. Cron hver time (push-påminnelser).
- State: én KV (`RATE_LIMIT_KV`) brukes til rate limit, budsjett, Azure/TTS-tellere, push-abonnement, widget-data, pairing, trail. Per-isolate minne er fallback.
- Eksterne: Anthropic (nøkkel i Worker-secret), Azure Speech (STT + TTS, nøkkel i secret), Web Push (VAPID-nøkler i secrets).
- CI: `deploy.yml` (Pages, `contents:read`, `pages:write`, `id-token:write`), `deploy-worker.yml` (opt-in, wrangler-action pinnet til SHA). Dependabot npm + actions ukentlig.
- Klient: ingen `dangerouslySetInnerHTML`/`innerHTML`/`eval`/`document.write`/`window.open` i `src` (grep, utenom tester). All nettverkstrafikk går til proxyen (`proxyFetch` + 4 direkte `fetch` til `PROXY_URL`). Ingen tredjeparts-hosts.
- localStorage: namespacing per språk via Proxy (`storage-namespace.js`), backup/restore i `backup.js`, widget-id `fransk-widget-uuid` (bearer-hemmelighet for widget-data).
- Android-widget (`android-widget/widget.js`) henter `GET …/widget/<24hex>` hver 30. min; validerer felt, ingen lenker/HTML.
- Hemmeligheter: ingen nøkler i git-historikk (søkt `sk-ant-`, privatnøkkel-markører, `.env`-filnavn: bare `.env.example`). `.gitignore` dekker `.env.*`, `.dev.vars`, `.wrangler`.

**Positivt, verifisert i kode** (ikke funn)
- `safeEqual` (`:237-243`) hasher begge sider med SHA-256 og XOR-er 32 byte → konstant tid uavhengig av lengde/innhold. `!env.CLIENT_TOKEN ||` foran gir fail-closed når secret mangler (ellers ville `"" == ""` slippe alle inn). Fravær av header → `""` → avvist.
- SSML i `/tts`: `language` og `voice` fra allowlist, tekst `xmlEscape` + kontrolltegn fjernet (`:557-574`). Ingen SSML-injeksjon.
- `AZURE_SPEECH_REGION` valideres mot `^[a-z0-9]{3,30}$` før den settes inn i hostname → ingen SSRF via region.
- Push-endepunkt allowlist (`:1101-1112`) bruker `new URL().hostname` (ikke prefiks på streng) → `fcm.googleapis.com@evil` og lignende bypasses feiler.
- Web Push-kryptering følger RFC 8291/8188 (HKDF-oppsett, 0x02-delimiter, ny ECDH-nøkkel per melding). VAPID-JWT `exp` 12 t (≤24 t).
- Angrepsrelaterte JSON-nøkler (`__proto__`): `JSON.parse` lager egen property, `Object.fromEntries` bruker CreateDataProperty → ingen prototype pollution i `parseBackup`. Worker bruker `Object.hasOwn` for allowlists.
- Svar fra Anthropic 5xx/4xx lekker ikke lenger body (`:1691-1698`, `:340-347`). Feilsvar har `Vary: Origin`.
- Meta-CSP: `default-src 'none'`, `script-src 'self'`, `connect-src 'self' <proxy>`, `img-src` uten eksterne → selv med injisert Claude-tekst kan ingenting eksfiltreres via bilder/fetch til tredjepart.
- Prompt-injeksjon/systemprompt: systemprompter ligger i offentlig repo/bundle og inneholder ingen hemmeligheter. Modellsvar rendres som React-tekst. Ingen verktøy/nettleser for modellen. Ingen funn.
- Worker-feilhåndtering: `fetch`-wrapper fanger alt; ingen stacktrace til klient.

---

## 2. Funn

### MIDDELS

**[MIDDELS] M1 — Pairing-vindu kan tømmes av hvem som helst uten token: lekker brukerens fremgangsdata og blokkerer widget-kobling** — `cloudflare-worker.js:1432-1440` (via offentlig `GET` `:1510-1517`)

`Koble widget` åpner ett globalt vindu (`widget-pair`, 30 min) der «første widget som spør» eies av appen. Ruten som spør (`GET /widget/<id>`) krever hverken token eller origin, og `<id>` kan være en hvilken som helst 24-hex-streng. Angriper (trenger bare Worker-URL, som er i `widget.js` og bundlen) poller `GET /widget/<egen-id X>` i løkke (60/min/IP/isolate tillatt). Når Peter trykker «Koble widget», vinner angriperens X, ikke den ekte widgeten:
1. `widget:X = {owner: Peters uuid}` skrives (1 års TTL).
2. Svaret på samme request inneholder `widget:<Peters uuid>` → streak, dailyGoal, todayAnswers, sessionDone, 120-dagers `log`.
3. `done` settes → Peters ekte widget får ikke vinduet. `check` i appen sier `paired: true`, så han tror det virket mens widgeten står på «Ikke koblet».
4. X peker på Peters record i ett år og leser alle fremtidige synker, til han kjører «Koble fra alle widgeter» (som han ikke vet han trenger).

Sensitiviteten er lav (læringsaktivitet), men angrepet krever ingen hemmelighet, er trivielt å automatisere, og er stille. Delvis nytt: 1-års TTL på pekeren (commit 8091805) gjør lekkasjen vedvarende (før: ingen TTL, altså permanent). Vinduslogikken var der fra før.

```js
const pair = openWidgetPair(pairRaw);
if (pair && pair.uuid !== uuid && !(owner && owner !== pair.uuid && data)) {
  if (owner !== pair.uuid) {
    await env.RATE_LIMIT_KV.put(`widget:${uuid}`, JSON.stringify({ owner: pair.uuid }), { expirationTtl: WIDGET_OWNER_TTL });
    data = await env.RATE_LIMIT_KV.get(`widget:${pair.uuid}`);
  }
```

Fix: koble pairing til noe widgeten og appen deler. Enkleste uten tastatur-input: widgeten viser en kort kode utledet fra id-en («Ikke koblet · kode a3f9»), appen ber om `{uuid, pairCode:"a3f9"}`, og Worker binder kun en id som (1) har spurt siste 10 min (`widget-seen:<id>` skrevet ved første GET, ikke bundet), (2) starter med koden. Alternativ: bruk `#widget=<id>`-lenke-flyten (som allerede har bekreftelsesdialog) og fjern passiv pairing.
```js
// handleWidgetData: only record, never bind
await env.RATE_LIMIT_KV.put(`widget-seen:${uuid}`, String(Date.now()), { expirationTtl: 900 });
// handleWidgetPair: { uuid, bind: "a3f9" }
const { keys } = await env.RATE_LIMIT_KV.list({ prefix: "widget-seen:" });
const hits = keys.map(k => k.name.slice(12)).filter(id => id.startsWith(bind));
if (hits.length !== 1) return jsonResponse({ error: "ambiguous" }, 409, corsHeaders);
```
Uansett: aldri svar med eierens data i samme respons som en pairing bare er utløst av en anonym GET.

---

**[MIDDELS] M2 — Budsjett og IP-grenser er myke: parallelle/mange-IP-kall overskrider $1 uten øvre grense; ingen uavhengig utgiftsgrense** — `cloudflare-worker.js:142-162, 1610-1630`

`checkBudget` leser forbruk før kallet, `recordCost` bokfører etter svaret. Én IP kan sende 20 parallelle kall i samme sekund (20/min-grensen), alle ser `spent=0`, hver kan koste ≈$0,13 (20 meldinger à 4000 tegn + system 6000 + 3000 output på Sonnet). Det er $2,6 fra én /64. Rotasjon over mange /64 (én /48 gir 65 536; `clientKey` nøkler på /64) og mange isolater gir N × 20 × $0,13 før første bokføring. Time-out-ede forsøk bokføres som verste tilfelle, men først etter 25 s. Kommentaren i commit 8091805 dokumenterer at taket er mykt og «≈$0,13 per kall», men sier ikke at antall samtidige kall er ubegrenset. Å bygge på dette tallet som worst case er feil. Ikke ny svakhet, men ny, ufullstendig dokumentasjon. Tokenet er offentlig, så ethvert script kan gjøre dette.

Fix, i prioritert rekkefølge:
1. Sett utgiftsgrense i Anthropic Console (workspace spend limit) på nøkkelen Worker bruker. Dette er den eneste harde grensen uten ny arkitektur.
2. Reserver kostnad *før* kallet i minnet og i KV: legg verste-tilfelle-estimat til `sharedTotals` synkront, og trekk fra/korriger etter svar.
```js
const worst = unbilledAttemptTokens(safeBody);
const reserved = worst.input * price.input + worst.output * price.output;
if (memoryTotal(sharedTotals, key, spent, reserved) >= DAILY_BUDGET_USD) return 429;
// after the answer: memoryTotal(sharedTotals, key, 0, actualCost - reserved)
```
3. Vurder Durable Object eller Workers Rate Limiting-binding for atomisk telling.

---

**[MIDDELS] M3 — Abonnementstak gjør push-slots kapringsbare + valideres ikke nøkler; taket feiler åpent** — `cloudflare-worker.js:1114-1138` — **REGRESJON (commit 8091805)**

Taket på 20 abonnement er globalt og anonymt (token er offentlig).
- Angriper registrerer 20 falske abonnement mot gyldige push-hoster (f.eks. `https://fcm.googleapis.com/fcm/send/<x>`), med vilkårlige strenger som `keys.p256dh`/`keys.auth` (kun lengdesjekket, `:1116`). Alle 20 slots er opptatt i 90 dager, og angriperen kan fornye dem. Peters egen subscribe får `429 Too many subscriptions`, så påminnelser slutter å virke. Før commit var det uendelig mange, og Peters kunne alltid lagres.
- Falske rader slettes aldri: cron kaller `encryptPushPayload`, som kaster på ugyldig base64/EC-punkt (`:1054-1060`); `catch` logger bare. Pruning skjer kun på 404/410 etter vellykket send.
- `list(...).catch(() => null)` (`:1129`) gjør at taket fail-open ved KV-feil, og `list` er en dyr class-A-operasjon (egen kvote) som kjøres på hvert subscribe-kall, også appens oppstart-refresh.
- Sjekk-så-skriv er ikke atomisk (TOCTOU), og KV list er eventually consistent, så taket kan overskrides med parallelle kall.

```js
const existing = await env.RATE_LIMIT_KV.list({ prefix: "push:sub:", limit: MAX_PUSH_SUBSCRIPTIONS + 1 }).catch(() => null);
if (existing && existing.keys.length >= MAX_PUSH_SUBSCRIPTIONS && !existing.keys.some((k) => k.name === key)) {
```
Fix: (a) valider nøklene ved subscribe (`b64urlDecode(p256dh).length === 65 && first byte 0x04`, `auth` 16 byte) og prøv en `crypto.subtle.importKey` mot P-256; (b) ved cap: fjern eldste/mislykkede i stedet for å avvise (nyeste vinner, én bruker); (c) slett abonnement etter N påfølgende krypterings-/send-feil i cron; (d) legg `failures` i recorden.

---

**[MIDDELS] M4 — KV er et enkeltpunkt: anonym/billig skrive- og lesevolum tømmer kvoten og slår av grensene som hviler på KV** — `cloudflare-worker.js:189, 202, 1279-1286, 1295-1346, 1370-1373, 1510-1517`

- `POST /widget/sync` med vilkårlig `uuid` skriver opptil 5–6 nøkler per kall (data, 2 speil, claim-peker, `widget-launch`, `widget-trail:<tid>-<rand>`). `POST /widget/pair {note}` skriver én trail-nøkkel per kall uten at id-en må eksistere. Ingen tak på antall distinkte uuid-er, så lagring vokser (14 dagers TTL; claim-pekere 1 år).
- Grensen er 30/min per /64 per isolate (`memoryAllow`, kun minne), så én angriper med noen IPv6-prefikser tømmer en gratis-kvote på 1000 skrivinger/dag på minutter. `GET /widget/<id>` uten token gjør 2 KV-lesinger per kall (60/min per IP/isolate), også uten at noe er lagret.
- Etter kvotetap kaster `put` → `catch {}` (fail-open) i `checkRateLimit`, `checkDailyIPLimit`, `recordCost`, og `kvGet` gir `null`. Da hviler *all* begrensning på per-isolate-minne, som ikke deles mellom isolater og som nullstilles av `MEMORY_LIMIT_MAX_KEYS`-`clear()` (`:126, :175`). En angriper med nok unike /64-nøkler kan fylle `ipDayTotals`/`memoryCounts` til 10 000 og få alt tømt. Budsjett per isolater starter på 0 igjen etter kald start.
- Push-abonnement/widget-sync (selve brukerfunksjonene) får 503 mens kvoten er borte.

Ikke ny, men commit 8091805 la til flere skrivinger/lister (`list` per subscribe, claim-TTL). Fix: (1) bruk Workers Rate Limiting-binding (ikke KV) for per-IP-grenser, (2) ikke skriv trail for ukjente uuid-er; behold trail bare for uuid-er med eksisterende `widget:<uuid>` eller dropp trail helt (diagnostikk), (3) begrens `widget/sync` til én skriving + 1 speil, (4) legg `widget-seen`-cache i minnet for GET-ruten og returner `{waiting:true}` uten KV-lesing for id-er som nylig var tomme, (5) betalt Workers-plan hvis tjenesten skal være driftssikker.

### LAV

**[LAV] L1 — Pairing overskriver uavhengige (uten eier) widgets, og claim-vakten gjør kapringen permanent** — `cloudflare-worker.js:1433` + `:1324-1327` — **samspill med commit 8091805**

For en widget uten eier-peker (eldre lenke der `widget:<id>` holder selve data-recorden, eller «waiting») er `owner` `null`, og vakten `!(owner && owner !== pair.uuid && data)` blir `true`. En åpen pairing overskriver dermed data-recorden med `{owner: angriper}`. Den nye claim-vakten (commit 2) sperrer så Peters `link`-forsøk fordi eieren (angriperen) har levende data. `forget` fjerner ikke andres eide widget (`:1363`). Peters eneste utvei er ny widget med ny id. Fordi vinduet også er én global nøkkel, kan hvem som helst med token overskrive Peters vindu med sitt eget (`:1396`), så koblingen feiler eller havner hos feil uuid. Lav verdi (kosmetisk widget-data), men «kan ikke reclaim» er ny. Løsning følger M1; i tillegg: la `link` fra appen overstyre eier når appen kan bevise eierskap (f.eks. widgeten er spurt via `ask` av appens egen uuid og eier-recorden er yngre enn N dager), og lagre pairing-vindu per `uuid` (`widget-pair:<uuid>`) i stedet for én global nøkkel.

**[LAV] L2 — Widget-id: fix kan stille falle tilbake til `Math.random`; eksisterende id-er er svake** — `android-widget/widget.js:75` — **REGRESJON (commit aa8e29c), usikker**

`globalThis.crypto?.getRandomValues ? … : Math.floor(Math.random()*16)`. Hvis widget-runtimen mangler `crypto` (ukjent i Claude-widgetens JS-motor), faller koden stille tilbake og viser ingen feil. Id-en er bearer-hemmelighet for all widget-data. Ved crypto brukes `& 15` på en byte, som er uniformt. Allerede opprettede widgets beholder id fra `Math.random` (`s.id` kun laget om den mangler). 96 bits ugjettbart for kryptografisk generert, men V8s `Math.random` (xorshift128+) er rekonstruerbar fra observerte utfall. Fix: kast heller enn å falle tilbake, og erstatt gamle id-er (tving ny id, `Ikke koblet`):
```js
if (!globalThis.crypto?.getRandomValues) throw new Error("No secure RNG");
const b = globalThis.crypto.getRandomValues(new Uint8Array(12));
s.id = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
```

**[LAV] L3 — `clientKey`: IPv4-mappede adresser kollapser til én bøtte; ugyldig adresse faller til gammel logikk** — `cloudflare-worker.js:209-213` — **REGRESJON (commit 8091805), usikker**

`::ffff:203.0.113.5` utvides til åtte grupper med `0:0:0:0:0:ffff:cb00:7105`; `slice(0,4)` gir `0:0:0:0` for *alle* mappede klienter (og for `::1`). Før ga `split(":").slice(0,4)` `::ffff:203.0.113.5` (per klient). Cloudflare sender normalt ren IPv4 i `CF-Connecting-IP`, så dette treffer bare hvis noe foran Worker normaliserer til mapped-form (lokal `wrangler dev` bruker `::1`). Da ville alle dele 20/min og 200/dag. Fix: håndter mapped eksplisitt.
```js
if (/^::ffff:/i.test(ip) && ip.includes(".")) return ip.slice(7);
```
Gjenværende (ikke ny): /64-nøkkel lar en angriper med /48–/56 rotere (se M2).

**[LAV] L4 — CSP i meta: `frame-ancestors` er borte (ingen virkning før heller), så klikkjacking er ubeskyttet; `'self'` = hele delt origin** — `index.html:6` — commit aa8e29c fjernet en direktiv som uansett ble ignorert i `<meta>`; ingen faktisk regresjon.

GitHub Pages kan ikke sette headere, så siden kan innrammes av hvem som helst. Destruktive handlinger («Koble fra alle widgeter», gjenopprett backup, slett ord) har bekreftelsesdialoger, så virkningen er lav. `script-src 'self'`/`connect-src 'self'` gjelder hele `https://peterhegg.github.io`, ikke `/fransk-app/`: skript lastet fra et søsken-prosjekt under samme bruker er tillatt. `base-uri 'self'` og `form-action 'self'` er riktige tillegg. Fix: frame-buster i `theme-init.js` (ekstern fil, tillatt av CSP): `if (top !== self) { try { top.location = self.location } catch { document.documentElement.hidden = true } }`. Vurder eget domene/egen origin for appen så localStorage og CSP isoleres (se L5).

**[LAV] L5 — Delt origin `peterhegg.github.io`: localStorage (inkl. widget-uuid) og Worker-allowlist gjelder alle søsken-apper** — `src/storage-keys.js:1-12`, `cloudflare-worker.js:1`, `src/storage-namespace.js:22-29`

Koden erkjenner selv at origin deles. En XSS eller ondsinnet side i et annet repo under samme bruker leser `fransk-widget-uuid` (hemmeligheten som gir lese/skrive-tilgang til widget-record, `forget`, pairing) og hele ordbanken. Nøkkelen `theme` (i `OWNED_KEYS`, global) kolliderer sannsynligvis med andre apper og overskrives av restore. Worker `PROD_ORIGIN` slipper inn alle disse sidene (tokenet er uansett offentlig). Fix: egen custom domain/subdomene for appen, eller (minimum) prefiks alle nøkler (`theme` → `fransk-theme`).

**[LAV] L6 — `vite:preloadError`: reload-flagget nullstilles etter 15 s, så auto-preload kan gi reload-løkke** — `src/main.jsx:40-48` — **REGRESJON (commit 4196971)**

```js
if (sessionStorage.getItem("fransk-preload-reloaded")) return;
sessionStorage.setItem("fransk-preload-reloaded", "1");
…
setTimeout(() => { try { sessionStorage.removeItem("fransk-preload-reloaded"); } catch {} }, 15000);
```
Timeren kjører på *hver* sidelasting, inkludert den etter reload. Feiler en chunk >15 s etter lasting og feilen er vedvarende (chunk mangler mens Pages-deploy pågår, tomt cache, mislykket SW-oppdatering), nullstilles flagget og siden laster på nytt, i en løkke med ~15 s intervall for alt som preloader automatisk. Ved brukerutløste lazy-navigasjoner er løkken bundet av brukerhandling, men hver reload kaster uferdig øvelsestilstand. Fix: lagre tidsstempel og tillat ny reload først etter 60 s uten fjerning, f.eks. tell i `sessionStorage` og stopp etter 2:
```js
const n = Number(sessionStorage.getItem("fransk-preload-reloads") || 0);
if (n >= 2) return;
sessionStorage.setItem("fransk-preload-reloads", String(n + 1));
```
(fjern telleren når en lazy route er lastet vellykket).

**[LAV] L7 — Backup-rollback svelger feil, men UI sier «Ingenting er endret»; restore validerer bare to nøkler dypt** — `src/backup.js:99-108`, `src/screens/HomeScreen.jsx:586-590` — **REGRESJON (commit 4196971)**

```js
for (const [k, v] of snapshot) {
  try { if (v === null) rawStorage.removeItem(k); else rawStorage.setItem(k, v); } catch { /* best effort */ }
}
throw new Error("restore-failed");
```
Hvis rollback selv feiler (kvote, samme tilstand som utløste feilen), er lagringen delvis overskrevet, men brukeren får «Ingenting er endret». Videre: bare `WORDS_KEY`, `GRAMMAR_WORDS_KEY` og `fransk-user-profile` formsjekkes (`validShape`); alle andre `fransk-*`/`sprakappen-*`-nøkler tas imot som streng. Dårlig innhold er robust håndtert i `loadWords` (stash + tom liste), og jeg fant ingen XSS-sink for verdiene, så virkningen er rask feilfunksjon, ikke kodeutførelse. 5 MB-grensen er i tegn, mens localStorage-kvoten (~5 MB per origin, delt med søsken-apper, L5) kan gjøre at restore feiler. Fix: spor `rollbackFailed` og kast `restore-partial` som UI viser ærlig («Gjenoppretting feilet midtveis, last siden på nytt/eksporter først»); eksporter en auto-backup av eksisterende data før overskriving; definer skjema for alle kjente nøkler eller avvis ukjente verdier >200 KB.

**[LAV] L8 — `#widget=<id>`/`?widget=<id>` kan få Peter til å speile fremgangsdata til en angripers widget-id** — `src/App.jsx:238-263`

Link `https://peterhegg.github.io/fransk-app/#widget=<angriperens id>` → hvis eieren er `none` og kopien ikke er tom, vises kun `window.confirm("Koble hjemskjerm-widgeten til appen?")` uten å si hvilken widget. Ved «OK» speiles streak/log til angriperens id (`widgets`/`link` i sync), som angriperen leser offentlig. Krever sosial manipulering og gir lav-sensitive data. Fix: bruk en egen modal med id-prefiks og «Kjenner du igjen denne widgeten på hjemskjermen?», eller kod-sammenligning som i M1.

**[LAV] L9 — Push: redirect-følging, hardkodet personlig e-post i VAPID `sub`, test-/unsubscribe-ruter uten eierbevis** — `cloudflare-worker.js:1042, 1086-1096, 1141-1162`

- `fetch(sub.endpoint)` følger redirects med `Authorization: vapid …`-headeren. Sett `redirect: "manual"`.
- `sub: "mailto:peter@subjekt.no"` ligger i offentlig repo og sendes til alle push-tjenester. Flytt til secret/var (`env.VAPID_SUBJECT`).
- Wildcard-domenene `notify.windows.com`/`push.apple.com` aksepterer alle sub-domener (`(^|\.)`); trolig trygt, men snevre inn til kjente (`*.notify.windows.com`, `web.push.apple.com`).
- `/push/test` og `/unsubscribe` krever bare å kjenne endpoint-URL (som selv er en capability-URL) — akseptabelt, men én bruker bør kunne få kvote-låst.

**[LAV] L10 — Pronounce/TTS-kvotene overskrides under samtidighet; debug-sti og retry sjekker ikke tak** — `cloudflare-worker.js:786-856, 566-591`

Sekunder bokføres først etter vellykket Azure-kall; tak sjekkes ved starten. 30 parallelle 20 s-opptak (30/min-grensen) passerer alle sjekken. Retry-kallet på `missedEverything` (`:848-856`) sjekker ikke tak i det hele tatt. `debug:true` er tilgjengelig for enhver token-innehaver, gir opptil 3 ekstra Azure-kall per request og returnerer region + rå Azure-JSON. Free-tier-grensene (5 t / 0,5 M tegn) er «antatt, ikke verifisert». Fix: reserver sekunder før kallet og tilbakefør ved feil; sjekk tak før retry; `debug` kun med et eget secret eller `env.DEBUG_ENABLED`.

**[LAV] L11 — Anthropic-statuskoder videreformidles uendret** — `cloudflare-worker.js:1692-1698` — **REGRESJON (commit 8091805)**

`status: response.status` returnerer f.eks. 401/403/400 fra Anthropic. Klienten tolker 403 som «Appen må oppdateres» (`src/api.js:apiErrorText`) og 401 gir feil melding, mens årsaken (ugyldig API-nøkkel, billing) er intern. Det avslører også for en angriper at nøkkelen/kontoen er ugyldig. Fix: map til 502 (behold 429): `status: response.status === 429 ? 429 : 502`.

**[LAV] L12 — CI/CD-hardning** — `.github/workflows/deploy.yml:11, 28-35`, `deploy-worker.yml`

- `id-token: write` og `pages: write` er satt for hele workflow-en mens `npm ci` (install-skript fra ~340 pakker) og tester kjører i samme jobb. En kompromittert avhengighet kan be om OIDC-token og deploye. Del i `build` (`contents: read`, `npm ci --ignore-scripts` hvis mulig) og `deploy` (`pages`/`id-token`).
- `actions/checkout@v4`, `setup-node@v4`, `upload-pages-artifact@v3`, `deploy-pages@v4` ikke pinnet til SHA (kun wrangler-action er det). Dependabot (github-actions) dekker oppdateringer, men ikke tag-flytting.
- `npm audit --omit=dev` (nytt steg, commit aa8e29c) er grønt (0 sårbarheter), men dekker ikke byggekjeden. `npm audit` totalt: 23 funn (2 kritiske, 8 høye), alle devDependencies: `vite` 8.0.13 (<8.1.6, GHSA-p4f5-76q4-ffq7 m.fl.: RCE/`fs.deny`-bypass i dev-server, kun relevant mens `npm run dev` kjører, nettverksutsatt kun med `--host`), `cross-spawn` 7.0–7.1, `undici`, `postcss`, `nanoid`, `fast-uri`, `zod`, `brace-expansion`, `browserslist`. Oppdater `vite`, `vitest`, `eslint`, `vite-plugin-pwa`. Dev-server bør aldri kjøres med `--host`.
- Steget kan blokkere deploy ved ikke-relatert advisory/registry-utfall; bruk `continue-on-error` for informasjon, eller kjør som egen jobb.
- `deploy-worker.yml`: `wrangler-action` uten `wranglerVersion` (flytende). Cloudflare-tokenet bør være scoped til *kun* Worker-edit + KV for denne kontoen.

**[LAV] L13 — Informasjonslekkasje i repo** — `scripts/regen_de_cat.mjs:55`, `BUG-REPORT.md`, `docs/gjennomgang/*funn*`

Absolutt sti med brukernavn hardkodet i skriptet. `BUG-REPORT.md` og `docs/gjennomgang/` (inkl. filer som heter `*funn*`) er sporet i `peterhegg/fransk-app`. Er repoet offentlig (GitHub Pages på gratisplan krever det), er tidligere funnlister en oppskrift for angripere. Jeg leste dem ikke (per instruks); sjekk innholdet og flytt sensitive funn til privat sted.

---

## 3. Antall per alvorlighet

| Alvorlighet | Antall |
|---|---|
| KRITISK | 0 |
| HØY | 0 |
| MIDDELS | 4 (M1–M4) |
| LAV | 13 (L1–L13) |

(Ingen hemmelighet-lekkasje, XSS, prototype pollution eller auth-bypass funnet.)

## 4. Topp 3 tiltak

1. **Anthropic spend limit i Console + reserver kostnad før kall (M2)** — eneste harde tak mot kostnadsangrep; tokenet er offentlig.
2. **Gjør widget-pairing til noe en angriper ikke kan vinne ved å polle (M1/L1)** — kode-/lenkebasert kobling, slutt å svare med eierdata i samme request, pairing-vindu per uuid.
3. **Flytt per-IP-grenser ut av KV (Rate Limiting-binding) og stopp skrive-forsterkning på `widget/sync`/`pair note` (M4)**, samt valider push-nøkler og fjern falske abonnement (M3) — ellers tømmer billige anonyme kall kvoten og slår av alle grensene.

## 5. Systemiske mønstre

- **Offentlig token = ingen autentisering.** Alt som er «bak token» må i praksis anses åpent. Hvert nytt anonymt-skrivbart KV-felt (push, widget, trail, pairing) er en forsterker. Nye funksjoner bør antas anonyme.
- **Fail-open overalt rundt KV.** `catch {}` rundt `put`, `kvGet` → `null`, `list().catch(()=>null)`. Per-isolate-minnet er ikke delt og tømmes ved `clear()`. Kombinert med M4 gir det «billig DoS av KV → grenser av».
- **Sjekk-så-bruk uten atomisk reservasjon** (budsjett, Azure-sekunder, TTS-tegn, push-tak, claim-vakt, pairing): alle har samme TOCTOU-mønster og tåler ikke parallellitet.
- **Capability-URL-er som hemmeligheter** (widget-id i path, push-endpoint, `fransk-widget-uuid`) uten rotasjon, i delt origin og i logger.
- **Hardening via «vakter» som forsterker andre feil**: claim-vakten (commit 2) låser en kapring i stedet for å hindre den (L1), push-taket (M3) gir DoS-flate, `Vary`/feilsvar er fine men flytter ikke risikoen.
- **Kommentarer som lover mer enn koden gjør**: «worst case $0,13/kall» (M2), «cannot be taken over» (L1/M1), «sikre» widget-id (L2).

## 6. Regresjoner fra siste 3 commits

Commit 4196971 (klientfikser), 8091805 (Worker), aa8e29c (CSP/CI/widget-id).

| # | Commit | Regresjon / ny svakhet | Alvor |
|---|---|---|---|
| M3 | 8091805 | Push-abonnementstak: kapring av slots, falske nøkler fjernes aldri, fail-open `list().catch` | MIDDELS |
| L1 | 8091805 | Claim-vakt + global pairing → widget kan ikke tas tilbake av eieren | LAV |
| L3 | 8091805 | `clientKey`: `::ffff:`-adresser (og `::1`) deler én bøtte (usikker, avhenger av CF) | LAV |
| L11 | 8091805 | Anthropic 4xx-status videreformidles → feil klientmelding/intern tilstand synlig | LAV |
| M1 (delvis) | 8091805 | `WIDGET_OWNER_TTL` 1 år gjør pairing-lekkasjen vedvarende (selve vinduet er eldre) | MIDDELS |
| L6 | 4196971 | `vite:preloadError`: flagg nullstilles etter 15 s → mulig reload-løkke | LAV |
| L7 | 4196971 | Backup-rollback svelger feil; UI hevder «Ingenting er endret» | LAV |
| L2 | aa8e29c | Widget-id: stille `Math.random`-fallback (usikker); eksisterende id-er uendret | LAV |
| L4 | aa8e29c | Ingen faktisk regresjon (fjernet `frame-ancestors` var allerede ignorert), men klikkjacking forblir ubeskyttet | LAV |
| L12 | aa8e29c | `npm audit --omit=dev` dekker ikke dev-/byggekjeden (23 funn, 2 kritiske, alle dev) | LAV |

**Verifisert uten regresjon:** `safeEqual` (korrekt, konstant tid, fail-closed på manglende secret), `normalizeMessages` (fjerner tomme turns og ledende assistant-turns; bruker aldri utrusted innhold utenom at `/` og `/voice` fortsatt sender over 20 meldinger à 4000 tegn, sluttende assistant-tur = prefill, ufarlig), IPv6-ekspansjon for vanlige adresser (`::`, kort, full, `::ffff:a.b.c.d` parse, sonesuffiks), `max_tokens`-validering (positivt heltall, tak 3000), `callAnthropic` (maks to forsøk, kost bokført ved avbrutte forsøk), voice-validering (reply/correction), debug-probes under tak, TTS-minnereserve (`ttsTotal`/`pruneSharedTotals` nøkkelmønstre samsvarer), `Vary: Origin`.
