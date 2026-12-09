# Uttalecoach — sikkerhets- og bug-gjennomgang (2026-12-09)

Omfang: kun diffen `d4b8cc4..HEAD` på `claude/uttalecoach-b-098b0d` (Worker-rutene `/pronounce` og `/pronounce/coach`, `src/pronunciation/*`, `PronunciationCoach`, `WeakSoundsPanel`, `PronunciationFallback`, de to Si-skjermene, `src/api.js`). Resten av kodebasen er ikke gjennomgått her — se `BUG-REPORT.md` for den.

Kartlegging: React 18 + Vite PWA på GitHub Pages; eneste backend er Cloudflare Worker (KV for grenser). Nye eksterne tjenester: Azure Speech (lyd) og Claude Haiku (tips). Ny lokal lagring: `fransk-pronunciation-log`, `fransk-pronunciation-consent`. Vektet tyngst: lydopplasting, nøkkelhåndtering, kostnadsgrenser, asynk-flyt i opptak.

## Rettet

| # | Alvor | Funn | Fil | Løsning |
|---|---|---|---|---|
| 1 | Høy | Tidsavbrudd mot Worker ble tolket som «komponenten ble lukket» → skjermen sto fast på «Måler uttalen …» | `src/pronunciation/client.js` | Bare kallerens egen abort sendes videre; tidsavbrudd blir `network` → fallback. Azure-timeout 12 s × 2 < klientens 28 s |
| 2 | Høy | Klient deployet før Worker: gammel Worker svarer 400 uten `code` → evig «Noe gikk galt», ingen fallback | `src/pronunciation/client.js` | Svar uten `code` behandles som utilgjengelig → Web Speech-fallback med banner |
| 3 | Høy | Ny 256 KB body-grense for alle ruter ville gitt 413 på lange chat-historikker (ChatScreen sender hele historikken) | `cloudflare-worker.js` | Én felles grense på 1,1 MB; test med 300 meldinger |
| 4 | Middels | `/pronounce` delte 20/min-bøtta med Claude-rutene; rask ord-drilling (opptak + coach = 2 kall) traff 429 | `cloudflare-worker.js` | Egen bøtte `rlp:` 30/min for `/pronounce` |
| 5 | Middels | Chunked body uten `Content-Length` ble lest helt inn før størrelsessjekk | `cloudflare-worker.js` | `readBodyCapped` avbryter lesingen ved grensen |
| 6 | Middels | WAV-header kunne oppgi for liten `data`-størrelse → varighet (og daglig sekundgrense) underrapportert | `cloudflare-worker.js` `inspectWav` | Varighet regnes fra faktiske bytes |
| 7 | Middels | Sent coach-svar fra forrige forsøk kunne overskrive tipsene til nytt forsøk | `PronunciationCoach.jsx` | Forsøks-id + abort av forrige kall |
| 8 | Middels | Dobbelttrykk på «Si det» startet to opptak (mikrofon åpen til auto-stopp) | `PronunciationCoach.jsx` | `startingRef`-sperre |
| 9 | Middels | Ødelagt/håndredigert logg (f.eks. fra backup) kunne kaste i `logAttempt` → fast på «Måler uttalen …» | `src/pronunciation/log.js` | Strukturvalidering, `try/catch`, `Object.hasOwn` |
| 10 | Middels | iOS: nivåmåler-`AudioContext` opprettes etter `await` og kan stå `suspended` → ekte tale tolket som stillhet | `src/pronunciation/recorder.js` | `resume()`; uten nivådata: ingen stillhets-stopp, og opptaket sendes uansett |
| 11 | Lav | Forlot skjermen mens mikrofon-dialogen var åpen → mikrofon aktiv til auto-stopp | `PronunciationCoach.jsx` | Avbryter opptaket straks |
| 12 | Lav | Coach-svar uten garantert JSON; leste `content[0]` | `cloudflare-worker.js` `handleCoach` | Structured outputs (`output_config.format`) med retur uten ved 400; første `text`-blokk |
| 13 | Lav | Azure-svar videresendt uten størrelsestak | `cloudflare-worker.js` | Tak på ord, fonemer og strenglengder |
| 14 | Lav | «Svake lyder» viste gammel logg etter en drill | `WeakSoundsPanel.jsx` | Leser loggen på nytt når drill lukkes |
| 15 | Lav | Spike-doc viste nøkkel på kommandolinjen (shell-historikk) | `docs/pronunciation-spike.md` | `read -s` |

## Åpent (ikke rettet)

| Alvor | Funn | Vurdering |
|---|---|---|
| Middels | `VITE_APP_TOKEN` ligger i klientbygget (eksisterende mønster). Med token + forfalsket `Origin` kan andre bruke opp dagens Azure-kvote (400 kall / 1800 s) → brukeren faller til «ikke uttalescore» resten av dagen | Kostnaden er begrenset av dagsgrensen. Ekte løsning krever innlogging/enhetsbundet token — utenfor denne økten |
| Lav | KV-tellere er ikke atomiske; samtidige kall kan gå litt over dagsgrensen | Én bruker → ubetydelig |
| Lav | KV nede → grenser «fail open» (samme valg som resten av Workeren) | Bevisst, eksisterende design |
| Lav | TTS («Hør», auto-opplesing 400 ms etter nytt kort) kan gå inn i et opptak som startes samtidig | Ekkokansellering demper; coachen stopper TTS ved start |
| Lav | Lyd-kategorier fra stavemåte er grove (f.eks. `-ent` i verb telles som nasal) | Jevnes ut over mange forsøk; bedre hvis Azure gir fonemer |
| Lav | Coach-ruten teller mot 200 Claude-kall/dag per IP; ved grense vises innebygde tips | Akseptabelt |
| Info | Referansetekst + ordscore sendes til Anthropic for tips (lyden gjør ikke det). UI-varselet nevner bare Azure | Appen sender allerede tekst til Claude overalt |
| Info | Coach bruker `claude-haiku-4-5-20251001` (som resten av appen). Haiku 5.5 er vesentlig billigere, men er en modellmigrering (tenking på som standard, andre token-behov) | Egen oppgave for hele appen |

## Ikke verifisert

Ekte Azure (feltnavn, `EnableMiscue`, fonemer for fr-FR, latency), structured outputs mot ekte Anthropic-API (har retur-uten ved 400), iOS Safari-opptak på enhet.

Antall: 3 høy, 7 middels, 5 lav rettet; 1 middels, 5 lav, 2 info åpne.
