# Peters beslutninger om læringsmåte (løpende)

Alle sessions leser denne filen. Det som står her er Peters eget ja/nei. Alt som ikke står her og som endrer læringsmåten, venter fortsatt på Peter.

## Besluttet 2026-12-13

| # | Spørsmål | Svar |
|---|---|---|
| 1 | «Nesten riktig» (feil ord som ligner teller som rett) | **Som i dag.** Svarsjekken for ordforråd er uendret. Ikke rør avstandsregelen eller «close»-oppførselen. |
| 2 | Artikkel og person i grammatikk (`la chat` for `le chat`, `il parle` for `je parle`) | **Må være riktig.** Gjelder kun grammatikkøvelser. Bygges som valgfri parameter (av som standard), slik at ordforråd-sjekken ikke endres. |
| 3 | Ordrekkefølge i Oversett setningen | **Feil rekkefølge er feil.** Du får se riktig setning. |
| 4 | Prøv igjen én gang | **Ikke i flervalg.** Gjelder bare der Peter skriver svaret selv. Første svar teller for poeng/repetisjon som i dag, forsøk 2 er kun øving. |
| 5 | Bøyingstest: vise personen (`vi ___`) | **Ja, vis personen.** |
| 6 | Artikkeltest: skjule artikkelen i lydskriften før svar, lese opp med artikkel etter svar | **Ja.** |
| 7 | Feil kort i Grammatikkøvelse, Grammatikkflervalg og Generert flervalg | **Kommer tilbake på slutten av runden.** |
| 9 | Store bokstaver på tyske substantiv i brikker (Ordstokken, Bygg setningen) | **Ja.** Fransk uendret. |
| 10 | Spilldetaljer | **Kun Tidspress** viser riktig svar 1 sekund ved feil. Kategorisortering, Kryssord (ingen prøv igjen) og Memory er uendret. |
| 11 | Galgespill: figur | **Syklist.** |
| 12 | Nye spill som skal bygges først | **Lyttejakt, Galgespill, Hør tallet og Tour-spurt.** De 6 andre forslagene bygges ikke nå. Spec for Lyttejakt og Galgespill finnes (`spec-nye-spill.md`); Hør tallet og Tour-spurt trenger kort spec. Bygges etter at grunnmurens spillskall er inne. |
| 13 | Lagrede ord som deler samme interne id (19 av 277 i Peters bank) | **Rett opp, med sikkerhetskopi.** Gjort: `repairDuplicateIds` kjører ved innlasting, lagrer først kopi under nøkkelen `<ordbank-nøkkel>-id-repair-backup`, beholder alle ord og poeng, endrer bare id på senere duplikater. Gjelder ordbank og grammatikkbank. Testet. |
| 14 | Prøv igjen én gang: hvordan teller forsøk 2? (Peters svar direkte til grunnmur) | **Forsøk 2 teller som et vanlig svar så lenge forsøk 1 teller:** poeng, repetisjon og daglig mål. Kø-rekkefølge, fremdrift og stats følger forsøk 1 (ett kort = ett svar). Av i flervalg og i vernede øvelser, på der man skriver svaret. |
| 15 | Søkefelt i ordbanken (ny funksjon) | **Ja.** Enkelt søkefelt øverst (fransk eller norsk). Ingenting fjernes. |
| 16 | Flytte ord mellom kategorier | **Ja: «Velg flere» + «Flytt til».** Ikke dra-til-kategori. |
| 17 | Flervalg: knapper | **Faste knapper på samme sted, fortsatt 3 trykk** (velg, Sjekk svar, Neste). Ikke sjekk-med-en-gang. |
| 18 | Ordstokken: sjekk | **Legg til «Sjekk»-knapp.** Rettelse av bokstaver før Sjekk. Samme resultat ellers. |
| 19 | Mini-sudoku 6×6 (ny variant) | **Nei.** Tallsudoku beholdes som i dag. |
| 20 | Kategorisortering: rekord | **Prosent riktige i runden.** |
| 21 | Kategorisortering: vente på «Neste» ved feil svar (så «Riktig svar» rekker å bli lest) | **Ja** (hovedøkten, ren lesbarhet/timing, ingen læringsmåte-endring). |
| 22 | Feil kort kommer tilbake på slutten | **Én gang** (ikke til det er riktig), så runden ikke går i ring. Hovedøktens valg. |
| 23 | Androids tilbake-knapp i øvelser og spill | **Spør «Vil du avslutte?»** når det finnes fremdrift. I spill: «Runden blir ikke lagret.» Hovedøktens valg. |
| 24 | Tidspress/Memory: for få ord | **Tidspress minst 8 ord, Memory minst 4 par.** Færre gir en melding i stedet for spillet. |
| 25 | Tidspress: lese opp riktig ord ved feil | **Nei.** Ingen opplesing. |
| 26 | Ny Cloudflare Worker: tysk uttalemåling som tysk (U0) + rettekort på norsk i Snakk fritt (P2) | **Ja.** Bygges og testes lokalt; selve deployen helt til slutt, etter Peters godkjenning. |
| 27 | Tour-kommentar på tysk | **Skjules på tysk** til tyske setninger finnes. Fransk uendret. |
| 28 | Dagens økt + Tour-nedtelling på tysk (P1) | **Nei, vent.** Tysk får det senere. |
| 29 | Snakk fritt: mikrofon etter svar (P4) | **Starter bare når Peter trykker.** Ikke automatisk. |
| 30 | Nye øvelser Ordforråd | **Bygg «Tøm hodet».** «Snu kortet» og «Tegn ordet» bygges ikke nå. |
| 31 | Nye øvelser Skrive | **Bygg alle tre:** «Du er kommentatoren», «Lydbiter», «Min egen setning» (AI, testes med falsk AI; Peter tester ekte AI til slutt). |
| 32 | Nye øvelser Grammatikk | **Bygg alle tre:** «Før, nå eller senere?», «Én eller flere?», «Skjedde det eller ikke?». |
| 33 | Poeng og prøv igjen i de nye øvelsene | Hovedøktens valg (som spillene): **ingen ordpoeng og ingen endring i repetisjonen** av eksisterende ord; teller i dagens aktivitet; «prøv igjen» av i brikke- og valgøvelser; eksisterende øvelser uendret. Peter kan endre. |
| 34 | Tysk nå | Peter vil **ikke lære tysk nå**. Bare rette det grunnleggende (lydskrift, 802 ord, AI-instrukser, ich/du/er, tom Grammatikkteori). Ingen utbygging. Alt settes klart (`tysk-senere.md`), så han kan be om mer ord/setninger senere. Nye øvelser skjules på tysk der de trenger nytt tysk innhold. |
| 8 | Tysk grammatikk (4 temaer mot 22 på fransk, fransk teori i tysk) | **Rett først, bygg ut etterpå.** Først: ingen fransk tekst i tysk. Flere tyske temaer og teori kommer som eget stort arbeid i fase 3, etter at alt annet er inne. |

