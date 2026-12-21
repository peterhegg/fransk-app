# Bug-gjennomgang runde 1 — fransk-app (L'Atelier)

Uavhengig, read-only gjennomgang. Lest: `cloudflare-worker.js` (hele), `vite.config.js`, `wrangler.toml`, `.github/workflows/*`, `index.html`, `src/sw.js`, `src/sw-update.js`, `src/main.jsx`, `src/App.jsx`, `src/utils.jsx`, `src/habit/*`, `src/backup.js`, `src/storage-*.js`, `src/api.js`, `src/tts*.js`, `src/widget-link.js`, `src/hooks/*`, `src/pronunciation/*`, `PronunciationCoach.jsx`, `ChatScreen.jsx`, deler av `HomeScreen.jsx`/`WordsScreen.jsx`, spill-logikk (`*Logic.js`, `*Cards.js`), `tour/*`, `interview/*`.
Signaler: `npx eslint src` → 0 feil, 3 warnings (`react-hooks/exhaustive-deps` i `App.jsx` 235/265/359). `npx vitest run` → 137 filer / 2315 tester grønne (testene dekker ikke funnene under).
Ett funn (nr. 1) er reprodusert i et isolert scratch-skript (`loopcheck.mjs`, kopi av funksjonen).

---

## KRITISK

### [REACT/LOGIKK] `getQuizOptions` kan gå i evig løkke og fryse appen
**Fil:** `src/utils.jsx` (linje 156–160)  **Alvorlighetsgrad:** Kritisk
**Beskrivelse:** Etter at den scorede løkka har plukket distraktorer, fyller `while (distractors.length < Math.min(3, candidates.length))` opp med tilfeldige kandidater. Den krever like mange *distinkte* alternativer som `candidates.length` (opptil 3), men kandidatene kan samles til færre distinkte tekster enn det. Da terminerer løkka aldri, og hovedtråden henger (tvungen avslutning av appen).
Utløses når ≥3 kandidater har færre enn 3 distinkte alternativer ≠ riktig svar. Eksempler jeg har reprodusert:
- Ord uten oversettelse (`no: ""`, appen lager selv slike via `ChatScreen`/`parseLearnLine` m2-grenen) — alle gir alternativet `""`.
- `card.fr = "grand"` med bank-ord `"grand / grande"`, `"petit"`, `"petit / petite"` (første segment == riktig svar, eller to like `petit`).
Brukes av `startGlose`, `startGloseTier`, `startGramOvelse`, `nextGlose` m.fl. i `App.jsx`, `tidspressOptions` (`spillALogic.js`) og quiz-skjermene. Størst risiko med liten ordbank.
**Forslag til fix:**
```js
// After the scored loop: only take from options not yet used, then stop.
const unused = [...new Set(candidates.map(c => (isReverse ? c.fr : c.no).split(/\s*\/\s*/)[0].trim()))]
  .filter(o => o !== correct && !distractors.includes(o));
for (const o of shuffle(unused)) {
  if (distractors.length >= 3) break;
  distractors.push(o);
}
// remove the while-loop entirely
```

---

## HØY

### [FORRETNINGSLOGIKK/REACT] Stemmesamtalen sender brukerens setning dobbelt og med «|»-separerte alternativer
**Fil:** `src/hooks/useConversation.jsx` (linje 41–48), `src/hooks/useVoiceRecognition.jsx` (linje 150–158), `cloudflare-worker.js` (linje 251–265)  **Alvorlighetsgrad:** Høy
**Beskrivelse:**
1. `sendToApi` kaller `pushMessage({role:"user"...})` *før* `proxyFetch`, og sender så `history: historyRef.current.slice(-20)` (som allerede slutter på brukerens melding) **pluss** `userMessage`. Workeren legger til `userMessage` en gang til → to like user-meldinger på rad (dobbelt token-bruk, Claude ser samme setning to ganger). Det flipper også paritet: etter ~9 runder starter meldingslista med en `assistant`-melding (se funn om første rolle).
2. `useVoiceRecognition` setter `finalTranscript = alts.join("|")` når `accumulateFinals` er false (default). `useConversation.startListening` kaller `startRec(cb)` uten å splitte, så `transcript` = «bonjour|Bonjour!|bon jour|…» (opptil 5 alternativer) sendes som `userMessage` og vises i historikken. `SayWordScreen`/`SaySentenceScreen` gjør `split("|")`, samtalen gjør det ikke.
**Forslag til fix:**
```js
// useConversation.jsx
const res = await proxyFetch({
  history: historyRef.current.slice(-21, -1), // exclude the message just pushed
  userMessage,
  language: langCode,
}, { path: VOICE_PATH });
// ...and in startListening:
startRec((transcript, meta) => {
  const best = transcript.split("|")[0].trim();
  if (!best) { /* existing empty handling */ return; }
  sendToApi(best);
});
```

