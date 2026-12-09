# Plan — Houellebecq-intervju (slutten av mai 2027)

> Trolig dato: **2027-05-30** (ikke bekreftet). Nedtellingen i appen bruker dette som justerbar standard.

Skrevet 2026-12-09. Mål: brukeren (A1/A2, dysleksi) skal kunne gjennomføre et intervju **helt på fransk** i slutten av mai 2027. Tid: **10–15 min/dag**. Uttale er høyeste prioritet.

## Beslutninger
- Uttalescoring via **Azure Speech Pronunciation Assessment** (fr-FR) + **Claude** som norsk coach. Azure-nøkkel kun som Worker-secret, aldri i klienten.
- Intervjuet er helt på fransk → trening i lytting (naturlig tempo), tale, spørsmål og reparasjonsfraser («Pourriez-vous répéter ?»).
- 10–15 min/dag → streak-kravet (nå 150 svar + 5 setninger) må senkes kraftig; «lett dag» og streak-frys.

## Funn som begrunner planen
- `SayWordScreen`/`SaySentenceScreen` måler ikke uttale: nettleserens talegjenkjenning + Levenshtein ≤ 3, delstrengtreff, og treff mot fonetikk-strengen. Dårlig uttale kan gi «riktig».
- Rollespill har kun 6 turistscenarier; ingen intervju, oppfølging eller «kan du gjenta?».
- Lytting = nettleser-TTS (ikke naturlig tempo/mumling).
- Dagens gloser fase 0: fasit vises og to felt (norsk + fransk) → kopiering, dobbel last (dysleksi).
- Vokabular-bolker (40) er ikke rangert mot intervjutemaer.
- `.claude/launch.json` har feil port (5174) og mangler base-path (`/fransk-app/`; dev kjører på 5173).
- 41 Unsplash-bilder hotlinkes fra `HomeScreen.jsx` (+ `languages/fr.js`, `de-ch.js`).
- Worker tillater ikke `localhost` som origin → AI kan ikke testes lokalt.
- Bundle 1,08 MB; 82 lint-advarsler; kun 25 tester (ingen for læringsmotor/øvelser).
- Streak 150 svar + 5 setninger/dag er for høyt.

## Økter
| # | Økt | Innhold | Avhenger av |
|---|---|---|---|
| A | Hygiene | launch.json, dev-origin, selvhost bilder, tester for læringsmotor | – |
| B | Uttalecoach | Spike → Worker `/pronounce` → opptak + score + norsk coaching → svake-lyder-logg + drill | Azure-secret |
| C | Intervjumodus | Spørsmålsbank (30–40), intervjusimulator m/ oppfølging, overlevelsesfraser, svar-opptak med uttalescore, Houellebecq-tema-ordforråd | B |
| D | Vaneløkke | «Dagens økt» (10–15 min, fast rekkefølge, 2 min tale), nedtelling til intervjudato, intervju-beredskap %, lett dag + frys, push med innhold | C |
| E | Design | Tokens/radius, tom-Hjem, Øv-hub gruppert etter ferdighet, lys modus + dysleksi-gjennomgang | D (begge rører Hjem) |
| F | Læringskvalitet | Dagens gloser uten kopiering, lytting i naturlig tempo, omrangering av bolker mot intervjutemaer, lint-opprydding | – |

Rekkefølge: A + B først. C etter B. D → E sekvensielt. F når A er ferdig (unngå overlappende filer).

## Krav lagt til underveis
- **Systemlinjer (statuslinje øverst, navigasjonslinje nederst) skal passe med appen** (Galaxy S26, installert PWA). Før var de knallblå (#2e6be6 fra manifest + `<meta theme-color>`). Fikset 2026-12-09: `theme_color` er #091526, og `src/system-bars.js` setter `theme-color` fra `--bg` ved tema- og språkbytte. Gjenstår i økt E: sjekk på ekte enhet (lys modus, tysk tema), `viewport-fit=cover` og trygge soner (`env(safe-area-inset-*)`) for BottomNav, og at Android-nav-linjen følger fargen. WebAPK kan trenge opptil et døgn eller ominstallering før ny manifestfarge slår inn; `<meta>`-fargen virker ved neste last.
- Ordbank-fonetikk: lagrede ord beholder gammel fonetikk etter G-opprydding → migrering som bare oppdaterer `phonetic` (aldri poeng).
- Ekte Azure-data: debug-visning i uttalecoachen (økt B, pågår).

## Modell, effort og skills per økt
Bruker har Max-abonnement: Opus 5.5 og Fable 5.2 er tillatt. Sonnet 5.5 kun for mekanisk arbeid. Alle økter kjører i egen worktree; ingen push.

| Økt | Modell | Effort | Skills |
|---|---|---|---|
| A Hygiene | Sonnet 5.5 | medium | `run`, `engineering:testing-strategy` |
| B Uttalecoach | Fable 5.2 | high | `claude-api`, `security-review`/`sikkerhetsanalyse`, `bugreview`, `run` |
| C Intervjumodus | Fable 5.2 | high | `claude-api`, `design:ux-copy`; fransk innhold kvalitetssjekkes separat før det blir pensum |
| D Vaneløkke | Opus 5.5 | medium | `design:ux-copy`, `run`, `engineering:testing-strategy` |
| E Design | Opus 5.5 | high | `design:design-critique`, `design:design-system`, `design:accessibility-review`, `run` |
| F Læringskvalitet | Opus 5.5 | medium | `simplify`, `bugreview`, `code-review` |

Plugins er ikke valgt; katalogen er ikke søkt. Skills brukes bare hvis økten får beskjed i briefen.

## Uttalecoach — design (økt B)
1. Opptak i klient (MediaRecorder → 16 kHz mono WAV, lazy-lastet).
2. Worker `/pronounce` videresender til Azure REST med `Pronunciation-Assessment`-header (referansetekst, `fr-FR`, ord-nivå; fonem-nivå hvis eksponert for fr-FR — **verifiser i spike**, eldre kilder sier fr-FR ikke gir fonemnavn).
3. Claude (Haiku) gjør scorer + avvik om til kort norsk coaching (leppeform, nasalvokal, fransk r, u/ou, eu, stumme endelser, liaison).
4. UI: setning med ord fargekodet; trykk ord → fasit (TTS) mot eget opptak → prøv igjen.
5. Logg per ord/lyd → «svake lyder» topp 5 → målrettet drill.
6. Fallback hvis Azure feiler/budsjett: dagens Web Speech-løype, tydelig merket som «ikke uttalescore».
7. Gjenbruk Workerens rate-limit/budsjett; legg Azure-kall under egen daglig grense.
