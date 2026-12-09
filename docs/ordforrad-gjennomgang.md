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

## Duplikater

Regel: ett ord (`fr`, uten artikkel, uten store/små bokstaver) = én oppføring i hele vokabularet. Samme skrivemåte med **ulik betydning** kan bli stående (ordbanken er nøklet på `fr`, så bare ett av dem kan lagres som kort; det andre må læres på sidelinjen).

Valg av oppføring som blir stående: flest bøyningsformer (`forms`), så tidligste liste (VOCAB_LIST taper alltid), så lengste norske gloss. Bøyninger gikk aldri tapt.

| | Før | Etter |
|---|---|---|
| VOCAB_LIST | 79 | 14 |
| core | 402 | 399 |
| everyday | 200 | 147 |
| tdf | 200 | 200 |
| senses | 120 | 109 |
| food | 201 | 200 |
| body | 150 | 138 |
| family | 150 | 138 |
| travel | 180 | 132 |
| core2 | 150 | 148 |
| geo | 200 | 187 |
| **Sum** | **2032** | **1812** |

- 220 oppføringer fjernet: 208 duplikater + 7 slash-par i VOCAB_LIST (`beau / belle`, `grand / grande`, `petit / petite`, `bon / bonne`, `nouveau / nouvelle`, `vieux / vieille`, `ami / amie`; core har egne oppføringer med bøyninger) + 5 uformelle variasjoner (`il fait beau` m.fl. i geo, samme setning som i everyday).
- Målene i `VOCAB_GOALS` (`target`) er uendret: everyday 200, travel 180, body 150, family 150, geo 200 osv. Statisk pool er nå mindre enn målet for flere bolker; resten fylles av AI-genererte ord (`needsNewVocab`). Vurder å senke målene.
- VOCAB_LIST er nå bare 14 ord. Rekkefølgen «hilsener, pronomen, grunnverb først» i Dagens gloser er borte: ordene ligger nå der de står i core (f.eks. bonjour på plass ~366). Gjelder bare ord du ikke har lært.
- Lagrede ord påvirkes ikke: ordbanken matches på `fr`, `points`/`goal` ligger i ordet. Test i `src/vocab-data.test.js`.
- Tyske lister (`de_static_vocab.js`) speiler fortsatt de gamle franske duplikatene og er ikke endret.

### Beholdt som homografer (ulik betydning)
café (everyday «kafeen» / food «kaffen»), entrée (everyday «forretten» / travel «inngangen»), compteur (måleren / sykkeldatamaskinen), côte (kneiken / kysten), public (publikummet / offentlig), orange (oransje / appelsinen), éclair (kaken / lynet), madeleine (pass / kake), bordeaux (farge / by), champagne (drikk / region).
Jeg har ikke slått sammen glossene; si fra om du heller vil ha ett kort med «oransje / appelsin».

### Gloss utvidet da to oppføringer ble slått sammen
sept «sju / syv», départ «starten / avgangen», complet «fullstendig / komplett / fullt (om hotell)», porte «døren / gaten (på flyplass)», faible «svak / lav (lyd)», nuit «natten / overnatten», traverser «å krysse / å reise gjennom», horaire «ruteplanen / åpningstiden», correspondance «forbindelsen / byttet / mellomlandingen», lien «båndet / forbindelsen / lenken», gentil «snill / vennlig / hyggelig», nuageux «overskyet / skyet», ensoleillé «solrikt / solskinn-», souffrir «å lide / å kjempe hardt / ha vondt», rejoindre «å møte / å komme tilbake til / å nå fram til».

