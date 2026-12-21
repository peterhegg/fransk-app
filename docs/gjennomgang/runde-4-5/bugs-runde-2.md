# Bug-gjennomgang runde 2 (uavhengig)

Kontroll: `npx vitest run` → 139 filer / 2360 tester grønne (1 hoppet over). `npx eslint src cloudflare-worker.js` → 0 feil, 3 `exhaustive-deps`-varsler (se Lav-funn). Gjennomgang: utils/streak/hooks/App/recorder/tts/backup/widget-link/push-hook/SW/CI + hele worker. Spill- og skjermfiler er stikkprøvet (ikke lest linje for linje).

---

## HØY

### [LOGIKK] Flervalg vurderes med uklar (Levenshtein) sjekk: feil valg kan telle som «close» og bestå
**Fil:** `src/App.jsx` (linje 731–766, 856–879), `src/utils.jsx` (94–125, 137–158), `src/components/QuizExerciseScreen.jsx` (44, 165)
**Alvorlighetsgrad:** Høy
**Beskrivelse:** I choice-modus sendes den valgte alternativteksten gjennom `checkQuizAnswer`, som er laget for fritekst. `getQuizOptions` velger dessuten distraktorer med *lik lengde*, altså akkurat de ordene som havner innenfor `threshold`. For ord på 3–5 tegn er `threshold = 2`: `"bil"` vs. `"bok"` har avstand 2 → `"close"`. `submitGlose`/`submitGramOvelse` bruker `passed = result !== "wrong"`, så et feil valg gir `correct+1` i statistikken og `scheduleNext(level, true)` (SRS-nivået øker) uten at poengene endres. Et A1/A2-ordforråd har mange korte ord, så dette skjer ofte. Flervalg-skjermen (`MultipleChoiceOnlyScreen`) har samme rot, men bruker `passed = res === "correct"`: «close» gir ingen poengendring, men `scheduleNext(level, false)` nullstiller nivået. De to skjermene oppfører seg altså ulikt for samme svar.
**Forslag til fix:**
```js
// utils.jsx
export function checkChoiceAnswer(selected, card, reverse = false) {
  const field = reverse ? card.fr : card.no;
  const correct = field.split(/\s*\/\s*/)[0].trim();
  return normalizeAnswer(selected) === normalizeAnswer(correct) ? "correct" : "wrong";
}
// App.jsx submitGlose / submitGramOvelse:
const result = gloseMode === "choice" ? checkChoiceAnswer(gloseInput, gloseCard, isReverse) : checkQuizAnswer(gloseInput, gloseCard, isReverse);
```
(Hvis ordet har flere varianter og brukeren kan velge en annen variant enn den første, sammenlign mot alle `field.split("/")`.)

### [DATA] `didWordsLoadFail`-vernet er ufullstendig, og enhver unntakssituasjon i `loadWords` regnes som «korrupt»
**Fil:** `src/utils.jsx` (343–354, 361–387), `src/App.jsx` (216)
**Alvorlighetsgrad:** Høy
**Beskrivelse:** (1) `loadWords` fanger *alle* unntak (også `QuotaExceededError` fra `localStorage.setItem(WB_MIGRATION_KEY…)` på linje 319, eller et enkelt ord med `fr: 5` som får `fr.replace` til å kaste i `migrateWord`) og behandler dem som korrupt data: hele ordbanken vises som tom, og `stashCorrupt` forsøker å skrive en *ekstra* kopi av hele banken inn i en (kanskje full) localStorage. (2) Vernet i App er `if (didWordsLoadFail() && words.length === 0) return;`. Det gjelder bare mens listen er tom. Så snart «Dagens fem gloser» eller chatten legger til ett ord (`[...prev, nw]`), kjører `saveWords([ett ord])` og overskriver den ekte (uleste) verdien. Stash-kopien finnes, men det er ingen UI/auto-gjenoppretting; brukeren ser en nullstilt bank.
**Forslag til fix:**
```js
// utils.jsx: bare ekte parse-feil er «korrupt»; ellers returner arr uten migrering
let arr;
try { arr = JSON.parse(s); if (!Array.isArray(arr)) throw new Error("not-array"); }
catch { wordsLoadFailed = true; stashCorrupt(WORDS_KEY, s); return []; }
let cleaned = arr;
try { cleaned = /* migrations … */ } catch (e) { console.error(e); cleaned = arr; }

// App.jsx: aldri auto-lagre mens lasting har feilet, uansett lengde
useEffect(() => { if (didWordsLoadFail()) return; saveWords(words); }, [words]);
// + vis banner «Ordbanken kunne ikke leses» med knapp som gjenoppretter fra `-corrupt-backup`
```

