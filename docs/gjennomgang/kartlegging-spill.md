# Kartlegging: Spill (fase 0)

Økt: `spill` (nivå 2). Dato: 2026-12-13. Kun lesing, ingen kodeendring.
Metode: lest alle fem skjermer, `GameUI.jsx`, ruter i `App.jsx`, rad `games` i `exercises.jsx`, `DESIGN_BRIEF.md`, `storage-namespace.js`. Kjørt skript mot språkdata og Sudoku-data (vite-node). Kontrast målt for hardkodede farger mot lys/mørk `--bg`.
Ikke gjort: skjermbilder i nettleser (tas i fase 1, når spillene flyttes til spillskallet).

## Sammendrag (viktigste funn)

1. **Sudoku-brett 3 kan ikke løses.** Fasiten i `PUZZLES[2]` er ugyldig (kolonne 5 og 6, rad 8 og boks 8 har dobbelt tall; rad 8 er `5,6,8, 7,2,9, 2,3,1`). Brettet trekkes tilfeldig i 1 av 3 runder. Peter kan fylle inn alt riktig og aldri få «Fullført». Gjelder alle tallrekker, begge språk.
2. **Sudoku sjekker mot én fast fasit, ikke mot reglene.** «Vanskelig» fjerner 9 hint (ned til ca. 21–23); brett 3 har bare 19 hint. Slike brett har ofte flere gyldige løsninger. En gyldig løsning som avviker fra fasiten gir ingen «Fullført». Bare 3 brett finnes, så de gjentas fort.
3. **Kategorisortering er uleselig i lys modus.** Hardkodede farger: grønn `#34d399` (kontrast 1,6:1 mot lys bakgrunn), rød `#f87171` (2,4:1), kategorifarger `#fbbf24` (1,4:1) og `#818cf8` (2,5:1). Krav er 4,5:1. I mørk modus er alle OK (6–11:1).
4. **Hardkodet «fransk» i tysk modus**: Memory («Match norsk og fransk»), Tidspress («Hva er fransk for…», introtekst), Kryssord (AI-prompt sier «fransk kryssord»), `exercises.jsx` (undertekst Memory og Tallsudoku). Sudoku-tallordene ligger i skjermen, ikke i språkfilen.
5. **Highscore finnes bare i Tidspress.** Memory, Kategorisortering, Kryssord og Sudoku har ingen rekord. Ingen felles highscore-mekanisme.
6. **Ingen spill har lyd eller vibrasjon** ved rett/feil. Bare Memory/Tidspress bruker felles `OptionButton`-animasjon. Ingen ikon (hake/kryss) på knapper, bare farge.
7. **Tre ulike rammer.** Memory og Kryssord bruker `GameHeader`; Tidspress, Kategorisortering og Sudoku har egne hoder med hardkodet `padding` (48/52/56 px) i stedet for safe-area. Resultatskjerm: Memory/Tidspress bruker `GameResult`, Kategorisortering egen kopi, Kryssord ingen, Sudoku egen.
8. **Trykk-for-lyd mangler** i Memory, Tidspress, Kryssord og Sudoku. Bare Kategorisortering leser ordet høyt. `speak` sendes inn til Memory og Tidspress, men brukes ikke.
9. **Små skrifter** (dysleksi): Kryssord-tall 7 px, Sudoku-oppslagskort 9 px, Memory-kort ned til 11 px.

## Per spill

Sjekkliste = `REGLER.md` §7. ✅ = OK, ⚠️ = delvis, ❌ = mangler.