### [WORKER/FORRETNINGSLOGIKK] Meldingsliste kan starte med `assistant` etter `slice` (Anthropic krever første `user`)
**Fil:** `cloudflare-worker.js` (linje 251–265 og 1555–1563), `src/screens/ChatScreen.jsx` (linje 92–99)  **Alvorlighetsgrad:** Høy (verifiser mot API før fix)
**Beskrivelse:** `body.messages.slice(-MAX_MESSAGES)` (20) / `history.slice(-18)` kuttes uten å sikre at første melding er `user`. ChatScreen sender hele historikken, og siste melding er alltid `user`; ved ≥21 meldinger er første i `slice(-20)` alltid `assistant`. Meldings-API-et avviser det (`first message must use the "user" role`) — `interview/simulator.js:57` har en eksplisitt `while (messages[0].role !== "user") messages.shift()` av samme grunn. Resultat: lange chatter/samtaler gir plutselig 400 → proxyen videresender feilen (`Noe gikk galt`), eller 502 i `/voice`. Tomme `content`-strenger (ikke-strenger i `m.content` blir `""`) gir også 400.
**Forslag til fix:**
```js
function normalizeMessages(list) {
  const out = list.filter(m => m.content);
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}
// use in handleVoice (messages) and in the default proxy (safeBody.messages)
```

### [REACT/PWA] Push-abonnement regnes som «påslått» selv om Workeren avviser det
**Fil:** `src/hooks/usePushSubscription.js` (linje 19–30, 76–97, 126–139)  **Alvorlighetsgrad:** Høy
**Beskrivelse:** `postSubscription` gjør `await fetch(...)` uten å sjekke `res.ok`. Worker-svar 400/403/429/503 (ugyldig token, rate limit, KV nede) kaster ikke, så `subscribe` setter `localStorage "fransk-push-enabled" = "true"` og `enabled=true` — brukeren tror påminnelser virker, men serveren har ingen abonnement. Mount-effekten (`getSubscription().then(...)`) har heller ingen `.catch` (ubehandlet rejection).
**Forslag til fix:**
```js
async function postSubscription(sub) {
  const res = await fetch(/* … */);
  if (!res.ok) throw new Error(`push subscribe ${res.status}`);
}
// mount effect: add .catch(() => {})
```

### [LOCALSTORAGE] Feil under `loadWords` gir tom bank som umiddelbart overskriver lagrede ord
**Fil:** `src/utils.jsx` (linje 353–379, 336–351), `src/App.jsx` (`useEffect(() => { saveWords(words); }, [words])`, ~linje 213)  **Alvorlighetsgrad:** Høy
**Beskrivelse:** Enhver exception i `loadWords` (JSON som ikke er array → `arr.map` kaster; `localStorage.setItem(WB_MIGRATION_KEY)` i migreringen kaster ved quota; feil i en migrering) går i `catch` → `stashCorrupt` → `return []`. `App` lagrer `words` ved mount, så `"[]"` skrives rett over originalen. Eneste sikkerhetskopi er `…-corrupt-backup`, som (a) ikke lages hvis feilen var quota (samme `setItem` kaster), og (b) aldri overskrives, så en andre korrupsjon mister dataene. Migreringskoden skal være idempotent/avbrytbar, men en forbigående feil bør ikke føre til tapt bank.
**Forslag til fix:**
```js
// App.jsx: do not auto-save until load succeeded
const loadedOk = useRef(false);
const [words, setWords] = useState(() => { const r = loadWordsResult(); loadedOk.current = r.ok; return r.words; });
useEffect(() => { if (loadedOk.current || words.length) saveWords(words); }, [words]);
// utils.jsx: stashCorrupt should rotate (timestamped key) instead of "first one wins";
// wrap each migration step in its own try/catch and keep the pre-migration array on failure.
```