---

## MEDIUM

### [UX] Daglig mål 150 kan velges, men nullstilles til 40 ved hver lasting
**Fil:** `src/utils.jsx` (777), `src/screens/HomeScreen.jsx` (844–846)
**Alvorlighetsgrad:** Medium
**Beskrivelse:** Profilmodalen tilbyr `[20, 40, 60, 100, 150]`. `loadUserProfile` migrerer «gammel standard» `dailyGoal === 150` til 40 hver gang profilen leses. Velger brukeren 150, vises 40 ved neste åpning, og mål/streak/widget bruker 40. Valget er umulig å gjøre.
**Forslag til fix:** Fjern 150 fra valglisten, eller kjør migreringen én gang med flagg (`fransk-goal-migrated`) i stedet for ved hver lasting.

### [WORKER] Widget-eierpost får 365 dagers TTL, men fornyes aldri: widgeten slutter å virke etter ett år
**Fil:** `cloudflare-worker.js` (13, 1334, 1435)
**Alvorlighetsgrad:** Medium
**Beskrivelse:** `{ owner }`-posten skrives med `expirationTtl: WIDGET_OWNER_TTL` bare når `link` sendes (én gang ved kobling) eller ved paring. Vanlige syncs leser den bare (`held[i]`). Etter 365 dager forsvinner posten; `handleWidgetData` får `raw = null` → `{ waiting: true }` til brukeren kobler på nytt. Før endringen hadde posten ingen TTL.
**Forslag til fix:**
```js
// handleWidgetSync: refresh owner records this app holds
const refresh = listed.filter((id, i) => id !== claimed && widgetOwner(held[i]) === uuid);
...refresh.map(id => env.RATE_LIMIT_KV.put(`widget:${id}`, JSON.stringify({ owner: uuid }), { expirationTtl: WIDGET_OWNER_TTL })),
```

### [REACT] Stemmesamtale: ingen avbrudd av pågående forespørsel, svaret leses opp etter at skjermen er forlatt eller nullstilt
**Fil:** `src/hooks/useConversation.jsx` (36–66, 114–124), `src/screens/VoiceScreen.jsx` (54–56)
**Alvorlighetsgrad:** Medium
**Beskrivelse:** `sendToApi` har ingen `AbortController`/mount-vakt. Forlater brukeren skjermen mens status er «thinking», kjører `stopAll()` (stopper bare nåværende lyd), men `await proxyFetch` fullføres senere: `speak(data.reply)` leser opp svaret på en annen skjerm, og `logSpeakingAnswer()` teller et svar. Samme med `reset()`: svaret fra den gamle samtalen skrives inn i den nye historikken.
**Forslag til fix:**
```js
const abortRef = useRef(null); const epochRef = useRef(0);
// sendToApi: const epoch = epochRef.current; abortRef.current = new AbortController(); proxyFetch(..., { signal });
// etter await: if (epoch !== epochRef.current) return;
// reset()/stopAll(): epochRef.current++; abortRef.current?.abort();
```

### [WORKER/REGRESJON] Push-tak 20: foreldede abonnementer fjernes bare ved cron-sending, så en ny enhet kan bli stengt ute i opptil 90 dager
**Fil:** `cloudflare-worker.js` (1128–1133, 1233), `src/hooks/usePushSubscription.js` (30, 84–89)
**Alvorlighetsgrad:** Medium
**Beskrivelse:** Et abonnement slettes bare ved `404/410` når cron faktisk sender til det (kun i brukerens valgte time, og bare når dagen ikke er «ferdig»), ellers ved 90 dagers TTL. Endepunkter roterer (ominstallering, «Slå av/på», FCM-rotasjon), så etter ~20 nye endepunkter svarer `/push/subscribe` 429. Klienten (`res.ok`-sjekken er ny) viser da bare «Kunne ikke slå på påminnelser», selv om nettleseren allerede har et levende abonnement.
**Forslag til fix:** Når taket nås: slett eldste oppføring (`list` + sorter på metadata/`createdAt`) i stedet for å avvise; og/eller send `widgetUuid` og fjern andre abonnement med samme `widgetUuid` ved subscribe.

