# Fonetikk-stil: norsk gjenskriving av fransk uttale

Gjelder feltet `p` (`phonetic` i `VOCAB_LIST`) for alle franske ord. Håndheves delvis av `src/vocab-data.test.js`.

Mål: en nordmann leser strengen høyt og treffer standard (parisisk) fransk. Ett ord = én gjenskriving, uansett liste.

## 1. Nasalvokaler: skriv vokalen UTEN n/m
Fransk n/m i nasalvokal uttales ikke. Skriver du `n`, sier eleven en ekstra n.

| Fransk | Lyd | Skriv | Eksempel |
|---|---|---|---|
| an, am, en, em (+ konsonant) | ɑ̃ | `å` | chambre → `sjåbr`, vent → `vå` |
| on, om (+ konsonant) | ɔ̃ | `å` | bon → `bå`, pardon → `pardå`, monde → `måd` |
| in, im, ain, aim, ein, yn, ym, (i)en | ɛ̃ | `æ` | pain → `pæ`, vin → `væ`, bien → `bjæ` |
| un, um | œ̃ | `æ` | un → `æ`, lundi → `lædi` |

- Lyd-n etter en ren vokal beholdes: bonne → `bon`, semaine → `səmæn`, jeune → `sjøn`, Seine → `sæn`, domaine → `domæn`.
- n/m etter nasalvokalen som tilhører neste stavelse beholdes: ennuyeux → `ånwijø`.
- Konsonanten etter nasalen uttales og skrives: trente → `tråt`, quinze → `kæz`, septembre → `sæptåbr`.
- Forenkling: `ɑ̃` og `ɔ̃` skrives begge `å`. `ɑ̃` er åpnere og mindre rundet (gi munnen mer åpning), `ɔ̃` er mer rundet.
- `un` skrives `æ` fordi parisisk fransk har slått œ̃ sammen med ɛ̃.

## 2. Schwa (stum e)
- `ə` skrives i enstavelsesord og ord som starter med svak stavelse: je `sjə`, le `lə`, de `də`, que `kə`, demain `dəmæ`, semaine `səmæn`, petit `pəti`.
- Midt i ord står `ə` når den uttales jevnlig: vendredi `vådrədi`.
- **Stum e på slutten av ordet skrives ikke**: livre → `livr`, table → `tabl`, chambre → `sjåbr`, dimanche → `dimåsj`, porte → `port`.
- Bokstaven e etter vokal er alltid stum og skrives ikke (vie → `vi`).

## 3. r
- Skriv alltid `r`. Det er fransk skarre-r bak i halsen (ikke rullet tungespiss-r).
- Endelsen `-er` (infinitiv) og `-é(e)` uttales som e-lyd, uten r: parler → `parlæ`, manger → `måsjæ`.
- r uttales i `-ir`, `-oir`, `-eur`: finir → `finir`, voir → `vwar`, chaleur → `sjalør`.

## 4. Vokalene
| Fransk | Skriv | Merknad |
|---|---|---|
| a, à, â | `a` | norsk «a» |
| é, -er, -ez, -ée (ordslutt) | `æ` | forenkling brukt i hele ordforrådet |
| é inne i ord | `e` | bébé → `bebæ`, écrire → `ekrir` |
| è, ê, ai, ei, e + dobbel kons. | `æ` | mère → `mær`, forêt → `foræ` |
| i, y | `i` | |
| o (lukket), au, eau | `o` | beau → `bo`, eau → `o` |
| o (åpen) | `o` | homme → `om` |
| **u** | **`y`** | tu → `ty`, rue → `ry`. Leppene som for «o», tunge som for «i». |
| **ou** | **`u`** | vous → `vu`, jour → `sjur` |
| eu, œu | `ø` | peur → `pør`, jeu → `sjø` |
| oi | `wa` | voir → `vwar`, soir → `swar` (ikke `wå`) |
| ui | `wi` | huit → `wit` |
| u + vokal | `y` + vokal | nuage → `nyasj`, nuancé → `nyåsæ` |

## 5. Konsonanter
- ch → `sj`, j og g før e/i → `sj` (norsk mangler stemt ʒ). Aldri `sh`, `sch`, `shj`.
- gn → `nj`: gagner → `ganjæ`.
- qu → `k`, c før a/o/u → `k`, ç og c før e/i → `s`, s mellom vokaler → `z`.
- h skrives ikke (stum). Bruk ikke bokstavene c, q, x, h i gjenskrivingen.
- Bruk små bokstaver. Ingen store bokstaver for åpen/lukket vokal.

## 6. Stumme endelser
Siste konsonant er som regel stum: petit → `pəti`, grand → `grå`, grande → `gråd`, chaud → `sjo`, trop → `tro`, beaucoup → `boku`.
- Uttales ofte: c, r, f, l, og t i noen ord: sac → `sak`, sept → `sæt`, huit → `wit`, bus → `bys`, sud → `syd`.
- Flertalls-s, verb-endelsen `-ent` (3. pers. flertall) er stum.
- Skriv bare det som høres.

