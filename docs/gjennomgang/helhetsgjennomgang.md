# Helhetsgjennomgang (2026-12-13)

Gren `claude/gj-helhet` fra `gjennomgang` 663027d. Fire lesere (ramme, språk/Øv, lagring/kontrast, død kode). Funnene bygger på kodelesing; bare punktene under «Rettet» er testet. Test 2019 grønne, lint 0 feil og 0 advarsler, build OK. Ikke pushet.

## Rettet (egne commits)

| Commit | Hva |
|---|---|
| 3df7e8d | De 9 gamle lint-advarslene. `renderMessage` (14 px) var alt rettet før. |
| f00d947 | Ubrukte funksjoner, konstanter, ikoner og importer. |
| a17888b | 25 ubrukte CSS-regler. Huskehjelpens tekst minst 15 px. |
| d0a16ee | Lesbare farger (Tidspress-rekke, offline-varsel, bokvalg, kantlinje i Lyttedetektiv), flere par i kontrasttesten, 15 px/44 px i «alle temaer fullført», Kommentator og Lydbiter skjules etter språkfilene, skrivefeil «AI-lager». |

Delte filer rørt: `App.jsx`, `exercises.jsx`, `utils.jsx`, `constants.js`, `design-system.css`, `frame/contrast.js`.

## Helhet: det som henger sammen

- Alle øvelser og spill bruker `ExerciseFrame`/`GameShell`, unntatt: Rollespill, Grammatikkteori, Chat, Voice, Intervju (fire skjermer) og «alle temaer fullført».
- Alle spillklokker bruker `useGameClock`. «Sjekk svar» og «Rekord» har ingen varianter.
- Paritet fr/de er grønn. Skjulte øvelser nås ikke på tysk via Hjem, Øv, anbefalinger eller Dagens økt.
- Øv-fanen: ingen øvelse mangler; ingen står dobbelt utenom «Anbefalt» (med vilje).
- Rekorder: ingen nøkkelkollisjoner. `tour-spurt` skriver selv for å få med mellomtider (test dekker det).

Rekordnøkler (`fransk-game-record-<id>`, tysk med `de-CH:` foran): `tidspress` (+ gammel `fransk-tidspress-highscore`), `kategorisortering`, `memory`, `kryssord`, `sudoku-<nivå>`, `lyttejakt-<modus>`, `galgespill`, `hortallet-<område>-<modus>`, `tourspurt-stage`.

## Rettet etter GO fra hovedøkten

Punkt 1, 2, 3, 6, 7, 10 og 11 under er rettet: franske huskeregler og le/la bare på fransk, sikkerhetskopien tar kun appens nøkler (`storage-keys.js`), Android-tilbake spør i Rollespill, Intervju og Reparasjonsfraser, auto-neste venter bak dialogen, og ordene følger `ordliste-grensesnitt.md`. Punkt 4 (flette ved gjenoppretting) og 5 (rekord per brettstørrelse) står åpne.

## Til hovedøkten: endrer oppførsel

Prioritert.

### A. Feil og datarisiko
1. **Fransk lekker inn i tysk huskehjelp** (`memory-aid/index.js:16-18,66`): ferdige franske huskeregler slås opp på stavemåte uten språksjekk. 16 tyske ord treffer (Merci, Café, Taxi, Sprint …). Bruk dem bare på fransk.
2. **`le/la` foran tyske substantiv** (`memory-aid/index.js:56`), når Huskehjelp er på og KI svarer med kjønn.
3. **Sikkerhetskopi** (`backup.js:28-61`): eksporterer og gjenoppretter alle nøkler på `github.io`-domenet, også andre apper. Trenger tillatt-liste.
4. **Gjenoppretting** fletter: en eldre kopi beholder migreringsflaggene, så gamle ord migreres aldri.
5. **Memory og Kryssord**: én tidsrekord for brett med ulikt antall par/ord; et lite brett gir uslåelig rekord. Sudoku: tallområder deler rekord.
6. **Android tilbake** går rett til Hjem uten spørsmål i Rollespill, Intervju-simulator og Reparasjonsfraser; i Grammatikkteori og Spørsmålstrening hopper den forbi lista.
7. **Auto-neste går bak avbryt-dialogen** i Hør tallet, Lyttejakt og Tour-spurt (neste spørsmål kan bli lest opp, runden kan bli ferdig).
8. Kategorisortering: forlater du innen 0,9 s etter siste kort, lagres økta likevel (timeren ryddes ikke).

### B. Rammen
9. Si ordet og Si setningen: med uttaletreneren ligger knappene i innholdet, ikke i fast rad. Bøyningstabellen: «Neste ord» likedan.

### C. Ord og navn (Peter merker slikt, derfor ikke endret)
10. Hør igjen: også «Les opp», «Hør», «Lytt», «Lytt igjen», «Spill av».
11. «Neste →», «Neste ord →», «Neste setning →», «Neste spørsmål»; «Ferdig 🎯», «Fullfør!».
12. «Hjem»-knappen i Ordstokken og Bygg setningen går til Øv. «Tilbake til Hjem» i Tour-kommentar likedan.
13. «Bøyingstest» mot «Bøyningstabellen»; undertitler som gjentar tittelen (Én eller flere, Oversett grammatikken, Grammatikkflervalg, Tallsudoku).

### D. Utseende
14. Skrivefelt og svarknapper (`.ex-input`, `.ex-option`) har kant med kontrast ca. 1,2 (krav 3). Synlig endring overalt.
15. Mestringsprikkene (`MASTERY_COLORS`) 2,3–2,6 mot kort i lys modus.
16. Harde fargekoder i Bøyningstabellen, Grammatikkteori, Voice/VoiceOrb, PronunciationFallback.
17. Lånte bilder i Øv: 7 bilder deles av 17 kort. 6 ledige lokale bilder; ca. 3 nye trengs for unike kort.

### E. Små ting som kan tas senere
18. Skjulemekanismen har to reservebrytere (`negationCards.js` `LANGS`, `TENSE_DATA`) ved siden av språkfilene. Intervju er hardkodet til fransk. Dagens økt og Tour-nedtelling er `langId === "fr"` i `App.jsx`.
19. Fortsett-der-du-slapp (`App.jsx:342`) er ikke språkmerket: bytte språk i annen fane kan gi tom øvelse. `home-scroll` og «mål nådd» i sessionStorage likedan.
20. Tour-datoen og mikrofonsamtykket lagres per språk. Avklar om de gjelder personen.
21. Ubrukt, beholdt: `modeImages` glose/grammatikk-ovelse/teksthjelp/fri (paritetstesten krever dem), franske `EXIT_PHRASES` (bare lengden brukes), `frame/index.js`-reeksporter, `scripts/pronunciation-spike/`.