### [REACT] Import-handlerne bruker sideeffekter i `setWords`/`setGrammarWords`-oppdaterere og leser tellerne rett etterpå
**Fil:** `src/screens/WordsScreen.jsx` (219–312), `src/screens/GrammatikkbankenScreen.jsx` (86–127)
**Alvorlighetsgrad:** Medium
**Beskrivelse:** `added`/`updated_count` økes inni oppdatereren, og `setImportResult({ added, updated })` leses rett etter. React 18 garanterer ikke synkron kjøring av oppdatereren (den kjøres eager bare når køen er tom; ellers under neste render). Da vises «0 lagt til», og `added + updated_count > 0` er falsk, så importteksten ryddes ikke. Oppdatereren kaller dessuten `nextWordId()` (urent; dobbeltkjøres i StrictMode).
**Forslag til fix:** Beregn resultatet utenfor oppdatereren: `const { next, added, updated } = mergeImport(wordsRef.current, parsed); setWords(next); setImportResult({ added, updated });` (bruk `useLatest`/ref for gjeldende `words`).

### [LOGIKK] Flervalg-skjermen behandler «close» inkonsistent med de andre øvelsene
**Fil:** `src/components/MultipleChoiceOnlyScreen.jsx` (≈95–123)
**Alvorlighetsgrad:** Medium
**Beskrivelse:** `passed = res === "correct"`; ved `"close"` endres ikke poeng (`updateWordPoints` returnerer ordet), men `scheduleNext(w.level, false)` nullstiller SRS-nivået. Se også første Høy-funn, som fjerner årsaken.
**Forslag til fix:** Bruk `checkChoiceAnswer` (eksakt) her også.

### [CI] `npm audit --omit=dev --audit-level=high` blokkerer hele deployen
**Fil:** `.github/workflows/deploy.yml` (33–34)
**Alvorlighetsgrad:** Medium (regresjon)
**Beskrivelse:** Et nytt advisory i en prod-avhengighet (react, framer-motion, fontsource) eller et midlertidig avbrudd i npm-registeret stopper deploy, også for en uskyldig hotfix. Steget kjører før tester og secret-validering, og er uavhengig av koden som endres.
**Forslag til fix:** `continue-on-error: true` på steget (og vis resultatet), eller flytt til en egen planlagt workflow (`schedule:`) som varsler men ikke blokkerer.

---

## LAV

### [LOGIKK/REGRESJON] `getQuizOptions` kan nå gi færre enn 4 valg, og tomme alternativer
**Fil:** `src/utils.jsx` (137–158)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** Fjerningen av fallback-løkken er riktig (den kunne gå i evig løkke når alle kandidater hadde lik tekst), men resultatet kan bli `[correct]` alene eller to valg. I tillegg slipper tomme felt gjennom (`no: ""` fra `parseLearnLine`, gammel import, `w.no || ""`), så en tom knapp kan dukke opp som distraktor.
**Forslag til fix:** `scored` filtrerer `field !== ""`; kall-stedene bør bruke `options.length < 2` som «for få ord»-sjekk.

### [BACKUP/REGRESJON] `MAX_BACKUP_BYTES` måles i tegn på dobbeltescapet JSON og feilen vises som «ugyldig»
**Fil:** `src/backup.js` (11, 179), `src/screens/HomeScreen.jsx` (579–588)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** Backupen inneholder verdiene som JSON-strenger inni JSON (hvert `"` → `\"`, 10–20 % større), inkludert `*-corrupt-backup` og `*-id-repair-backup`-nøkler som dupliserer hele ordbanken. En backup fra en nesten full localStorage kan overstige 5 MiB og avvises med den generiske teksten «Filen er ikke en gyldig sikkerhetskopi» (`too-large`/`unsupported-version` mappes ikke).
**Forslag til fix:** Ekskluder `-corrupt-backup`/`-id-repair-backup` i `isExcluded`, øk grensen til 20 MiB, og map `too-large` til egen melding.