### Memory (`memory-match`, `MemoryMatchScreen.jsx`, 209 linjer)
| # | Punkt | Status | Merknad |
|---|---|---|---|
| 1 | Lett å bruke | ⚠️ | 4×4-rutenett, ca. 80 px kort på 375 px skjerm: ok trykkflate. Klokka starter før første trykk. Ingen forklaring utover én linje. |
| 2 | Læringsbytte | ⚠️ | Gjenkjenning fremmedord ↔ norsk. Ingen lyd, så uttale trenes ikke. Bruker `selectExerciseWords` (svake/forfalne ord først): bra. |
| 3 | Rett/feil | ⚠️ | Par blir grønne. Feil par snus tilbake etter 0,9 s uten rød markering, ikon, lyd eller vibrasjon. |
| 4 | Fremdrift/resultat | ⚠️ | «3/8» tekst, ingen linje. `GameResult` med poeng, tid, feil. Poeng = 800 − 10×feil (tid teller ikke). |
| 5 | Tekst | ❌ | «Match norsk og fransk» hardkodet. Engelsk «Match». |
| 6 | Lys/mørk | ⚠️ | Snudd norsk kort: `rgba(251,191,36,0.13)` + `--color-streak`-tekst; streak-gul på lys bakgrunn har trolig lav kontrast (må måles). Valgt kort-kant hardkodet `rgba(230,211,168,0.4)` (krem fra mørk modus). |
| 7 | fr/de-CH likt | ⚠️ | Logikk lik; tekst sier «fransk». Feltet heter `w.fr` for alle språk (felles datamodell, ok). |
| 8 | Lyd/dysleksi | ❌ | Ingen trykk-for-lyd. Skrift ned til 11 px ved lange ord. |
| 9 | Data | ✅ | Lagrer ingenting utenom `logGameSession`. |
| – | Highscore | ❌ | Ingen. |
| – | Kanttilfelle | ❌ | Tom ordbank: 0 kort, spillet blir hengende uten melding. Under 8 ord: færre par, uten melding. |

### Tidspress (`tidspress`, `TidspressScreen.jsx`, 235 linjer)
| # | Punkt | Status | Merknad |
|---|---|---|---|
| 1 | Lett å bruke | ✅ | Startskjerm med rekord, store 2×2-knapper. |
| 2 | Læringsbytte | ⚠️ | Norsk → fremmedord, flervalg på tid. Rask gjenkalling. Feil svar viser **ikke** riktig svar (400 ms, bare rød), så feil læres ikke. Ordene er helt tilfeldige (ikke svake først). |
| 3 | Rett/feil | ⚠️ | `OptionButton` grønn/rød + animasjon. Ingen ikon, lyd, vibrasjon. Ingen prøv-igjen (riktig etter regel: tidsspill). |
| 4 | Fremdrift/resultat | ✅ | Tidslinje øverst (farge skifter), poeng, streak 🔥, `GameResult`. |
| 5 | Tekst | ❌ | «Hva er fransk for…», «velg riktig fransk», «Start!». «← Avslutt» vs «Tilbake» andre steder. |
| 6 | Lys/mørk | ✅ | Tokens. |
| 7 | fr/de-CH | ⚠️ | Tekst hardkodet. Highscore-nøkkel `fransk-tidspress-highscore` blir automatisk `de-CH:fransk-…` i tysk (egen rekord per språk, virker). |
| 8 | Lyd/dysleksi | ❌ | Ingen lyd på ord. |
| 9 | Data | ✅ | Rekord i localStorage. |
| – | Highscore | ✅ | Eneste spill med rekord, vises på start og resultat. |
| – | Kanttilfelle | ⚠️ | Under 4 ord: færre alternativer. 0 ord: tomt spørsmål. |

### Kategorisortering (`kategorisortering`, `KategorisorteringScreen.jsx`, 219 linjer)
| # | Punkt | Status | Merknad |
|---|---|---|---|
| 1 | Lett å bruke | ✅ | Ett ord, 2–4 store kategoriknapper. |
| 2 | Læringsbytte | ⚠️ | Tematisk gruppering (semantisk minne). Norsk oversettelse vises under ordet, så oppgaven kan løses uten å kunne fremmedordet. |
| 3 | Rett/feil | ❌ | Hardkodet grønn/rød tekst «✓ Riktig!» / «✗ Det var …» (har ikon). Feil knapp blir grå, ikke rød. Ingen lyd/vibrasjon. Går videre automatisk etter 0,9 s: kort tid til å lese riktig svar. |
| 4 | Fremdrift/resultat | ⚠️ | Tynn linje (riktig mønster!). Egen resultatskjerm (kopi av `GameResult`, hardkodede farger). |
| 5 | Tekst | ⚠️ | «Trenger flere gloser» / «Øv mer på kategorier!» ok. «← Avslutt». |
| 6 | Lys/mørk | ❌ | Se sammendrag punkt 3. Knappetekst `#1a1209` hardkodet. |
| 7 | fr/de-CH | ⚠️ | Kategorier fra språkfilen (`vocabCatMap`): bra. Artikkelfjerning bare fransk (`le/la/les/l'`), men tysk kart er uten artikler, så treffet blir likt (371 av 802 statiske tyske ord, 687 av 1883 franske). Tysk har kategorien «Steder – Paris» (til `ordforrad`). |
| 8 | Lyd/dysleksi | ✅ | Trykk på ordet gir lyd. Viser uttale `/p/`. |
| 9 | Data | ✅ | Lagrer ingenting. |
| – | Highscore | ❌ | Ingen. |

