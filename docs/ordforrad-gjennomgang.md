# Ordforråd: ting du bør gjennomgå

Ingen innfødt fransktalende og ingen TTS har sjekket dette. Alt under er faglig skjønn fra en LLM. Rett opp det du vet bedre.

## Fonetikk (stil: `docs/fonetikk-stil.md`)

### Valg du bør bekrefte
- **Stum e på slutten er fjernet** overalt (`livrə` → `livr`, `sjåbrə` → `sjåbr`, `dimånsjə` → `dimåsj`). Begrunnelse: standard fransk uttaler den ikke. Ville du heller ha lett `ə` i slutten, må ~100 ord tilbake.
- **`ɑ̃` og `ɔ̃` skrives begge `å`**. De er ulike lyder; stilen skiller dem ikke.
- **`un` skrives `æ`** (parisisk sammenfall med `in`): un, quelqu'un, lundi, brun, commun, un verre de, battre un record, dans un premier temps.
- **`oi` skrives `wa`** (ikke `wå`): voir, avoir, boire, savoir, au revoir, bonsoir.
- **é/-er skrives `æ`** på ordslutt (`parlæ`, `kafæ`). Strengt tatt er det [e], ikke [æ]. Urørt i hele ordforrådet.

### Oppføringer jeg er usikker på
- jungle `sjægl` (kan være `sjågl`)
- puncheur `påsjør` (kan være `pønsjør`)
- Luz Ardiden `lyz ardidæ`
- Alpe d'Huez `alp dyæz`
- Col de Peyresourde `kol də pæjrəsurd`
- Giro d'Italia `sjiro ditalia` (italiensk uttale i fransk munn)
- Vuelta `vuælta`
- stationnement `stasjonmå`
- ensoleillé `åsolæjæ`
- correspondance `koræspådås`
- maintenant `mætnå` (kan høres som `mætənå`)
- vendredi `vådrədi` (schwa i midten holdt)
- mediteraneæ, nuancé, influence, vraiment: endret fra feil/mangelfull `n`/`w`-skrivemåte, men vokalkvaliteten er ikke sjekket.

### Rettelser jeg gjorde etter skjønn
- Sammenstøt mellom lister avgjort (54 ord). Valgt form i parentes: bonjour (`båsjur`), bonsoir (`båswar`), merci (`mærsi`), je (`sjə`), être (`ætr`), manger (`måsjæ`), aimer (`æmæ`), gare (`gar`), restaurant (`ræstorå`), bibliothèque (`biblijotæk`), souvent (`suvå`), eau (`o`), fromage (`fromasj`), monde (`måd`), homme (`om`), trente (`tråt`), juillet (`sjwijæ`), médecin (`medsæ`), forêt (`foræ`), traverser (`traværsæ`), petit-déjeuner (`pəti desjønæ`), nuageux (`nyasjø`), orageux (`orasjø`), valise (`valiz`), aéroport (`aeropor`), éclair (`eklær`).
- Feil: `grågd` → `gråd`, `sjod` → `sjo` (chaud), `pwoæn` → `pwæ` (point), `loæn`/`koæn` → `lwæ`/`kwæ` (loin, coin), `ɔ̃`-feil `komsæ` → `komåsæ` (commencer), `ekriven` → `ekrivæ` (écrivain), `oværnj` (Auvergne: r manglet), `zapæl` (appelle: vokal manglet), `-ær`-endinger på infinitiv (préférer, rêver, redémarrer, s'effondrer, sprinter).
- Stor bokstav (`rEstorån`, `bOn`, `Om`, `O`, `rətrAt`, `forA`, `katedRal`), `soläj`, `sh`/`sch`-former (`refrischæratør`, `kurashø`, `bydshjæ`, `shivr`, `orashjø`): normalisert.
- Artikkel i `p` fjernet: échappée, agneau, oignon, ail, aubergine, artichaut, orange, abricot, ananas, huile, omelette, eau, eau minérale, apéritif, entrée, éclair, amande, estragon.
- Kyrillisk `в`, `е`, `р`, `и`, `с`, `т` i betterave, transpirer, félicitations, destination, arriver à destination: bytta til latinsk.

### Ikke endret (utenfor oppdraget)
- `src/constants.js` fra linje ~780 (eksempelsetninger med `phonetic:`) er i gammel stil (`øn livr`).
- AI-prompten i `src/languages/fr.js` har eksempelet «bonjour → bånsjur».
- Ord du allerede har lært: ordbanken i localStorage beholder gammel `phonetic`.
- Vokalkvalitet, u/ou og r i hele resten av listene er ikke gjennomgått ord for ord; bare mønstrene over er fanget.