### [FORRETNINGSLOGIKK] `checkQuizAnswer` godtar helt feil svar som «close» på korte ord
**Fil:** `src/utils.jsx` (linje 110–115)  **Alvorlighetsgrad:** Høy
**Beskrivelse:** `threshold = Math.max(2, Math.floor(maxLen / 4))`. For ord på ≤7 tegn er terskelen alltid 2, og for 1–2 tegn-ord (à, y, en, ou, où, et, un …, vanlige på A1) er *enhver* 2-tegns streng «close» (`levenshtein("xx","en") = 2`). Kallerne bruker `passed = result !== "wrong"` (App.jsx `submitDagens/submitGlose/…`), så et helt gal svar teller som bestått og går ikke i «wrong»-køen. Eksempel: svar «ne» på «en» → `close`.
**Forslag til fix:**
```js
// threshold proportional to length, never ≥ the word length itself
const threshold = maxLen <= 3 ? 0 : maxLen <= 7 ? 1 : Math.floor(maxLen / 4);
// or require minDist < Math.min(maxLen, ...) so a total rewrite cannot be "close"
```

---

## MEDIUM

### [LOCALSTORAGE] Gjenoppretting av sikkerhetskopi kan bli halv og vises som «ugyldig fil»; den *slår sammen* i stedet for å erstatte
**Fil:** `src/backup.js` (linje 66–76), `src/screens/HomeScreen.jsx` (linje 575–588)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** `restoreBackup` kaller `rawStorage.setItem` per nøkkel uten rollback. Kaster `setItem` midtveis (quota), er halve dataene byttet, og `handleFile` sin `catch` viser «Filen er ikke en gyldig sikkerhetskopi» (misvisende). Dialogen sier «overskriver nåværende ord og fremgang», men nøkler som finnes lokalt og ikke i filen blir stående (ord fra backup + streak/log fra nå → inkonsistent). `parseBackup` validerer heller ikke `version` eller at verdiene er gyldig JSON (kun at de er strenger), så en korrupt verdi lagres og leses senere som korrupt.
**Forslag til fix:**
```js
export function restoreBackup(data) {
  // snapshot, then write; on failure restore snapshot and throw "restore-failed"
  const snapshot = {}; for (const [k] of own) snapshot[k] = rawStorage.getItem(k);
  try { /* writes */ } catch (e) { for (const [k, v] of Object.entries(snapshot)) v === null ? rawStorage.removeItem(k) : rawStorage.setItem(k, v); throw new Error("restore-failed"); }
}
// parseBackup: reject version > BACKUP_VERSION; JSON.parse-check values of known JSON keys.
// handleFile: show a different message for "restore-failed".
```

### [FORRETNINGSLOGIKK/SRS] «close» flytter repetisjonsnivået frem uten poeng
**Fil:** `src/App.jsx` (linje 680, 761, 874), jf. `src/utils.jsx` `applyAnswerToWord` (linje 522–531)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** `updateWordPoints` returnerer ordet uendret ved `"close"`, men `scheduleNext(w.level, passed)` kalles med `passed = result !== "wrong"` (true for close), så nivå +1 og lengre `nextReview` — mens `applyAnswerToWord` (brukt av øvelsene) hopper over scheduling ved close. To ulike regler for samme hendelse; dessuten er logikken kopiert 3 ganger i `App.jsx`.
**Forslag til fix:** Bruk `applyAnswerToWord(w, result, gc)` i alle tre stedene (og flytt `logWordAnswer` ut av `setWords`-updateren, se neste funn), eller sjekk `result === "close"` før `scheduleNext`.

