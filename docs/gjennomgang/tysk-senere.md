# Tysk senere

Peter vil ikke lære tysk nå (2026-12-13). Det grunnleggende er rettet. Ingen utbygging er gjort. Start her hvis han ber om mer.

## Dette mangler

| Område | Fransk | Tysk nå |
|---|---|---|
| Faste ordlister | 1883 ord i 11 lister | 802 ord i 3 lister (core, everyday, tdf) |
| Mål (bolker) | 40 | 3 |
| Grammatikktemaer | 22 | 4 |
| Grammatikkteori | 12 leksjoner | ingen (skjermen sier at det kommer) |
| Tour-kommentar | 40 setninger + AI | skjult |
| Huskehjelp ferdiglaget | ca. 690 ord | ingen |
| Verbformer | pr, pc, imp, f, c, impv, pp | uten f (Futur) og c (Konjunktiv II) |

## Rekkefølge og innsats

Innsats er Claudes arbeidstid, omtrentlig. Ikke mål, bare anslag.

| Pakke | Innhold | Innsats | Venter på |
|---|---|---|---|
| T3 | 18 grammatikktemaer til (kasus, ordstilling, skillbare verb, modalverb) | 30–40 min | Peters ja |
| T4 | 12 tyske teorileksjoner | 40–50 min | Peters ja |
| T5 | core2, food, body, family, travel, senses, geo (1052 ord, geo for Sveits) | 2–2,5 t | Peters ja |
| T6 | Futur og Konjunktiv II på ca. 107 verb | 20 min | Peters ja |
| T7 | Tour-kommentar på tysk | 30 min | Peters ja |
| T8 | Huskehjelp ferdiglaget | 1–1,5 t | Peters ja |

## Brytere og hvor innholdet fylles ut

| Funksjon | Bryter (slår seg på når den fylles) | Mer som må til |
|---|---|---|
| Grammatikkteori | `grammarLessons` i `src/languages/de-ch.js` (tom liste = «kommer senere») | Samme form som `src/fr_grammar_lessons.js`. Lag `src/de_grammar_lessons.js`. `theoryIntro` er allerede skrevet |
| Tour-kommentar | `tourCommentary.lines` i `de-ch.js` | Samme form som `src/tour/commentary.js`. `generate` blir `false` til `src/tour/generate.js` snakker tysk (prompten er fransk) |
| Grammatikktemaer | `grammarTopics` i `de-ch.js` | Behold id-ene `sein`, `haben`, `artikel`, `praesens` (lagret framgang) |
| Nye ordlister | `staticVocab` + `goals` i `de-ch.js` | Se under |
| Huskehjelp | `src/memory-aid/pregenerated-*.js` (bare fransk i dag) | AI-huskehjelp virker allerede på tysk |
| Dagens økt og anbefalinger | ikke en tysk bryter ennå (`App.jsx`, `OvelserScreen.jsx`) | Satt på vent av Peter |

`intervju` er bare fransk med vilje.

## Ny tysk liste eller nytt tema, steg for steg

1. Les `docs/fonetikk-stil.md` (delen for de-CH).
2. Ord: legg en ny liste i `src/de_static_vocab.js`. Hvert ord har `fr` (det tyske ordet, feltnavnet er det samme i alle språk), `no`, `p`, `forms`.
   - Substantiv: stor forbokstav, former `["die Gabel","n","gaffelen"]` og `["die Gabeln","np","gaffelen (flertall)"]`.
   - Verb: `ich`, `du`, `er` i presens, så `pc`, `imp`, `impv`, `pp`. Ingen imperativ på modalverb.
   - Adjektiv: `komp` og `sup` bare når de brukes. Ellers tom `forms`. Aldri «—».
3. Mål: legg et mål med samme id i `DE_VOCAB_GOALS` (`de-ch.js`). Id og tall skal være like det franske målet.
4. Kategorier: legg ordene i `src/de_vocab_cat_map.js`.
5. Tema: legg til i `DE_GRAMMAR_TOPICS` med `id`, `title`, `subtitle`, `description`, `pairs` (`fr`, `no`, `phonetic`).
6. Kontroll (under), så `npm test`, `npm run lint`, `npm run build`. `src/de-content.test.js` sjekker form og skrivemåte, ikke om ordet er riktig.
7. Lagrede tyske ord rettes **ikke** av denne runden: Peter har ingen. Får han en tysk ordbank senere, må en ny retting av listene også ha en migrering (mønster: `src/phonetic-migration.js`, kun eksakt kjente gale verdier, sikkerhetskopi først).

## Sjekk-subagent og usikre ord

- Én subagent skriver eller retter. En **annen** subagent gransker det første har skrevet, ord for ord.
- Granskeren får både gammel og ny verdi, og skal lete etter feil, ikke bekrefte.
- Ingen gjetting. Det som er usikkert, endres ikke. Det havner i en kort liste til Peter (på norsk).
- Peter kan ikke tysk, så det han skal svare på må kunne besvares uten: «hvilket ord vil du se i appen».
- Peter bør høre på tysk uttale selv på telefonen. Ingen test kan gjøre det.