### Kryssord (`kryssord`, `KryssordScreen.jsx`, 440 linjer)
| # | Punkt | Status | Merknad |
|---|---|---|---|
| 1 | Lett å bruke | ⚠️ | Trykk rute → skrivefelt → Enter/→ til neste. Celler maks 36 px, ofte mindre. Nummer i rute 7 px. Mye å forstå første gang. |
| 2 | Læringsbytte | ✅ | Staving fra norsk hint: sterk aktiv gjenkalling. Bra for staving. |
| 3 | Rett/feil | ⚠️ | Sjekk alt på én gang; ord grønt/rødt, riktig ord vises. Ingen prøv-igjen. Ingen ikon i rutene, ingen lyd/vibrasjon. AI-forklaring av stavefeil (via proxy). |
| 4 | Fremdrift/resultat | ❌ | Ingen telling under spill. Ingen resultatskjerm, bare tittel «🎉 Perfekt!». |
| 5 | Tekst | ⚠️ | «→ Bortover / ↓ Nedover», «Sjekk svar», «Nytt ↺». OK, men forkortelsen «bokst.». |
| 6 | Lys/mørk | ⚠️ | Valgt rute `rgba(230,211,168,0.22)` hardkodet krem (svak i lys modus). Ellers tokens. |
| 7 | fr/de-CH | ⚠️ | Artikkel- og tegnregler per språk (bra). Tysk (de-CH) bruker alltid «ss», aldri «ß»: `ß` skal **ikke** legges til i skrivefeltet; fjern heller `ß` fra tysk tegnregel i ordutvalget. AI-prompt sier «fransk kryssord». Fransk `œ` filtreres bort (ord som `sœur` utelates). |
| 8 | Lyd/dysleksi | ❌ | Ingen lyd. Små tall. |
| 9 | Data | ✅ | `logDailyAnswer("vocab")` per riktig ord (teller i dagsmål). |
| – | Highscore | ❌ | Ingen. |
| – | Annet | ⚠️ | `cellSize` regnes fra `window.innerWidth` ved render, ikke ved rotasjon. Bruker bare `gloseWords` (ikke grammatikkord): greit. |

### Tallsudoku (`sudoku`, `SudokuScreen.jsx`, 509 linjer) — vernet, kun forslag
| # | Punkt | Status | Merknad |
|---|---|---|---|
| 1 | Lett å bruke | ⚠️ | Velg vanskelighet + tallrekke (12 rekker), «Fortsett der du slapp». 9×9 med ca. 36 px celler. Cellene viser tall, svaret skrives som ord: god idé. |
| 2 | Læringsbytte | ✅ | Peter skriver tallord. Høy verdi. 12 rekker 1–900. |
| 3 | Rett/feil | ⚠️ | Ukjent ord → risting av felt, men ingen tekst om hvorfor. Konflikt (samme tall i rad/kolonne/boks) → rød. Ingen lyd/vibrasjon. |
| 4 | Fremdrift/resultat | ❌ | Ingen telling av fylte ruter. Enkel «Sudoku fullført!» uten tid/statistikk. |
| 5 | Tekst | ⚠️ | «Skjul fasit / Vis fasit» (er et oppslagskort, «fasit» misvisende), «← Bytt». Plassholder velger tilfeldig eksempel ved hver render (blafrer mens man skriver). |
| 6 | Lys/mørk | ⚠️ | Markering `rgba(230,211,168,…)` hardkodet krem; svak i lys modus. |
| 7 | fr/de-CH | ⚠️ | Begge språk har 12 rekker, men tallordene ligger i skjermen (`RANGES_BY_LANG`), ikke i språkfilen. Nytt språk krever endring i skjermen. |
| 8 | Lyd/dysleksi | ❌ | Ingen lyd for tallordet. Oppslagskort 9 px. Aksenter godtas uten (bra for dysleksi). |
| 9 | Data | ✅ | Lagrer brett i `sudoku-save` (per språk via navnerom). |
| – | Highscore | ❌ | Ingen. |
| – | **Feil** | ❌ | Brett 3 har ugyldig fasit (se sammendrag). Fullført krever lik fast fasit. |