### [REACT] Bivirkninger (`logWordAnswer`, localStorage) inne i `setWords`-updatere
**Fil:** `src/App.jsx` (linje 676, 757, 870; også `bumpSession` ~linje 913)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** Updater-funksjoner skal være rene. React kan kjøre dem flere ganger (StrictMode i dev, gjentatt render, ikke-eager state) → `logWordAnswer` dobler `todays-answers`/`word-errors`-oppføringer og `recordAidAnswer`. I produksjon er det sjelden, men det er en flakey kilde til feil tellere.
**Forslag til fix:** Beregn `updated` utenfor updateren fra `words`-snapshot (allerede gjort for `ptsBefore`), kall `logWordAnswer` én gang i handleren, og la `setWords(prev => prev.map(...))` kun være ren.

### [REACT] Import-resultat telles inne i `setWords`-updater og leses synkront
**Fil:** `src/screens/WordsScreen.jsx` (linje 218–299; tilsvarende i `GrammatikkbankenScreen.jsx` ~linje 90–120)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** `added`/`updated_count` økes inne i `setWords(prev => …)`, men `setImportResult({ added, updated: updated_count })` leses rett etter. React kjører bare updateren eager når køen er tom; ellers er tellerne 0 (viser «0 lagt til», teksten tømmes ikke, dialogen lukkes ikke). I dev/StrictMode kjøres updateren to ganger → dobbel telling.
**Forslag til fix:** Beregn ny liste og tellere utenfor updateren med `words` fra props, så `setWords(newList); setImportResult({added, updated})`.

### [REACT/MEMORY] Mikrofon/AudioContext lekker hvis oppsett feiler etter `getUserMedia`
**Fil:** `src/pronunciation/recorder.js` (linje 13–95)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** Etter `getUserMedia` kan `new MediaRecorder(stream)`, `new Ctx()` (mangler `AudioContext` → TypeError), `createMediaStreamSource` eller `recorder.start()` kaste. Da stoppes aldri `stream`-sporene (mikrofonen blir stående på, indikator i statuslinja), og `setInterval(poll)` er allerede opprettet før `recorder.start()` og kjører videre.
**Forslag til fix:**
```js
let setupDone = false;
try { /* recorder, AudioContext, poll, recorder.start() */ setupDone = true; }
finally { if (!setupDone) { clearInterval(poll); clearTimeout(maxTimer); stream.getTracks().forEach(t => t.stop()); actx?.close?.(); } }
// and create `poll`/`maxTimer` after recorder.start() succeeds
```

### [PWA] Gammel build + `skipWaiting`/`cleanupOutdatedCaches` → feil ved lat-lastede skjermer
**Fil:** `src/sw.js` (linje 7–10), `src/App.jsx` (lazy-importer, linje 40–71), `src/main.jsx`, `src/sw-update.js` (linje 45–49)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** Ny SW tar over åpen side umiddelbart (`skipWaiting` + `clients.claim`) og fjerner gamle precache-filer; GitHub Pages har også slettet gamle hashede chunker. Siden reloades først når den er skjult eller står på Hjem (`canReloadNow`). Åpner brukeren en `lazy()`-skjerm i mellomtiden, feiler `import()` (404), og det finnes ingen `vite:preloadError`-håndtering → hele appen erstattes av `ErrorBoundary` («Noe gikk galt»).
**Forslag til fix:**
```js
// main.jsx
window.addEventListener("vite:preloadError", (e) => { e.preventDefault(); window.location.reload(); });
```

