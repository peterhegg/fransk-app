# Kartlegging: tysk innhold mot fransk

Dato: 2026-12-13. Grunnlag: `gjennomgang` (28e53a7). Punkt 1–5 viser tilstanden **før** retting. Status står i punkt 6–8. Videre plan: `tysk-senere.md`.

## 1. Sammenligning

| Område | Fransk | Tysk (de-CH) | Hull |
|---|---|---|---|
| Faste ordlister | 1883 ord i 11 lister | 802 ord i 3 lister | 1052 ord (uten intervju) |
| core | 399 | 402 | – |
| everyday | 147 | 200 | – |
| tdf | 200 | 200 | – |
| core2 | 148 | 0 | 148 |
| senses | 109 | 0 | 109 |
| food | 200 | 0 | 200 |
| body | 138 | 0 | 138 |
| family | 138 | 0 | 138 |
| travel | 132 | 0 | 132 |
| geo | 187 | 0 | 187 (må lages for Sveits/tysk, ikke oversettes) |
| interview | 85 | 0 | Bare fransk med vilje |
| Mål (bolker) | 40 | 3 | 37. 7 av dem har faste lister (over). 29 lages av AI underveis |
| Verbformer i listene | pr, pc, imp, f, c, impv, pp | pr, pc, imp, impv, pp | Futur og Konjunktiv II mangler på ca. 107 verb |
| Grammatikktemaer | 22 temaer, ca. 182 par | 4 temaer, 24 par | 18 temaer |
| Grammatikkteori | 12 leksjoner | 0 (viser de franske) | **Fransk vises på tysk** |
| Bokutdrag i Snakk | 5 | 4 | Lite |
| Rollespill | 6 | 6 | – |
| Tallord | 11 rekker | 11 rekker | – |
| Uttalelyder (`sounds.js`) | ja | ja | Peter må lytte selv |
| Huskehjelp ferdiglaget | ca. 690 ord | 0 | Alt |
| Tour-kommentar | 40 setninger | 0 (skjult) | 40 setninger |
| Intervju | ja | nei | Bare fransk med vilje |
| Dagens økt og anbefalinger | ja | nei | Satt på vent av Peter |
| Lytting, diktat, Si setningen, Oversett setningen, Bygg setningen | AI underveis | AI underveis | Ingen faste data. Se punkt 3 |

## 2. Feil i tysk innhold som finnes i dag

Listene ble maskinlaget fra fransk. Lydskrift og former er aldri språkvasket.

- Lydskrift med dialekt-lyd «sjt» der standard har «st»: `Samstag` («zamsjta:k»), `Donnerstag`, `erste`, `letzt`, `August`, `stark`.
- 37 lydskrifter med tegnet «ı» (tyrkisk i uten prikk) i stedet for «i».
- 82 lydskrifter med «:» for lang vokal, resten uten. Ingen fast stil. `docs/fonetikk-stil.md` dekker bare fransk.
- Rene feil: `Polizist` («politsisjt»), `schon` («sjton»), `Antwort` («antfort»).
- Feil former: «erlau!», «muss!», «mag!» (modalverb har ikke imperativ).
- Feil uttrykk: «Entschuldigung Sie» (skal være «Entschuldigen Sie»).
- Listen er ikke komplett. Full gransking gir trolig flere.
- Verbene har `ich / wir / sie`. På tysk er `wir` og `sie` like, så to av tre kort er like. De vanskelige formene (`du`, `er`) mangler.

Ingen ß. Alle substantiv har stor forbokstav og artikkel (kjønnet er ikke kontrollert).

## 3. Feil i koden som rammer tysk innhold

| Funn | Hvor | Fiks |
|---|---|---|
| Grammatikkteori er helt fransk på tysk | `screens/GrammatikkTeoriScreen.jsx` | Leksjoner til språkdata (G6). Fransk flyttes ordrett |
| AI-prompter ber om «Swiss German» eller «sveitsertysk», fare for dialekt | `nameEn`/`label` i Lyttedetektiv, Historiediktat, Bygg setningen, Oversett setningen | Rett `nameEn` i `de-ch.js`; to skjermer bruker `promptName` |
| Franske eksempler i AI-prompten på tysk | Lyttedetektiv, Historiediktat | Eksempler fra språkfilen |
| Huskehjelp-generering sier «French word» og bruker le/la | `memory-aid/index.js` | Språk fra språkfilen (liten) |
| Rettelser i tyske data når ikke Peters lagrede ord (bare norske tekster rettes) | `word-fixes-data.js` + migrering | Legg til tyske lydskrift- og formrettelser, kun ved eksakt treff |

