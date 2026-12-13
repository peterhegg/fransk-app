# Sikkerhet og feil, runde 1

Gjennomgått: `git diff origin/main...gjennomgang -- src` på `gjennomgang` 9dc22df (ordbank, lagring, Skrive, Grammatikk, Spill, og grunnmurens ramme som kom inn underveis).
Gren: `claude/gj-sikkerhet-1-b700d4`.

## Funn

| # | Alvor | Hvor | Hva | Status | Bevis |
|---|---|---|---|---|---|
| 1 | Høy (datatap) | `src/utils.jsx` `loadWords` | På ny enhet eller tom fransk bank settes aldri `fransk-wb-migration` / `fransk-phonetic-migration`. Første ord som lagres (tekstimport av sikkerhetskopi, Dagens gloser) kjøres gjennom alle gamle migreringer ved neste innlasting: setningsord slettes, egne kategorier overskrives, «à» legges til. Gammel feil, men treffer import-rundturen. | **Fikset av hovedøkt** (2284399-grunnlag): bare `fransk-wb-migration` markeres ferdig på tom bank. Fonetikk-migreringen kjører fortsatt, så gamle importerte ord får riktig lydskrift. | Test: før fiks blir `["Je suis fatigué ce soir", "vélo" (Mine ord)]` til `["vélo" (Transport og reiser), "à"]`. Med fiks beholdes begge. |
| 2 | Høy (test rød) | `src/languages/parity.test.js` mot `ByggSetningenScreen.jsx`, `OrdstokkenScreen.jsx` | `npm test` er rød på `gjennomgang`: paritetstesten (grunnmur) forbyr `lang.id === "de-CH"`, som skrive la inn for tyske substantiv med stor bokstav (09ae67d). | **Løst av hovedøkt**: filene står i `KNOWN_LANGUAGE_BRANCHES`. Skrive flytter greinen til språkfilen. | `npx vitest run src/languages/parity.test.js` feiler. |
| 3 | Middels (kategori tapes) | `src/screens/WordsScreen.jsx` import, `src/wordbank/categories.js` | Kategori fra import ble lagret uten `catLocked`. Ord i «Andre ord» (også etter sletting av kategori) eller i egen kategori som avviker fra innebygd, fikk annen kategori etter eksport → import, og gamle migreringer kunne overskrive dem. | **Fikset**: `withImportedCategory` låser importert kategori når den avviker fra ordets innebygde. Gjelder tekst- og JSON-import, nye og eksisterende ord. | `categories.test.js` «keeps an exported category through export and import» feiler uten fiks, grønn med. |
| 4 | Lav | `WordsScreen.jsx` kategorinavn | Navn med `[` eller `]` ødelegger `[cat:…]` i tekst-eksporten (taggen leses ikke ved import, havner i den norske teksten). | **Fikset**: nytt/omdøpt navn med klammer avvises med melding. | Test «rejects brackets in category names». |
| 5 | Lav | `WordsScreen.jsx` tekstimport | `[pts:.]` ga `NaN` poeng (lagres som `null`). | **Fikset**: bare endelige tall brukes. | Kodegjennomgang. |
| 6 | Lav | `WordDetailModal` + `WordsScreen` | Rediger kan gi samme ord to ganger (Legg til sjekker dette, Rediger gjør ikke). Mange steder finner ord på `fr`. | **Fikset** (ordforrad sin `isDuplicateEdit` beholdt ved fletting): Rediger avviser en stavemåte som et annet ord har. | `duplicates.test.js`. |
| 7 | Lav | `utils.jsx` | Kommentaren «Keep an unparseable value…» står nå over `stashIdRepairBackup`, ikke over `stashCorrupt`. | **Fikset av hovedøkt** på `gjennomgang`. | Kodegjennomgang. |
| 8 | Info | `backup.js` | `…-id-repair-backup` tas med i sikkerhetskopien (større fil). Ikke skadelig. | Åpen, info. | Kodegjennomgang. |
| 9 | Lav | `SudokuScreen.jsx` `resumeGame` | `repairSave` krasjer hvis lagret spill mangler `clues`/`board`. Lagres bare av appen selv, så lite sannsynlig. | **Fikset**: `isValidSave` – ødelagt lagring vises ikke som «Fortsett». | `sudokuLogic.test.js` «isValidSave». |
| 10 | Lav (svak test) | `writing-language-parity.test.js` | Sjekker bare at fransk tekst ikke står i kildekoden, ikke at tysk prompt faktisk bygges riktig. Dekkes delvis av grunnmurens `parity.test.js`. | **Fikset** av skrive: `writing-language-parity.test.jsx` gjengir alle tre skjermene på sveitsertysk og sjekker skjerm og AI-prompter for fransk. Min enklere test er fjernet. | `writing-language-parity.test.jsx`. |

## Sjekket uten funn
- `repairDuplicateIds` / `nextWordId`: ingen ord tapes eller byttes om, kopi lagres før endring, nøkler navnerommes per språk av `storage-namespace.js` (også backup-nøkkelen). Nye heltalls-id kolliderer ikke med gamle desimal-id.
- Migrering 3 og 4 hopper over `catLocked`. Gi nytt navn / slett kategori flytter og låser ordene, ingen ord forsvinner fra listen.
- Ingen `dangerouslySetInnerHTML`/`innerHTML`. Bruker- og AI-tekst vises som React-tekst. Alle AI-kall via proxy. Ingen hemmeligheter i diff.
- Ingen fransk tekst eller prompt i tysk i de endrede skrive- og ordbankskjermene (`LANG_NAME`, `lang.promptName`, eksempel fra språkets egen ordliste).
- Ordstokken: stor forbokstav kun i visning, påvirker ikke lagrede ord. Bygg setningen: sjekken gjør om til små bokstaver, så tyske substantiv godtas.
- Sudoku: `isSolved` sjekker reglene, `repairSave` retter bare givne tall.

## Resultat på grenen
- `npm test`: 577 av 577 grønne.
- `npm run lint`: 0 feil, 9 advarsler (fantes fra før).
- `npm run build`: grønn.