### [WORKER/REGRESJON] `clientKey` slår alle IPv4-mappede og loopback-adresser sammen til «0:0:0:0»
**Fil:** `cloudflare-worker.js` (209–236)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** `::ffff:1.2.3.4` og `::ffff:5.6.7.8` (og `::1`) utvides til `[0,0,0,0,0,ffff,…]` og første 4 grupper er alltid `0:0:0:0`, så de deler én rate-limit-/dagsbøtte. Før fikk hver sin nøkkel. Cloudflare sender normalt ren IPv4, så praktisk risiko er liten.
**Forslag til fix:** `const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip); if (m) return m[1];` først i `clientKey`.

### [WORKER] Ren tekst som begynner med `[` eller `{` avvises som 502 i /voice
**Fil:** `cloudflare-worker.js` (379–388)
**Alvorlighetsgrad:** Lav (regresjon)
**Beskrivelse:** `/^\s*[{[]|"reply"\s*:/` treffer også gyldige svar som «[Pierre] Bonjour…». Sjeldent, men brukeren får «Tjenesten er midlertidig nede».
**Forslag til fix:** Test bare `/^\s*\{/` eller at `rawText` inneholder `"reply"`.

### [SIKKERHET/KVALITET] Personlig e-postadresse hardkodet i VAPID-`sub`
**Fil:** `cloudflare-worker.js` (1042)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** `sub: "mailto:…"` ligger i et offentlig repo. Bør komme fra en miljøvariabel (`env.VAPID_SUBJECT`).
**Forslag til fix:** `sub: env.VAPID_SUBJECT || "mailto:noreply@example.com"`.

### [LOGIKK] Opptaks-initialiseringsfeil rapporteres som «Fant ingen mikrofon»
**Fil:** `src/pronunciation/recorder.js` (41–46, 95–98)
**Alvorlighetsgrad:** Lav (regresjon)
**Beskrivelse:** Både `new MediaRecorder`, `AudioContext` og `recorder.start()`-feil får `code: "audio-capture"`. Brukeren får feil hjelpetekst (f.eks. `NotSupportedError` for codec). Opprydningen (stream, timere, context) er korrekt.
**Forslag til fix:** `code: e?.name === "NotSupportedError" ? "unsupported" : "audio-capture"`.

### [LOGIKK] Prototype-nøkler i `fransk-word-errors` (samme klasse som memory-aid-fiksen)
**Fil:** `src/utils.jsx` (686–705)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** `store[fr] || {...}` for et ord som `"constructor"` gir `Object`-funksjonen; `entry.errors[today]` kaster, og feilen svelges av `try/catch`. Ordet registreres aldri som feil. Praktisk uten betydning for fransk, men mønsteret finnes også for `CACHE_KEY`-lignende lagre andre steder.
**Forslag til fix:** `Object.hasOwn(store, fr) ? store[fr] : {...}`.

### [KVALITET] Daglig mål: `streakGoalMet` får `null`/`0` ved hånd-redigert profil → streak uten svar
**Fil:** `src/utils.jsx` (449, 775), `src/habit/streak.js` (17–18)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** Default-parameteren gjelder bare `undefined`. `{...DEFAULT_PROFILE, ...JSON.parse(s)}` lar `dailyGoal: null/0` overstyre standarden, og `answers >= null` er sant → dagen teller som fullført uten et eneste svar. HomeScreen/App bruker `|| DEFAULT_DAILY_GOAL` og er trygge.
**Forslag til fix:** `goal: loadUserProfile().dailyGoal || DEFAULT_DAILY_GOAL`, og `goal = STREAK_ANSWERS` → `Number(goal) > 0 ? goal : STREAK_ANSWERS` i `streakGoalMet`.

### [KVALITET] `loadWords` skriver alltid tilbake, og flere faner overskriver hverandre
**Fil:** `src/utils.jsx` (366–376)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** `migrateWord` returnerer alltid et nytt objekt, så `dirty` er alltid sann og banken skrives på hver oppstart. Ingen `storage`-event: to åpne kopier (PWA + fane) overskriver hverandres endringer (siste skriver vinner).
**Forslag til fix:** Sammenlign på verdi (`JSON.stringify(cleaned) !== s`) før lagring; lytt på `window.addEventListener("storage", …)` og last på nytt.