### Alle fjernede duplikater (beholdt i liste; fjernet fra)
bonjour (core; fjernet fra vocab_list); bonsoir (core; fjernet fra vocab_list); au revoir (core; fjernet fra vocab_list); merci (core; fjernet fra vocab_list); s'il vous plaît (core; fjernet fra vocab_list); pardon (core; fjernet fra vocab_list); de rien (core; fjernet fra vocab_list); je (core; fjernet fra vocab_list); tu (core; fjernet fra vocab_list); il (core; fjernet fra vocab_list); elle (core; fjernet fra vocab_list); nous (core; fjernet fra vocab_list); vous (core; fjernet fra vocab_list); être (core; fjernet fra vocab_list); avoir (core; fjernet fra vocab_list); aller (core; fjernet fra vocab_list); venir (core; fjernet fra vocab_list); voir (core; fjernet fra vocab_list, senses); parler (core; fjernet fra vocab_list); manger (core; fjernet fra vocab_list); boire (core; fjernet fra vocab_list); lire (core; fjernet fra vocab_list); écrire (core; fjernet fra vocab_list); aimer (core; fjernet fra vocab_list); savoir (core; fjernet fra vocab_list); faire (core; fjernet fra vocab_list); habiter (core; fjernet fra vocab_list); paris (geo; fjernet fra vocab_list); café (everyday; fjernet fra vocab_list); rue (core; fjernet fra vocab_list); ville (core; fjernet fra vocab_list); quartier (core; fjernet fra vocab_list); musée (core; fjernet fra vocab_list); gare (core; fjernet fra vocab_list, travel); hôtel (everyday; fjernet fra vocab_list, travel); restaurant (everyday; fjernet fra vocab_list); bibliothèque (core; fjernet fra vocab_list); seine (geo; fjernet fra vocab_list); aujourd'hui (core; fjernet fra vocab_list); demain (core; fjernet fra vocab_list); hier (core; fjernet fra vocab_list); maintenant (core; fjernet fra vocab_list); toujours (core; fjernet fra vocab_list); jamais (core; fjernet fra vocab_list); souvent (core; fjernet fra vocab_list); livre (core; fjernet fra vocab_list); pain (food; fjernet fra vocab_list); vin (food; fjernet fra vocab_list); eau (food; fjernet fra vocab_list); fromage (food; fjernet fra vocab_list); bière (food; fjernet fra vocab_list); soleil (everyday; fjernet fra vocab_list, core); ciel (core; fjernet fra vocab_list); monde (core; fjernet fra vocab_list); homme (core; fjernet fra vocab_list); femme (core; fjernet fra vocab_list, family); temps (core; fjernet fra vocab_list); année (core; fjernet fra vocab_list); sentir (core; fjernet fra senses); entendre (core; fjernet fra senses); voiture (core; fjernet fra travel); chambre (core; fjernet fra travel); porte (core; fjernet fra travel); chemin (core; fjernet fra travel); clé (core; fjernet fra travel); lumière (core; fjernet fra senses); bruit (core; fjernet fra senses); fort (core; fjernet fra senses, body); faible (core; fjernet fra senses, body); fatigué (body; fjernet fra core); malade (core; fjernet fra body); seul (core; fjernet fra family); dormir (core; fjernet fra everyday, body); détester (core; fjernet fra family); zéro (core; fjernet fra everyday); un (core; fjernet fra everyday); deux (core; fjernet fra everyday); trois (core; fjernet fra everyday); quatre (core; fjernet fra everyday); cinq (core; fjernet fra everyday); six (core; fjernet fra everyday); sept (core; fjernet fra everyday); huit (core; fjernet fra everyday); neuf (core; fjernet fra everyday); dix (core; fjernet fra everyday); vingt (core; fjernet fra everyday); trente (core; fjernet fra everyday); cent (core; fjernet fra everyday); mille (core; fjernet fra everyday); lundi (core; fjernet fra everyday); mardi (core; fjernet fra everyday); mercredi (core; fjernet fra everyday); jeudi (core; fjernet fra everyday); vendredi (core; fjernet fra everyday); samedi (core; fjernet fra everyday); dimanche (core; fjernet fra everyday); janvier (core; fjernet fra everyday); février (core; fjernet fra everyday); mars (core; fjernet fra everyday); avril (core; fjernet fra everyday); mai (core; fjernet fra everyday); juin (core; fjernet fra everyday); juillet (core; fjernet fra everyday); août (core; fjernet fra everyday); septembre (core; fjernet fra everyday); octobre (core; fjernet fra everyday); novembre (core; fjernet fra everyday); décembre (core; fjernet fra everyday); matin (core; fjernet fra everyday); après-midi (core; fjernet fra everyday); soir (core; fjernet fra everyday); nuit (core; fjernet fra everyday, travel); enfant (core; fjernet fra family); fille (core; fjernet fra family); bébé (core; fjernet fra family); ami (core; fjernet fra family); médecin (core; fjernet fra body); pluie (everyday; fjernet fra core); neige (core; fjernet fra everyday); mer (core; fjernet fra travel); rivière (core; fjernet fra travel); forêt (core; fjernet fra travel); train (core; fjernet fra everyday, travel); bus (core; fjernet fra everyday, travel); avion (core; fjernet fra everyday, travel); bateau (core; fjernet fra travel); métro (core; fjernet fra everyday, travel); taxi (core; fjernet fra everyday, travel); chaud (core; fjernet fra senses); froid (core; fjernet fra senses); gentil (core; fjernet fra family); méchant (core; fjernet fra family); ouvert (core; fjernet fra everyday); fermé (core; fjernet fra everyday); cher (core; fjernet fra everyday); proche (core; fjernet fra family); dur (core; fjernet fra senses); langue (core; fjernet fra body); carte (everyday; fjernet fra travel); pourboire (everyday; fjernet fra travel); entrée (everyday; fjernet fra food); pharmacie (everyday; fjernet fra body); à gauche (everyday; fjernet fra travel); à droite (everyday; fjernet fra travel); tout droit (everyday; fjernet fra travel); à côté de (everyday; fjernet fra travel); en face de (everyday; fjernet fra travel); au coin de (everyday; fjernet fra travel); carrefour (everyday; fjernet fra travel); traverser (everyday; fjernet fra travel, geo); quai (everyday; fjernet fra travel); horaire (everyday; fjernet fra travel); retard (everyday; fjernet fra travel); correspondance (everyday; fjernet fra travel); tramway (everyday; fjernet fra travel); se lever (body; fjernet fra everyday); se doucher (body; fjernet fra everyday); se laver (body; fjernet fra everyday); s'habiller (body; fjernet fra everyday); petit-déjeuner (everyday; fjernet fra travel); se coucher (body; fjernet fra everyday); il fait beau (everyday; fjernet fra geo); il pleut (everyday; fjernet fra geo); il neige (everyday; fjernet fra geo); il fait chaud (everyday; fjernet fra geo); il fait froid (everyday; fjernet fra geo); nuageux (everyday; fjernet fra geo); ensoleillé (everyday; fjernet fra geo); orageux (everyday; fjernet fra geo); hôpital (everyday; fjernet fra body); réserver (everyday; fjernet fra travel); passeport (everyday; fjernet fra travel); valise (everyday; fjernet fra travel); aéroport (everyday; fjernet fra travel); vol (everyday; fjernet fra travel); billet (everyday; fjernet fra travel); office de tourisme (everyday; fjernet fra travel); carte postale (everyday; fjernet fra travel); urgence (everyday; fjernet fra body); ascenseur (everyday; fjernet fra travel); couloir (everyday; fjernet fra travel); voisin (everyday; fjernet fra family); vélo (tdf; fjernet fra travel); montagne (tdf; fjernet fra travel); départ (tdf; fjernet fra travel); arrivée (tdf; fjernet fra travel); forme (tdf; fjernet fra senses); encourager (tdf; fjernet fra family); historique (tdf; fjernet fra travel); souffrir (tdf; fjernet fra body); épuisé (tdf; fjernet fra body); mince (senses; fjernet fra body); lien (family; fjernet fra core2); complet (travel; fjernet fra core2); plage (travel; fjernet fra geo); lac (travel; fjernet fra geo); frontière (travel; fjernet fra geo); rejoindre (core2; fjernet fra geo)

