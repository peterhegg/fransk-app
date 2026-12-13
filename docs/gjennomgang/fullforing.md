# Fullføring av åpne feil (2026-12-13)

Gren `claude/gj-fullforing-a6bb72`, fra `main` 95370a6, med `main` 420182d flettet inn. Ikke pushet, ikke merget til `main`, ikke deployet.
`npm test` 2197 grønne (126 filer), lint 0 feil og 0 advarsler, build OK.
Hver feil har test som feilet før og går nå.

## Rettet

| Punkt | Hva | Filer | Test |
|---|---|---|---|
| A4 Gammel sikkerhetskopi | Gjenoppretting fjerner migreringsflagg som kopien ikke har, så ordene migreres ved neste lasting. Har kopien flaggene, brukes de. Kopiformatet og sikkerhetskopi-nøklene er uendret. | `src/backup.js` | `src/backup.test.js` |
| A6 Android-tilbake | Går ett steg opp: spørsmål → liste → Intervju → Snakk; leksjon → temaliste → der du kom fra. | `InterviewScreen.jsx`, `QuestionPractice.jsx`, `GrammatikkTeoriScreen.jsx` | `src/screens/back-button.test.jsx` |
| A8 Kategorisortering | Auto-neste bruker `useGameTimeout`: forsvinner med skjermen, og venter mens «Vil du avslutte?» er åpen. | `KategorisorteringScreen.jsx` | `kategorisortering.test.jsx` |
| E19 Fortsett der du slapp | Skjerm og Hjem-rulling lagres med språk og ignoreres i det andre språket. «Mål nådd» huskes per språk. Verdier uten språk regnes som franske. | `src/session-resume.js` (ny), `App.jsx`, `HomeScreen.jsx`, `storage-namespace.js` | `src/session-resume.test.jsx` |
| Rollespill-henging | **Bekreftet** med falske klokker: etter 45 s sto «forbereder seg…» (og skrive-prikkene) for alltid. Nå vises feilmeldingen med «Prøv igjen» og vei ut. | `RollespillScreen.jsx` | `RollespillScreen.timeout.test.jsx` |
| Lyttedetektiv-henging | Bekreftet: «Lager setninger…» for alltid. Nå feilmelding over modusvalget (velg «Setning» på nytt, eller «Ord»). | `LyttedetektivScreen.jsx` | `ai-timeout.test.jsx` |
| Historiediktat-henging | Bekreftet: «Lager historien…». Nå «Kunne ikke laste historien» med «Prøv igjen». | `HistoriediktatScreen.jsx` | `ai-timeout.test.jsx` |
| Generert flervalg-henging | Bekreftet. Nå «Nettverksfeil …» med «Prøv igjen». | `GenerertFlervalgScreen.jsx` | `ai-timeout.test.jsx` |
| Oversett setningen-henging | Bekreftet. Nå «Kunne ikke hente setninger …» med «Prøv igjen». | `SentenceTranslationScreen.jsx` | `ai-timeout.test.jsx` |
| Bygg setningen-henging | Bekreftet: «Lager setninger…». Nå «Fikk ikke laget setninger …» med «Prøv igjen», etter ett forsøk på 45 s. | `ByggSetningenScreen.jsx` | `ai-timeout.test.jsx` |

Android-tilbake er også prøvd i nettleseren (`history.back()`), Grammatikkteori og Intervju. Resten er testet kun i enhetstester.

## Til hovedøkten: les før merge

- **A4 og lydskrift:** migrering versjon 2 bytter ikke bare kjente feil. Den setter lydskriften på alle innebygde ord til dagens. En kopi fra før 9. desember får derfor overskrevet egne endringer i lydskriften på slike ord (samme som ved vanlig oppgradering). Poeng, mål og id røres ikke.
- **A4 og versjon 4** (kategorirettingen fra `main`): kjører også på gjenopprettede ord, både fra kopier uten flagg og fra kopier på versjon 3. Testet. Den bytter kategori bare på de ni ordene med kjent feil kategori.
- **A4 og `fransk-wb-migration`:** nullstilles bevisst ikke. Den sletter og omkategoriserer ord.

## Ikke rettet

- Lyttedetektiv, Historiediktat og Bygg setningen sender ikke avbruddssignalet til `proxyFetch`, så forespørselen går videre i bakgrunnen når du går ut. Gir ingen synlig feil.
- «Streak tapt»-merket i sessionStorage er heller ikke språkmerket. Kan ikke gi tom øvelse.
- Alt som venter på Peter (utseende, bilder, ordlyd, knappeplassering, øvelser, tysk innhold, læringsmåte) er ikke rørt.