### [SIKKERHET] `X-App-Token` er offentlig i bundlen; Origin-sjekken stopper bare nettlesere
**Fil:** `cloudflare-worker.js` (linje 1427–1456, 1478–1487, 1515–1520), `.github/workflows/deploy.yml` (`VITE_APP_TOKEN`), `src/constants.js`  **Alvorlighetsgrad:** Medium
**Beskrivelse:** `VITE_APP_TOKEN` inlines i JS-bundlen, og `Origin` kan settes fritt utenfor nettleser. Hvem som helst kan dermed spise opp dagsbudsjettet ($1), `AZURE_*`/`TTS_*`-kvotene (månedskvoter på gratisnivå), spamme `/push/test`, `/push/subscribe` (ingen KV-basert IP-grense) og `/widget/pair`. Skaden er begrenset av de interne grensene, men appen kan låses ute for resten av dagen/måneden (DoS-av-budsjett). Kjent design (kommentarer i koden), men ikke dokumentert som restrisiko.
**Forslag til fix:** Behold budsjett-/kvote-grensene; legg til per-IP *daglig* grense også på `/pronounce`, `/tts` og `/push/*`, og vurder Cloudflare Turnstile/rate-limiting-regel på Worker-ruta eller en kortlevd signert økt-token utstedt etter en enkel sjekk.

### [LOCALSTORAGE] Ubeskyttede `localStorage`-kall som kan krasje render
**Fil:** `src/utils.jsx` (linje 719–726 `getOrCreateWidgetUUID`, 828 og 856 `getTodaysGloseWords`), `src/App.jsx` (linje 136, 421, 535, 714, 720), `src/screens/ChatScreen.jsx` (linje 105–108), `src/hooks/usePushSubscription.js` (linje 72, 87)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** `getTodaysGloseWords` skriver til localStorage under rendering/oppstart uten try/catch (QuotaExceeded/SecurityError i privat modus → uncaught → ErrorBoundary). `ChatScreen` skriver `fransk-recent-texts` inne i en `setRecentTexts`-updater uten try (kaster under render). `getOrCreateWidgetUUID` og `useState(() => !localStorage.getItem(TUTOR_PREFS_KEY))` (App.jsx:136) likeså. Resten av koden bruker konsekvent try/catch, så dette er hull i mønsteret.
**Forslag til fix:** Pakk i `try { … } catch {}` eller introduser `safeSet(key, value)` / `safeGet(key)` i `utils.jsx` og bruk den overalt.

---

## LAV

### [REACT] `useVoiceRecognition` behandler bare første endelige resultat per `onresult`-event i akkumulerende modus
**Fil:** `src/hooks/useVoiceRecognition.jsx` (linje 146–171)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `return` etter første `isFinal` i `for`-løkka dropper øvrige resultater i samme event (Android Chrome kan levere flere). Intervju-simulatoren (`accumulateFinals: true`) kan miste setninger.
**Forslag til fix:** Bytt `return` til `continue` i den aktuelle grenen.

### [WORKER] `callAnthropic` kan gjøre tre kall (og tellevirkning to ganger)
**Fil:** `cloudflare-worker.js` (linje 230–241)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** Hvis første forsøk gir 502/503/529 og *retry* kaster (timeout), fanger `catch` det og kjører et tredje `attempt()`. Hvert kastet forsøk legger også estimert worst-case-kost (`max_tokens`) i budsjettet.
**Forslag til fix:** Skill `try` for første kall fra retry; maks to forsøk totalt.

### [WORKER] Dags-IP-teller økes før input er validert; KV-tellere uten atomisitet
**Fil:** `cloudflare-worker.js` (linje 140–153, 1530–1567, 461–467, 486–492)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** (a) `checkDailyIPLimit` teller også forespørsler som deretter avvises som 400 (`Bad Request`). (b) `recordCost`/`addTtsUsage` er read-modify-write mot KV uten atomisitet; to isolater kan miste en oppdatering (undertelling). TTS har ingen per-isolate-kopi (slik budsjett og Azure har), så TTS-kvote «åpner» når KV-kvoten er brukt.
**Forslag til fix:** Valider body før dags-telling; bruk Durable Object eller aksepter og dokumenter undertelling; legg `memoryTotal`-mønsteret rundt TTS-tellere.