## Hva er felles (til `grunnmur`, spillskallet)

Bør løses én gang i spillskallet, ikke per spill:

1. **Spillhode**: tilbake (samme ord: «Tilbake»), tittel, høyre felt (tid/telling), safe-area-padding. Erstatter 3 egne hoder.
2. **Fremdrift**: én tynn linje. Merk: dagens `GameProgress` tegner **segmenter** (strider mot «linje, ikke prikker»). Tidspress trenger en nedtellingsvariant av samme linje.
3. **Rett/feil-tilstand** med farge + ikon + animasjon + lyd + vibrasjon (feature-detect, bryter). `OptionButton` og `Chip` mangler ikon. Brukes av Memory (par), Tidspress, Kategorisortering (knapper), Kryssord (ord), Sudoku (celle).
4. **Highscore-hook**, f.eks. `useGameRecord(gameId)` → `{ best, submit(score) }`, én nøkkel per spill. Navnerommet gir automatisk egen rekord per språk. Må lese gammel `fransk-tidspress-highscore` (migrering, ikke tap). Rekord vises på start og resultat. **Ingen ordpoeng.**
5. **Startskjerm** (valgfri): tittel, én setning regel, rekord, Start. Tidspress har det, Sudoku har valgskjerm. Memory og Kategorisortering mangler.
6. **Resultatskjerm**: `GameResult` finnes; Kategorisortering og Sudoku må bruke den, Kryssord mangler den. Legg til «Ny rekord!»-felt.
7. **Tom ordbank / for få ord**: felles melding med minstekrav per spill (Memory og Tidspress mangler i dag).
8. **Trykk-for-lyd** (`SpeakableWord`) på alle fremmedord i spill.
9. **Tekst fra språkfil**: «Hva er {språk} for…», «Match norsk og {språk}». Standardformuleringer.
10. **Tokens i stedet for hardkodede farger**, særlig krem `rgba(230,211,168,…)` (Memory, Kryssord, Sudoku) → token for «valgt»-markering i lys og mørk.
11. **Ordvalg**: én felles hjelper for å plukke spillord (svake/forfalne først, som `selectExerciseWords`), så alle spill bruker ordbanken likt.
12. `logGameSession` kalles ulikt (antall par, antall svar, antall ruter): bør bety det samme.

## Ordkilder i dag

| Spill | Kilde | Utvalg |
|---|---|---|
| Memory | `gloseWords + gramWords` (gruppefiltrert) | `selectExerciseWords` (svake/forfalne først), 8 par |
| Tidspress | `gloseWords + gramWords` | Alle, tilfeldig rekkefølge |
| Kategorisortering | `gloseWords + gramWords` | Bare ord med kategori i `vocabCatMap`, 2–4 kategorier × 4 ord |
| Kryssord | `gloseWords` | 3–10 bokstaver, ett ord, tilfeldig, maks 8 plassert |
| Sudoku | Ingen ordbank | Faste tallord per språk i skjermen |

## Til andre områder (kryssliste)

| Til | Sak |
|---|---|
| `grunnmur` | Alt under «Hva er felles». Særlig: spillskall, highscore-hook, ikon i `OptionButton`/`Chip`, `GameProgress` som linje, token for valgt-markering. |
| hovedøkt (delte filer) | `exercises.jsx` linje 40 og 46: undertekst sier «fransk». Nye spill må registreres i `exercises.jsx` og `App.jsx`. Sudoku får i dag ikke `speak` fra `App.jsx`. |
| hovedøkt / `grunnmur` | Sudoku-tallord flyttes til språkfilene (f.eks. `numberRanges`), som del av malen for nye språk. |
| `ordforrad` | Tysk `vocabCatMap` har kategorien «Steder – Paris». Under halvparten av ordene har kategori (fr 687/1883, de 371/802): Kategorisortering ser bare disse. |
| `uttale` | Lyttedetektiv har allerede «Ord»-modus (hør ord, velg norsk). Lyttespill-forslaget må ikke bli en kopi (se `spillforslag.md`). |
| `skrive` | Ordstokken (staving, i Skrive-raden) ligner noen spillforslag; avklar grense. |
| `sikkerhet` | Kryssord-AI-prompt setter brukerens skrevne tekst inn i prompten (lav risiko; sjekk at svaret vises som tekst, ikke HTML). |