## 7. Liaison
- Obligatorisk liaison skrives som konsonant foran neste ord, adskilt med mellomrom: vous avez → `vu zavæ`, les amis → `læ zami`, un ami → `æ nami`, petit ami → `pətit ami`.
- s/x/z → `z`, t/d → `t`, n → `n`. Valgfri liaison skrives ikke.
- Isolert ord uten liaison står uten ekstra konsonant: ami → `ami`.

## 8. Artikkel
- Gjenskrivingen gjelder selve ordet, ikke artikkelen: eau → `o` (ikke `lo`), orange → `oråsj`.

## 9. Etter endring
Ord brukeren allerede har lagret (ordbanken i localStorage) migreres én gang til gjeldende `p` av `src/phonetic-migration.js` (flagg `fransk-phonetic-migration`, versjon 3). Ved nye rettelser: legg den gamle, gale verdien i `src/word-fixes-data.js` og bump versjonen. Bare verdier som er helt like en kjent gal verdi byttes. Ord som ikke finnes i `static_vocab.js` (egne/AI-genererte) røres ikke. Poeng, nivå og forfallsdatoer endres aldri.
Setningene i `constants.js` (`phonetic:`) og AI-prompten i `languages/fr.js` følger samme stil.

# Fonetikk-stil: sveitsisk standardtysk (de-CH)

Gjelder `p`/`phonetic` for tyske ord. Håndheves delvis av `src/de-content.test.js`.

Mål: en nordmann leser strengen høyt og treffer standardtysk slik det snakkes i Sveits (ikke dialekt). Samme norske bokstavverdier som for fransk: `u` = norsk «o»-lyd, `y` = tysk ü, `o` = o-lyd.

## Vokaler
| Tysk | Skriv | Eksempel |
|---|---|---|
| a, aa, ah | `a` | Tag → `tak` |
| e, ee, eh (lang) | `e` | gehen → `geən` |
| e (kort), ä | `æ` | Bett → `bætt`, Lärm → `lærm` |
| i, ie, ih | `i` | vier → `fir` |
| o, oo, oh | `o` | Boot → `bot`, Sonne → `sonnə` |
| u, uh | `u` | Buch → `bukh` |
| ü, y | `y` | über → `ybər` |
| ö | `ø` | schön → `sjøn` |
| ei, ai | `ai` | drei → `drai` |
| au | `au` | Haus → `haus` |
| eu, äu | `åi` | neun → `nåin` |
| trykklett e | `ə` | bitte → `bittə` |

- Ikke bruk `å` for o-lyd. `å` står bare i `åi`.
- Kort trykksterk vokal: dobbel konsonant etter (`mann`, `bittə`, `sjtatt`). Lang vokal: enkel konsonant (`sjtat` for Staat). Ikke bruk `:`.
- Foran flere konsonanter trengs ingen dobling (`hant`, `nakht`).

## Konsonanter
| Tysk | Skriv | Merknad |
|---|---|---|
| s, ss | `s` | alltid ustemt (sveitsisk): sieben → `sibən` |
| z, tz, -tion | `ts` / `tsjon` | zehn → `tsen`, Station → `sjtatsjon` |
| w | `v` | Wasser → `vassər` |
| v | `f` | Vater → `fatər`. Lånord: `v` (Velo → `velo`) |
| sch | `sj` | |
| sp-, st- (start av ordstamme) | `sjp`, `sjt` | Stadt → `sjtatt`, verstehen → `færsjteən` |
| st, sp ellers | `st`, `sp` | Samstag → `samstak`, erste → `erstə`, ist → `ist` |
| ch etter a, o, u, au | `kh` | Nacht → `nakht` |
| ch ellers, og -chen | `kj` | ich → `ikj`, Mädchen → `mætkjən` |
| chs | `ks` | sechs → `sæks` |
| -ig (slutt) | `ik` | wenig → `venik` |
| -b, -d, -g (slutt av ord eller stavelse) | `p`, `t`, `k` | Rad → `rat`, Tag → `tak` |
| h først i ord/stamme | `h` | Haus → `haus`. Stum etter vokal: `geən` |
| r | `r` | |
| -er (slutt) | `ər` | Lehrer → `lerər` |
| qu | `kv` | |
| pf | `pf` | |
| ng, nk | `ng`, `nk` | lang → `lang`, Bank → `bank` |

## Form
- Små bokstaver. Ingen `:`, `ɪ`, `ı`, `ç`, `ʃ` eller andre lydskrifttegn. Kun norske bokstaver og `ə`.
- Uttrykk skrives ord for ord med mellomrom.
- Artikkelen er ikke med for substantiv.
- Lånord skrives slik de sies i Sveits: Merci → `mærsi`, Glace → `glass`, Velo → `velo`, Perron → `pærrong`.