## 4. Forslag til rekkefølge

Innsats er min egen arbeidstid, omtrentlig (bygg + uavhengig språkgransking).

| # | Pakke | Innhold | Innsats |
|---|---|---|---|
| T0 | Tysk lydskriftstil | Ny del i `fonetikk-stil.md` | 5 min |
| T1 | Rett de 802 ordene | Lydskrift, former, kjønn, uttrykk. Migrering for lagrede ord + test | 45–60 min |
| T2 | AI-prompter | Dialektfare og franske rester | 10 min |
| T3 | Grammatikktemaer | 4 til 22 temaer, tyske emner (kasus, ordstilling, skillbare verb, modalverb). Gamle id-er beholdes | 30–40 min |
| T4 | Grammatikkteori | Leksjoner til data + 12 tyske leksjoner | 40–50 min |
| T5 | Ordlister | core2, food, body, family, travel, senses, geo (1052 ord) med kategorier | 2–2,5 t |
| T6 | Futur og Konjunktiv II | ca. 107 verb | 20 min |
| T7 | Tour-kommentar | 40 tyske setninger, øvelsen slås på for tysk | 20 min |
| T8 | Huskehjelp | Ferdiglaget for tyske substantiv/verb | 1–1,5 t |

Forslag: T0–T7. T8 sist eller utsett (skrudd av som standard).

## 5. Spørsmål til Peter

1. Verbkort på tysk: bytte `ich / wir / sie` til `ich / du / er`? (Anbefalt. Endrer hva du øver på.)
2. Mål på tysk: bare de 7 nye med faste lister? (Anbefalt.) Eller også de 29 AI-målene (uten franske emner som Houellebecq og Paris)?
3. Huskehjelp på tysk (T8): nå eller senere? (Anbefalt: senere.)

## 6. Gjort

Peter 2026-12-13: «Bare rett først». Han vil ikke lære tysk nå.

- Lydskriftstil for tysk (T0) i `docs/fonetikk-stil.md`.
- De 802 ordene (T1): lydskrift, stavemåte, norske glosser og former. Skrevet av én subagent, gransket av en annen. Verbkort er nå `ich / du / er`.
- AI-prompter (T2): ber om sveitsisk standardtysk, ingen dialekt, ingen franske eksempler.
- Grammatikkteori på tysk viser «kommer senere», ikke fransk. De franske leksjonene er flyttet ordrett til `fr_grammar_lessons.js`.
- Tour-kommentar styres av språkfilen. Fortsatt skjult på tysk.
- Ingen migrering av lagrede tyske ord: Peter har ingen.

## 7. Venter på Peters ja

T3–T8 i punkt 4 (flere temaer, teori, ordlister, Futur/Konjunktiv II, Tour-kommentar, huskehjelp) og punkt 5, spørsmål 2 og 3. Spørsmål 1 er besvart: ja.

## 8. Usikre ord (ikke endret)

Ingen av dem haster. Sjekk dem før Peter begynner med tysk.

| Ord i appen | Tvilen |
|---|---|
| setzen «å legge» | Betyr oftest «å sette» |
| fertig machen | Skrivemåte, og krever et objekt |
| wirken «å synes» | «å virke» er sikkert, «å synes» tvilsomt |
| anrufen «å kalle» | Betyr å ringe |
| falsch «am falschesten» | Sjelden form |
| Ich rufe an im Auftrag von | Ordstillingen er muntlig |
| Zmorge, Zmittag, Znacht | Kjønn: både der og das brukes |
| Natel | Gammelt sveitsisk ord for mobil |
| Kassenbon | I Sveits heller Quittung |
| Hin- und Rückfahrt | I Sveits heller Retourbillett |
| Flachfahrer | Heller Rouleur |
| Tacho (sykkelcomputer) | Heller Velocomputer |
| Windstaffel | Windkante er like vanlig |
| Zeitlimit | Fagordet er Karenzzeit |
| Preis der Kampfeslust | Trolig direkte oversettelse |
| abreissen lassen | Enklere for nybegynner: zurückfallen |