## Peters generelle krav
- Brukervennlighet i bruk: gester der de er raskere (dra for å sortere i stedet for mange pil-trykk), færre trykk, store treffflater. Test faktisk bruk, særlig spill.
- Alle chatter og rapporter på norsk.

## Tidligere vedtak (se REGLER.md §5)
Rett/feil = grønn/rød + ikon. Telling = tynn fremdriftslinje. Effekter = animasjon + lyd + vibrasjon med brytere. Ingen ordpoeng i spill, egen highscore per spill. Kun standardformuleringer, én norsk setning per oppgavetype.

## Ikke avklart ennå (ikke bygg)
- Poeng og uttalevisning i Ordstokken
- Bøyningstabell-test: skjule formen ved trykk
- Tom bank/tomt nivå-melding er godkjent og flettet.

## Testdata
Peters egen ordbank og grammatikkbank ligger som eksempel lokalt i `.claude/testdata/` (ikke i git, ikke del eller last opp noe sted):
- `peters-ordbank-277.txt`: 277 lagrede ord med poeng (`pts`), mål (`goal`) og kategori (`cat`). 235 vanlige + 42 Tour de France. 67 ord på 0–4 poeng, 117 på 20+. 26 ord ligger i «Andre ord», flere av dem Tour de France-ord som `attaquer`, `bidon`, `casque`.
- `peters-ordbank-eksempel.txt`: Grammatikkbank (53 ord) og appens statiske ordlister (CORE, EVERYDAY, TDF, SENSES, FOOD, BODY, FAMILY, TRAVEL, CORE2, GEO).
Bruk dem til å teste med realistisk data (import via appens egen tekstimport, nivåer, tomme/halvfulle lister, kategorier, mange ord). Ikke commit dem.