SLASH: beau / belle, grand / grande, petit / petite, bon / bonne, nouveau / nouvelle, vieux / vieille, ami / amie

## Gloss-feil (rettet)

Skannet alle \`no\`-felt og bøyningsglosser med macOS' norske og franske stavekontroll (nb, fr), pluss format-sjekk (tomme glosser, manglende ledd i \`forms\`). Ord med åpenbar skrivefeil er rettet i \`no\` og i alle bøyningsformer på samme linje.

Rene skrivefeil: laksenen→laksen, nakkeen→nakken, nieçen→niesen, eclairén→eclairen, ananassen→ananasen, ansjoserene→ansjosene, aperitifen→aperitiffen, avlysingen→avlysningen, fjelleetappen→fjelletappen, gaasselever→gåselever, isbrean→isbreen, loppemarknedet→loppemarkedet, overskridet→overskredet, sammenlagsleder→sammenlagtleder, spiskummen→spisskummen, tollet→tollen, ulykkeige→ulykkelige, varmbølgen→varmebølgen, økonomiclass→økonomiklasse, øyvippa→øyevippen, jeg måtter→jeg må (devoir), jeg spurterenr→jeg spurter (sprinter), overnatten→overnattingen. \`poskortet\` (carte postale) forsvant da duplikatet ble slått sammen; riktig \`postkort\` ble stående.
\`grågd\` (grand / grande) forsvant med VOCAB_LIST-sammenslåingen; \`grand\` i core har \`grå\`.

Franske feil i bøyningsformer: les crevaisonsons→les crevaisons, nous débranchers→nous débranchons, les mécanoss→les mécanos, stridants/stridantes→stridents/stridentes. fatigué manglet gloss på formen \`adj-m\` (ville vist «undefined»): lagt til «trøtt (hann.)».

### Rettelser som er mitt skjønn (sjekk)
- drikkeboksen→**drikkeflasken** (bidon)
- girkassetten→**girskifteren** (dérailleur; girkasse ≠ bakgir)
- gjengerforholdet→**girforholdet** (braquet)
- friforutgåer→**angriper** (baroudeur: «utbryter som angriper»; gammel form var ikke et ord)
- lettingen→**take-off** (décollage)
- vegfører→**veikaptein** (capitaine de route)
- tordenvær→**stormfull / tordenaktig** (orageux er adjektiv)
- potetskinke→**potetgrateng** (gratin dauphinois)
- suppeskjeen→**suppeøsen** (louche = øse)
- opptøingen→**opptiningen** (dégel)
- eplesidervinen→**eplesideren** (cidre), epleomvendt kake→**omvendt eplekake** (tarte tatin), havarmen→**bukta** (golfe)

### Ikke rørt, men verdt et blikk
- bordure «kantvindbryteren / echelon» er sannsynligvis feil (bør være noe som «vifta» i sidevind).
- ørestykket (oreillette), setmenyen (menu), sørgetiden (deuil), depotsonen (zone de ravitaillement) er uvanlige.
- Bøyningsglosser i fortid og perfektum er bevisst enkle («jeg har forstå», «jeg forstå (fortid)»). Ikke riktig norsk, men jevnt gjennom hele ordforrådet.
- Allerede lagrede ord i ordbanken beholder gammel gloss (også feilene over).