### [WORKER] `max_tokens` ≤ 0 og ikke-streng `reply` slippes gjennom
**Fil:** `cloudflare-worker.js` (linje 1548–1551, 313–316)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `Number.isInteger(-5)` er sant → `min(-5, 3000)` = −5 → 400 fra Anthropic. I `handleVoice` kan `parsed.reply` være ikke-streng (objekt) og når tilbake til klienten som `reply`; ved avkuttet JSON (`max_tokens: 400`) vises/leses rå JSON-tekst høyt.
**Forslag til fix:** `Math.max(1, …)`; `typeof parsed.reply === "string"`; valider `correction`-formen (`original/corrected/explanation` strenger).

### [WORKER] IPv6-prefiks fra komprimert adresse blir feil; DST gir dobbel push kl. 02
**Fil:** `cloudflare-worker.js` (linje 198–200, 1081–1084, 1136)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `ip.split(":").slice(0,4)` på `2001:db8::1` (komprimert) gir ikke /64. Ved høstens sommertid-overgang forekommer Oslo-timen «02» to ganger → abonnenter med `scheduledTime = "02:00"` får to påminnelser.
**Forslag til fix:** Ekspander IPv6 før prefiks (eller bruk `new URL(`http://[${ip}]`)`-parsing); lagre `lastSentDate` per abonnement og hopp over hvis allerede sendt i dag.

### [PWA/TTS] Neural TTS: ett avvist klipp pauser all neural tale i 60 s; 4 s timeout bruker kvote uten å cache
**Fil:** `src/tts-clips.js` (linje 14, 44–57)  **Alvorlighetsgrad:** Medium
**Beskrivelse:** Ved `!res.ok` settes `pausedUntil = now + 60 s` for alle feil som ikke er `rate_limited`. Workeren svarer 400 `bad_request` for tekst >400 tegn (klienten sjekker ikke lengde) eller ugyldig tekst, og én slik tekst slår av neural lyd for alt i et minutt. `FETCH_TIMEOUT_MS = 4000` kutter forespørselen klient-side mens Workeren/Azure allerede har telt og belastet kvoten; klippet blir aldri cachet, og neste forsøk teller på nytt.
**Forslag til fix:**
```js
if (text.length > 400) return null;                 // before fetching
const lasting = code !== "rate_limited" && code !== "bad_request" && [429, 503, 403, 404].includes(res.status);
// 400 -> no pause; raise FETCH_TIMEOUT_MS (or keep fetching in background and cache even after timeout)
```

### [FORRETNINGSLOGIKK] Dagens økt viser gårsdagens økt etter midnatt hvis appen står åpen
**Fil:** `src/hooks/useDagensOkt.js` (linje 26, 54–60)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `session` leses én gang ved mount; effekten ved `screen === "home"` kaller `loadSession(today)` som gir `null` for gårsdagens, men `setSession` kalles bare `if (s)`. Gårsdagens ferdige økt står dermed i `state` til reload.
**Forslag til fix:** `if (!s) { setSession(null); return; }` ved første linje i effekten.

### [LOCALSTORAGE] Import mangler områdesjekk på `level`/`points`
**Fil:** `src/wordbank/import.js` (linje 7–22), `src/screens/WordsScreen.jsx` (linje 232–250, 275–290)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `num()` godtar alle endelige tall. `level` utenfor `0..SR_INTERVALS.length-1` gir `SR_INTERVALS[level] === undefined` → `nextReview: NaN` (JSON → `null` → alltid «due»); `points` negative/>20 forvrenger tier og «mestret». `[pts:…]` i tekstimport er heller ikke begrenset.
**Forslag til fix:**
```js
const bounded = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
level: bounded(w.level, 0, 5), points: bounded(w.points, 0, 20)
```

### [REACT] Skjult feilmelding/null-sjekk og tomme lister
**Fil:** `src/screens/horTalletLogic.js` (linje 64–72), `src/utils.jsx` (linje 400–407, 446–453, 619–630)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `drawBags([], n)` er evig løkke (tom range). `loadStreak()` returnerer `null` hvis lagret verdi er `"null"` → `s.lastDate` kaster i `touchStreak`. `loadAnswerCount()` kan gi `NaN` (`parseInt` av ugyldig verdi) som lagres som `"NaN"` og forgifter `retestRound`-sammenligninger. Aktivitetslogg-oppføringer uten `date` krasjer `sort(... localeCompare)` i `saveActivityLog` (alle senere logginger tapes stille).
**Forslag til fix:** `if (!items.length) return [];`; `const v = JSON.parse(...); return v && typeof v === "object" ? v : default`; `Number.isFinite(n) ? n : 0`; `.filter(e => e && typeof e.date === "string")`.

### [FORRETNINGSLOGIKK] Ubalansert tilfeldig utvalg (`sort(() => Math.random() - 0.5)`)
**Fil:** `src/App.jsx` (linje 481, 713), `src/screens/HistoriediktatScreen.jsx` (linje 31), `src/screens/KategorisorteringScreen.jsx` (linje 38)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** Komparator-shuffle er ikke uniform (V8 gir sterkt skjev fordeling for små lister) og mutasjonsfritt kun fordi `filter` kopierer. Appen har allerede `shuffle()` (Fisher–Yates).
**Forslag til fix:** `shuffle(words.filter(...)).slice(0, 5)`.

### [KVALITET] Inkonsistent standardmål for daglig svar (20 / 40 / `STREAK_ANSWERS`)
**Fil:** `src/App.jsx` (`syncWidgetData`, `profile.dailyGoal || 20`), `src/screens/HomeScreen.jsx` (linje 843, 1086: `|| 40`), `cloudflare-worker.js` (linje 1215, 1359: `|| 20`), `src/habit/streak.js` (`STREAK_ANSWERS = 40`)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** Fallback varierer mellom 20 og 40 for samme størrelse; widgeten/historikk-siffer kan vise annet mål enn appen hvis profilverdien er 0/mangler.
**Forslag til fix:** Importer `STREAK_ANSWERS` overalt (`profile.dailyGoal || STREAK_ANSWERS`); i Workeren én konstant `DEFAULT_DAILY_GOAL = 40`.

### [PWA/NETTLESER] `revokeObjectURL` rett etter `a.click()`; lookbehind-regex i `tts.js`
**Fil:** `src/screens/WordsScreen.jsx` (linje 337–341, 357–361), `src/screens/GrammatikkbankenScreen.jsx` (linje 83–87), `src/tts.js` (linje 46)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** Nedlasting avbrytes i noen nettlesere (Safari/Firefox) når URL-en frigis straks og `<a>` ikke ligger i DOM (`backup.js` gjør det riktig med 10 s timeout). `text.split(/(?<=[.!?…])\s+/)` er en lookbehind-literal som gir SyntaxError ved parse i Safari < 16.4 og dermed ødelegger hele bundlen der.
**Forslag til fix:** Gjenbruk en delt `downloadText(name, text)` med `appendChild`/`remove` + `setTimeout(revoke, 10000)`; erstatt lookbehind med `text.match(/[^.!?…]+[.!?…]*\s*/g) || [text]`.

### [CI/CD] Mangler validering av `VITE_VAPID_PUBLIC_KEY`; Pages-deploy kan avbrytes midt i; Worker-deploy uten tester
**Fil:** `.github/workflows/deploy.yml` (linje 14–17, 31–47), `.github/workflows/deploy-worker.yml`  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `VITE_VAPID_PUBLIC_KEY` kontrolleres ikke (manglende nøkkel gir stille «push støttes ikke»). `concurrency.cancel-in-progress: true` i gruppen `pages` kan avbryte en deploy som allerede publiserer (GitHub anbefaler `false` for Pages). Worker-deploy trigges på push til `main` uten å kjøre `npm test`.
**Forslag til fix:** Legg til `[ -z "$VITE_VAPID_PUBLIC_KEY" ] && echo "::warning::…"`; `cancel-in-progress: false`; la `deploy-worker` ha `needs`/egen `npm ci && npm test`-steg.

### [KVALITET] Hardkodede verdier, død kode og lint-advarsler
**Fil:** `cloudflare-worker.js` (linje 960 `mailto:…` i VAPID `sub`, 1062/1142 `/fransk-app/icon-192.png`, 1087 `GOAL_DATE` dupliserer `habit/readiness.js`), `src/utils.jsx` (linje 206–225 og 367 `migrateWord` kloner alltid → `dirty` alltid true; 638–639 `logVocabSession/logGrammarSession` er tomme; 831–832 `if (…) return saved; return saved;`; 880–885 `needsNewVocab` bruker rå `w.fr` mens resten bruker `normFr`), `src/sw.js` (linje 55–57 `SKIP_WAITING`-melding ubrukt), `src/App.jsx` (linje 235, 265, 359 exhaustive-deps; `linkWidget`/`touchStreakIfNew` fanges fra første render i `[]`-effekter — ufarlig nå fordi de bare leser storage, men skjør), `index.html` (CSP `frame-ancestors` i `<meta>` ignoreres av nettleseren)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** Se parentes. Ingen er akutt feil, men: personlig e-post i Worker-kode, base-sti hardkodet i Worker, duplisert måldato, redundant skriving ved hver oppstart (`dirty` alltid sann), tomme eksporterte funksjoner, og to ulike normaliseringsregler for «kjent ord».
**Forslag til fix:** Flytt `sub` og ikon-sti til `env`/`wrangler.toml [vars]`; send `GOAL_DATE` via `/widget/sync` (finnes allerede som `interviewDate`); fjern tomme funksjoner; bruk `normFr` i `needsNewVocab`; legg til manglende deps eller `useRef`-wrapper (`useLatest` finnes i `hooks/useLatest.js`).

### [YTELSE] `a11y-live` og `HomeScreen` gjør tung arbeid per render/mutasjon
**Fil:** `src/a11y-live.js` (linje 20–31), `src/screens/HomeScreen.jsx` (linje 1070–1130)  **Alvorlighetsgrad:** Lav
**Beskrivelse:** `MutationObserver` på hele `#root` beregner `node.textContent` for hver innsatt node før lengdefilteret (store skjerm-wrappere gir stor tekst-concat). `HomeScreen` kaller `loadActivityLog()` (JSON.parse) flere ganger per render, og re-rendrer hvert minutt.
**Forslag til fix:** Sjekk `node.childElementCount`/`textContent.length` før trimming, eller observer kun `role=status`-kandidater; memoiser aktivitetslogg per render med `useMemo`.

---

## Oppsummering

| Alvorlighet | Antall |
|---|---|
| Kritisk | 1 |
| Høy | 5 |
| Medium | 9 |
| Lav | 14 |
| **Sum** | **29** |

(Medium: gjenoppretting, SRS «close», updater-bivirkninger, import-teller, mic-lekkasje, stale chunk/SW, offentlig token, ubeskyttet localStorage, og «Neural TTS»-pause — sistnevnte står under LAV-overskriften i rapporten, men er Medium og er talt som Medium.)

### Topp 3 å fikse først
1. **`getQuizOptions` evig løkke** (`src/utils.jsx:156`) — fryser appen; trivielt å fikse, treffer quiz/Tidspress ved liten bank eller ord uten oversettelse.
2. **Stemmesamtalen** (`useConversation.jsx:41–48` + `useVoiceRecognition.jsx:157`): dobbel brukermelding + «|»-alternativer + første-rolle-feil i Workeren (`normalizeMessages`) — feil data hver eneste tur og mulige 400/502 i lange samtaler.
3. **Datatap-/falsk-status-feil:** `loadWords`-fallback som overskrives (`utils.jsx:353` + `App.jsx` auto-save) og `postSubscription` uten `res.ok` (`usePushSubscription.js:19`) — begge gir stille feil som brukeren ikke ser før det er for sent.
