# Fransk innhold: gjennomgang (desember 2026)

Gjennomgått av Claude (LLM, ikke innfødt). Sjekket: grammatikk, stavemåte, aksenter, høflig register (vous) for intervju med fransk forfatter, norsk gloss, fonetikk etter `docs/fonetikk-stil.md`.

## Omfang

| Kilde | Sjekket | Rettet | `reviewed` |
|---|---|---|---|
| Intervjuspørsmål (`src/interview/questions.js`) | 38 | 34 (fonetikk) | 36 `true`, 2 `false` (under) |
| Reparasjonsfraser (`src/interview/phrases.js`) | 21 | 16 (fonetikk) | alle `true` |
| Intervjuord (`src/interview/vocab.js`) | 85 | 47 (fonetikk) | har ikke flagg |
| Huskehjelp (`src/memory-aid/*`) | 692 | 21 (nøkkelord) | flagget er hardkodet `false` i `index.js`, ikke endret |
| Usikre ord fra `docs/ordforrad-gjennomgang.md` | 16 | 1 (puncheur) | – |

Fransk tekst og norske glosser i spørsmål, fraser og ord var korrekte. Feilene var fonetikk i gammel stil: n i nasaler (`kåmbjæn` → `kåbjæ`), `ø` for stum e (`lø` → `lə`), manglende obligatorisk liaison (`kån ekrivæ` → `kå tekrivæ`, `øn ægzåpl` → `æ nægzåpl`), `un` som `øn` (→ `æ`), IPA-tegn (`ɛ`, `ʒ`) og noen rene lydfeil: réseaux `resø` → `rezo`, cherche `særsj` → `sjærsj`, signifie `sinifi` → `sinjifi`, en dire plus `ply` → `plys`.
Faktapåstandene i books-6 (Sérotonine, deprimert forteller) og books-7 (Goncourt 2010, La Carte et le Territoire) stemmer.

## Åpent: du bestemmer

| Punkt | Problem | Forslag |
|---|---|---|
| opening-5 «Pouvez-vous vous présenter en quelques mots ?» | Riktig fransk, men rart å be en kjent forfatter presentere seg selv. | Behold som øving, eller bytt til «Comment décririez-vous votre travail en quelques mots ?» |
| writing-4 «Est-ce que vous corrigez beaucoup votre texte ?» | «corriger» høres ut som korrekturlesing. | «Est-ce que vous retravaillez beaucoup vos textes ?» (Bearbeider du tekstene dine mye?) |
| books-2, closing-4 «Y a-t-il …» | Uttalehint `i a til`. Muntlig sier de fleste `ja til`. | Behold `i a til` (tydelig) eller bytt til `ja til`. |
| puncheur | Endret `påsjør` → `pønsjør` (sykkelordet uttales som engelsk «punch»). Lagrede ord får ny uttale først når `PHONETIC_MIGRATION_VERSION` i `src/phonetic-migration.js` økes til 2. | Øk versjonen (én linje), eller la være hvis ordet ikke er lært. |
| Intervjuord i ordbanken | Fonetikken er rettet i `vocab.js`, men migreringen dekker bare `static_vocab.js`. Intervjuord du alt har lagret, beholder gammel uttale. | Ta med intervjuordene i migreringen (kodeendring), eller ignorer. |
| Luz Ardiden `lyz ardidæ` | Uttales trolig med hørbar n. | `lyz ardidæn` |
| Col de Peyresourde `kol də pæjrəsurd` | Kommentatorer sier oftest `pærsurd`. | `kol də pærsurd` |
| Giro d'Italia `sjiro ditalia` | Franske kommentatorer sier `dsjiro`. | `dsjiro ditalia` |
| Vuelta `vuælta` | `vu` leses som «vous». | `vwælta` |
| Huskehjelp: `reviewed` | Alle 692 hooks får `reviewed: false` fra koden; det finnes ikke flagg per hook. Hooks er smakssak. | Vurder dem selv; ingen kodeendring nå. |
| Huskehjelp: norske låneord med -ong | pardong, salong, garsong, pelotong, bidong, fasong, resong: sier du `ng`, kommer en ekstra lyd. | Behold (lett å huske) eller bytt til `pardå`, `salå` osv. |
| Huskehjelp: huit `vitt`, dix-huit `dis-vitt`, huitième `vit-jæm` | Fransk har `wit`, ikke `v`. | `wit`, `dis-wit`, `wit-jæm` |
| Huskehjelp: me `mæ` og mais `mæ` | Samme nøkkelord for to ulike lyder (me = `mə`). | me → `mə` |
| `src/constants.js` eksempelsetninger (`phonetic:`) | Gammel stil (`øn livr`). Ikke merket `reviewed: false`, derfor ikke rørt. | Egen runde. |

## Rettet i huskehjelp (nøkkelord)
deuxième `dø-sjæm` → `dø-zjæm`, troisième → `trwa-zjæm`, sixième `sis-jæm` → `siz-jæm`, dixième → `diz-jæm`, bonjour `bånsjur` → `båsjur`, bonsoir `bånsvar` → `bå-swar`, dimanche → `di-måsj`, monde `månd` → `måd`, juin `sjuende-ish` → `sjwæ`, nuit `nvi` → `nwi`, fuite `fvitt` → `fwit`, soigneur `svinje-r` → `swa-njør`, bientôt `bjeng-to` → `bjæ-to`, donc `dånk` → `dåk`, néanmoins → `ne-å-mwæ`, jardin `sjarde` → `sjar-dæ`, montée `månte` → `må-tæ`, crevaison `krev-æså` → `krev-æzå`, attendre `at Ådr` → `a-tådr`, banlieue `bån-ljø` → `bå-ljø`, ennui `å nui` → `å nwi`.