### [KVALITET] Duplisert/hardkodet standardmål og død kode
**Fil:** `cloudflare-worker.js` (10, 1409), `src/utils.jsx` (652–653), `src/hooks/useConversation.jsx` (20)
**Alvorlighetsgrad:** Lav (regresjon for første del)
**Beskrivelse:** `DEFAULT_DAILY_GOAL = 40` finnes nå på to steder med «keep in sync»-kommentar, og `widgetSample()` har fortsatt `dailyGoal: 40` hardkodet. `logVocabSession`/`logGrammarSession` er tomme funksjoner som kalles ni steder. `estimatedLevel` i `useConversation` er en konstant «A2» i `useState`.
**Forslag til fix:** Bruk konstanten i `widgetSample`; fjern de tomme loggerne og kallene.

### [LINT] Tre `exhaustive-deps`-varsler skjules av `lint --quiet` i CI
**Fil:** `src/App.jsx` (235, 265, 359)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** Effektene bruker `touchStreakIfNew`/`linkWidget` fra første render. I dag er det trygt (funksjonene leser bare localStorage/stabile setters), men det blir en feilkilde hvis de begynner å lese state.
**Forslag til fix:** Dokumentér med `eslint-disable-next-line` + begrunnelse, eller flytt funksjonene til modulnivå/`useRef`.

### [WORKER] Azure-retry teller som ett kall
**Fil:** `cloudflare-worker.js` (655–676, 794)
**Alvorlighetsgrad:** Lav
**Beskrivelse:** `callAzure` gjør opptil to HTTP-kall per `addAzureUsage(…, 1, 0)`; den andre forsøket (5xx/timeout) telles ikke mot `AZURE_DAILY_CALLS`. Påvirker bare en intern grense.
**Forslag til fix:** `await addAzureUsage(env, usage, Math.max(0, meta.attempts - 1), 0)` etter kallet.

---

## Oppsummering
- Kritisk: 0 · Høy: 2 · Medium: 7 · Lav: 12 (totalt 21)
- Topp 3: (1) flervalg vurderes fuzzy → feil svar teller som riktig/bestått; (2) `loadWords`-feil + ufullstendig vern → bank kan nullstilles stille; (3) widget-eierpost utløper etter 365 dager uten fornyelse.

## Regresjoner fra siste 3 commits
- `didWordsLoadFail`/`stashCorrupt` (Høy): vernet bare mens listen er tom; alle unntak regnes som korrupt.
- `WIDGET_OWNER_TTL` (Medium): ingen fornyelse.
- Push-tak 20 + `res.ok`-kast i `postSubscription` (Medium): utestenging; ingen opprydding av gamle endepunkter.
- `npm audit` i deploy.yml (Medium): blokkerer deploy.
- `getQuizOptions` uten fallback (Lav): færre/tomme valg (selve fjerningen fikset en evig løkke).
- `MAX_BACKUP_BYTES`/`parseBackup` (Lav): størrelse og feilmelding.
- `clientKey` IPv6 (Lav): IPv4-mappede adresser kollapser.
- `handleVoice` råtekst-avvisning (Lav): `[`/`{`-start.
- `recorder.js` (Lav): feil kode for MediaRecorder-feil.
- `DEFAULT_DAILY_GOAL` (Lav): duplisert i worker, `widgetSample` ikke oppdatert.

Sjekket og funnet i orden (ingen funn): `checkQuizAnswer`-terskel (kun ord ≤2 tegn påvirket, ingen NaN), `useDagensOkt` (`setSession(null)` er riktig ved dagsskifte), `vite:preloadError` (flagget nullstilles etter 15 s; ingen reload-løkke), Fisher–Yates-byttene (`shuffle` er importert overalt), `downloadText`, memory-aid `Object.hasOwn`, import-klemming (`clampPoints`/`clampLevel`), `normalizeMessages`, `callAnthropic`-retry (to forsøk totalt, kostnad regnskapsført), `max_tokens`-validering (alle klientkall bruker heltall), `cleanCorrection`, `safeEqual`, `Vary: Origin`, `persist-credentials: false`, CSP (`media-src blob:` dekker `new Audio(blob)`; `frame-ancestors` i meta var uansett ignorert), `restoreBackup`-rollback (snapshot inkluderer migrasjonsflaggene).