## Forslag til arbeidspakker (fase 1, etter spillskallet)

Ingen endrer læringsmåte uten Peters ja (merket **LM**).

| Pakke | Innhold | Modell |
|---|---|---|
| A. Memory + Tidspress + Kategorisortering | Over til spillskall; tekst fra språkfil; trykk-for-lyd; tokens (lys modus Kategorisortering); highscore Memory og Kategorisortering; tom-bank-melding. **LM:** Tidspress viser riktig svar 1 s ved feil; Kategorisortering skjuler norsk til etter svar; Memory starter klokka ved første trykk. | Sonnet medium |
| B. Kryssord | Spillskall, fremdrift («4/8 ord»), resultatskjerm, større tall/celler, prompt fra språkfil, highscore (tid). **LM:** prøv igjen én gang per feil ord før fasit. | Sonnet medium |
| C. Tallsudoku (vernet) | **Gjort:** brett 3 rettet og fullført sjekkes mot reglene (commit 73dc7c7, `sudokuLogic.test.js`). Resten: **Robust «Fortsett»** (sikkerhet-1 funn 9): `isValidSave` finnes og avviser manglende/korte `clues`/`board`. Gjenstår å dekke: ukjent `rangeId` (krasj ved visning, `range.base` på undefined), `puzzleIdx` som ikke er et heltall (krasj i `repairSave`), ukjent `difficulty`, og `board` som avviker fra `clues` i givne ruter. Ugyldig lagring → slett den og vis valgskjermen (rent nytt brett), med test for hvert tilfelle. Flere brett (generator eller 10–20 kontrollerte). Tallord til språkfil. Lyd for tallord. Fremdrift («31/50 fylt»), tid og rekord per vanskelighet. Fast plassholder. «Fasit» → «Tallene». Læringsmåten (skrive tallord) uendret. | Sonnet medium (Opus for generator/unikhetssjekk) |
| D. Nye spill | Etter Peters valg fra `spillforslag.md`. Spec med `product-management:write-spec` først. | Opus medium design → Sonnet bygg |

**Tillegg fra brukervennlighetstesten:** se tabellen «Hva dette betyr for pakkene» i `brukervennlighet-spill.md` (bl.a. Memory feil-markering og 11 px tekst, Tidspress rekordtekst-feil, Kategorisortering 0,93 s, Kryssord 25 px ruter og sperrede ruter i lys modus, Sudoku hodeknapper/oppslagskort/skrivefelt).

## Åpne spørsmål til Peter (via hovedøkt)

1. Tidspress: vise riktig svar ca. 1 sekund ved feil? (Endrer læring litt, gjør spillet litt tregere.)
2. Kategorisortering: skjule norsk oversettelse til etter svaret, så man må kunne ordet?
3. Kryssord: prøv igjen én gang per feil ord før fasiten vises?
4. Highscore: hva er «rekord» i Memory (raskest tid eller færrest feil), Kryssord og Sudoku (tid per vanskelighet)?
5. Sudoku-fiksen (ugyldig brett) er ren feilretting. Kan den tas før resten, uten å vente på spillskallet?

## Avklart av hovedøkt (2026-12-13)

- Tallsudoku-bugfiks gjort: brett 3 rettet, «fullført» sjekkes mot reglene, gamle lagrede brett repareres ved «Fortsett». Test viser gyldig, løsbar fasit for alle brett og vanskelighetsgrader.
- Tysk: alltid «ss», aldri «ß». Ingen ß-støtte i Kryssord.
- Rekord inntil Peter sier noe annet: Memory = tid, Kryssord = tid, Sudoku = tid per vanskelighetsgrad, Tidspress = poeng som i dag.
- Spec for Lyttejakt og Galgespill (+ kort om Hør tallet): `spec-nye-spill.md`. Læringsmåte-spørsmålene og valg av nye spill tar hovedøkt til Peter.
- Peter (nr. 19–21): ingen mini-sudoku. Kategorisortering: rekord = prosent riktige, venter på «Neste» ved feil (pakke A). Behold trykk, ikke dra.
