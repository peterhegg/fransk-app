# Belastningssimulering: tall

Laget med `npm run simulate`. Forklaring står i `tellere-og-belastning.md`.

## Oversikt: der det står etter 200 dager

### A. Ny elev, bare Dagens økt

| Kjøring | Ord i banken | Venter på repetisjon siste dag | Ventet over 30 dager | Ikke spurt om på 60 dager | Minutter per økt (snitt / topp) | Nye ord per økt | Mestret | Mistet mestring |
|---|---|---|---|---|---|---|---|---|
| 70 % riktig, øver hver dag | 1000 | 864 | 301 | 26 | 14 / 17.5 | 5 | 0 | 0 |
| 70 % riktig, hopper over hver femte dag | 800 | 682 | 266 | 33 | 14 / 17.5 | 5 | 0 | 0 |
| 80 % riktig, øver hver dag | 1000 | 822 | 283 | 47 | 12.9 / 16.5 | 5 | 0 | 0 |
| 80 % riktig, hopper over hver femte dag | 800 | 653 | 225 | 43 | 12.9 / 16.5 | 5 | 0 | 0 |
| 90 % riktig, øver hver dag | 1000 | 751 | 237 | 58 | 12 / 14 | 5 | 0 | 0 |
| 90 % riktig, hopper over hver femte dag | 800 | 582 | 188 | 52 | 12 / 13.8 | 5 | 0 | 0 |

### B. Ny elev, 80 % riktig, hopper over hver femte dag: andre måter å øve på

| Kjøring | Ord i banken | Venter på repetisjon siste dag | Ventet over 30 dager | Ikke spurt om på 60 dager | Minutter per økt (snitt / topp) | Nye ord per økt | Mestret | Mistet mestring |
|---|---|---|---|---|---|---|---|---|
| B1. Dagens økt og én runde Gloseøvelse (20 kort) hver dag | 800 | 462 | 0 | 0 | 19 / 21.8 | 5 | 8 | 39 |
| B2. Forslag: ingen nye ord når over 20 ord venter | 265 | 26 | 0 | 0 | 11.1 / 14.5 | 1.7 | 0 | 0 |
| B3. Forslag: 3 nye ord per økt | 480 | 328 | 0 | 0 | 11 / 13.5 | 3 | 0 | 0 |
| B4. Forslag: 20 kort i repetisjonen | 800 | 541 | 0 | 0 | 15.7 / 18.5 | 5 | 0 | 0 |
| B5. Forslag: feil svar flytter ordet to trinn ned, ikke helt til start | 800 | 619 | 212 | 47 | 12.9 / 16.5 | 5 | 0 | 0 |
| B6. Forslag: lengre pauser etter 32 dager (64 og 128) | 800 | 619 | 209 | 64 | 12.9 / 16.5 | 5 | 0 | 0 |
| B7. B2 + B5 + B6 sammen | 415 | 29 | 0 | 46 | 11.5 / 14.5 | 2.6 | 0 | 0 |

### C. Peters ordbank som start, bare Dagens økt, hopper over hver femte dag

| Kjøring | Ord i banken | Venter på repetisjon siste dag | Ventet over 30 dager | Ikke spurt om på 60 dager | Minutter per økt (snitt / topp) | Nye ord per økt | Mestret | Mistet mestring |
|---|---|---|---|---|---|---|---|---|
| 70 % riktig | 1194 | 1102 | 702 | 422 | 14.3 / 18.3 | 5 | 16 | 205 |
| 80 % riktig | 1194 | 1111 | 743 | 511 | 13 / 15.5 | 5 | 29 | 203 |
| 90 % riktig | 1194 | 1099 | 718 | 532 | 12.2 / 14 | 5 | 48 | 143 |
| 80 % riktig, 95 % på mestrede ord | 1194 | 1144 | 844 | 721 | 12.5 / 14.5 | 5 | 77 | 76 |

### D. Peters ordbank, forslag prøvd i simuleringen (80 % riktig, 95 % på mestrede ord, hopper over hver femte dag)

| Kjøring | Ord i banken | Venter på repetisjon siste dag | Ventet over 30 dager | Ikke spurt om på 60 dager | Minutter per økt (snitt / topp) | Nye ord per økt | Mestret | Mistet mestring |
|---|---|---|---|---|---|---|---|---|
| D0. Som i dag | 1194 | 1144 | 844 | 721 | 12.5 / 14.5 | 5 | 77 | 76 |
| D1. Ord under læring først i repetisjonen | 1194 | 1038 | 493 | 329 | 13 / 15 | 5 | 151 | 12 |
| D2. Mestrede ord hviler 30 dager | 1194 | 996 | 660 | 438 | 12.8 / 15 | 5 | 117 | 50 |
| D3. Ingen nye ord når over 20 ord venter | 394 | 325 | 171 | 52 | 9.4 / 10.8 | 0 | 43 | 123 |
| D4. 3 nye ord per økt | 874 | 828 | 574 | 514 | 10.8 / 11.8 | 3 | 88 | 80 |
| D5. 20 kort i repetisjonen | 1194 | 1098 | 706 | 452 | 15.3 / 18.5 | 5 | 43 | 140 |
| D6. D1 + D2 + D3 sammen | 434 | 181 | 0 | 146 | 10.4 / 14 | 0.3 | 167 | 0 |
| D7. D6 + feil svar to trinn ned + lengre pauser (64 og 128 dager) | 574 | 162 | 0 | 167 | 10.8 / 14.5 | 1.1 | 155 | 3 |
| D8. D7 og én runde Gloseøvelse hver dag | 774 | 143 | 0 | 142 | 17.7 / 21.3 | 2.4 | 157 | 13 |

# Detaljer: 200 dager delt i fire

## A. Ny elev, bare Dagens økt

### 70 % riktig, øver hver dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 51.8 / 140 | 51.8 | 0 | 0 % | 8 | 5 | 13.7 / 17.3 | 12 % | 245 | 0 |
| 51–100 | 258.1 / 375 | 258.1 | 0 | 0 % | 23 | 5 | 14 / 16.3 | 10 % | 495 | 0 |
| 101–150 | 495.1 / 628 | 495.1 | 0 | 0 % | 36 | 5 | 14.4 / 17.5 | 24 % | 745 | 0 |
| 151–200 | 735.2 / 864 | 735.2 | 0 | 0 % | 51 | 5 | 13.9 / 16.3 | 10 % | 995 | 0 |

Slutt: 1000 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 704, over 30 dager: 301. Ord som ikke er spurt om på 60 dager: 26. Ordlisten i appen tok slutt dag 109. Økter uten nye ord: 0.

### 70 % riktig, hopper over hver femte dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 44.3 / 114 | 44.3 | 0 | 0 % | 9 | 5 | 13.6 / 17.3 | 15 % | 200 | 0 |
| 51–100 | 205.8 / 297 | 205.8 | 0 | 0 % | 21 | 5 | 14 / 16.3 | 13 % | 400 | 0 |
| 101–150 | 396.1 / 491 | 396.1 | 0 | 0 % | 36 | 5 | 14.1 / 16.8 | 18 % | 600 | 0 |
| 151–200 | 597.3 / 687 | 597.3 | 0 | 0 % | 51 | 5 | 14.3 / 17.5 | 13 % | 800 | 0 |

Slutt: 800 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 573, over 30 dager: 266. Ord som ikke er spurt om på 60 dager: 33. Ordlisten i appen tok slutt dag 136. Økter uten nye ord: 0.

### 80 % riktig, øver hver dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 37.3 / 103 | 37.3 | 0 | 0 % | 6 | 5 | 12.3 / 14.8 | 0 % | 245 | 0 |
| 51–100 | 218.7 / 335 | 218.7 | 0 | 0 % | 20 | 5 | 13 / 15.3 | 2 % | 495 | 0 |
| 101–150 | 453 / 584 | 453 | 0 | 0 % | 34 | 5 | 13.1 / 16.5 | 2 % | 745 | 0 |
| 151–200 | 699.3 / 822 | 699.3 | 0 | 0 % | 50 | 5 | 13.1 / 14.8 | 0 % | 995 | 0 |

Slutt: 1000 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 676, over 30 dager: 283. Ord som ikke er spurt om på 60 dager: 47. Ordlisten i appen tok slutt dag 109. Økter uten nye ord: 0.

### 80 % riktig, hopper over hver femte dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 33.4 / 87 | 33.4 | 0 | 0 % | 7 | 5 | 12.5 / 14.8 | 0 % | 200 | 0 |
| 51–100 | 181.3 / 274 | 181.3 | 0 | 0 % | 20 | 5 | 13.2 / 15 | 0 % | 400 | 0 |
| 101–150 | 361.2 / 455 | 361.2 | 0 | 0 % | 35 | 5 | 12.9 / 16.5 | 3 % | 600 | 0 |
| 151–200 | 556 / 654 | 556 | 0 | 0 % | 49 | 5 | 13.1 / 15.3 | 3 % | 800 | 0 |

Slutt: 800 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 548, over 30 dager: 225. Ord som ikke er spurt om på 60 dager: 43. Ordlisten i appen tok slutt dag 136. Økter uten nye ord: 0.

### 90 % riktig, øver hver dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 23.1 / 74 | 23.1 | 0 | 0 % | 5 | 5 | 11.4 / 13.3 | 0 % | 245 | 0 |
| 51–100 | 174.3 / 278 | 174.3 | 0 | 0 % | 18 | 5 | 12.1 / 13.3 | 0 % | 495 | 0 |
| 101–150 | 391.7 / 504 | 391.7 | 0 | 0 % | 32 | 5 | 12.2 / 13.8 | 0 % | 745 | 0 |
| 151–200 | 635.5 / 751 | 635.5 | 0 | 0 % | 46 | 5 | 12.2 / 14 | 0 % | 995 | 0 |

Slutt: 1000 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 608, over 30 dager: 237. Ord som ikke er spurt om på 60 dager: 58. Ordlisten i appen tok slutt dag 109. Økter uten nye ord: 0.

### 90 % riktig, hopper over hver femte dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 19.4 / 55 | 19.4 | 0 | 0 % | 5 | 5 | 11.5 / 13 | 0 % | 200 | 0 |
| 51–100 | 136.9 / 223 | 136.9 | 0 | 0 % | 17 | 5 | 12.1 / 13.8 | 0 % | 400 | 0 |
| 101–150 | 314.8 / 401 | 314.8 | 0 | 0 % | 31 | 5 | 12.1 / 12.8 | 0 % | 600 | 0 |
| 151–200 | 507.4 / 590 | 507.4 | 0 | 0 % | 45 | 5 | 12.3 / 13.5 | 0 % | 800 | 0 |

Slutt: 800 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 488, over 30 dager: 188. Ord som ikke er spurt om på 60 dager: 52. Ordlisten i appen tok slutt dag 136. Økter uten nye ord: 0.

## B. Ny elev, 80 % riktig, hopper over hver femte dag: andre måter å øve på

### B1. Dagens økt og én runde Gloseøvelse (20 kort) hver dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 12.7 / 44 | 12.6 | 0.1 | 0 % | 2 | 5 | 18.1 / 21.3 | 93 % | 200 | 2 |
| 51–100 | 77.8 / 153 | 76.1 | 1.7 | 5 % | 9 | 5 | 19.3 / 21.8 | 100 % | 400 | 4 |
| 101–150 | 231.1 / 298 | 227 | 4.1 | 14 % | 20 | 5 | 19.1 / 21.3 | 100 % | 600 | 6 |
| 151–200 | 384.8 / 486 | 379.8 | 4.9 | 7 % | 28 | 5 | 19.3 / 21.8 | 100 % | 800 | 8 |

Slutt: 800 ord, 8 mestret. Ord under læring som har ventet over 7 dager: 304, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 0. Ordlisten i appen tok slutt dag 136. Økter uten nye ord: 0.

### B2. Forslag: ingen nye ord når over 20 ord venter

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 16.3 / 39 | 16.3 | 0 | 0 % | 2 | 3.6 | 11.8 / 14.5 | 0 % | 145 | 0 |
| 51–100 | 24.9 / 44 | 24.9 | 0 | 0 % | 2 | 1.8 | 11.2 / 14.5 | 0 % | 215 | 0 |
| 101–150 | 33.5 / 61 | 33.5 | 0 | 0 % | 3 | 0.8 | 10.7 / 14.3 | 0 % | 245 | 0 |
| 151–200 | 29.9 / 56 | 29.9 | 0 | 0 % | 3 | 0.5 | 10.4 / 13.5 | 0 % | 265 | 0 |

Slutt: 265 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 0, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 0. Ordlisten i appen tok slutt dag –. Økter uten nye ord: 107.

### B3. Forslag: 3 nye ord per økt

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 7.8 / 26 | 7.8 | 0 | 0 % | 2 | 3 | 9.9 / 12 | 0 % | 120 | 0 |
| 51–100 | 66.2 / 117 | 66.2 | 0 | 0 % | 10 | 3 | 11.4 / 13.5 | 0 % | 240 | 0 |
| 101–150 | 172.4 / 234 | 172.4 | 0 | 0 % | 19 | 3 | 11.5 / 13.3 | 0 % | 360 | 0 |
| 151–200 | 281.5 / 335 | 281.5 | 0 | 0 % | 29 | 3 | 11.4 / 12.8 | 0 % | 480 | 0 |

Slutt: 480 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 243, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 0. Ordlisten i appen tok slutt dag –. Økter uten nye ord: 0.

### B4. Forslag: 20 kort i repetisjonen

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 16.1 / 49 | 16.1 | 0 | 0 % | 2 | 5 | 13.8 / 17.5 | 38 % | 200 | 0 |
| 51–100 | 96.8 / 179 | 96.8 | 0 | 0 % | 8 | 5 | 16.1 / 17.8 | 95 % | 400 | 0 |
| 101–150 | 273.8 / 367 | 273.8 | 0 | 0 % | 17 | 5 | 16.5 / 18.5 | 98 % | 600 | 0 |
| 151–200 | 460.4 / 541 | 460.4 | 0 | 0 % | 26 | 5 | 16.3 / 18.3 | 93 % | 800 | 0 |

Slutt: 800 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 379, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 0. Ordlisten i appen tok slutt dag 136. Økter uten nye ord: 0.

### B5. Forslag: feil svar flytter ordet to trinn ned, ikke helt til start

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 30.9 / 83 | 30.9 | 0 | 0 % | 6 | 5 | 12.5 / 14.5 | 0 % | 200 | 0 |
| 51–100 | 168.1 / 244 | 168.1 | 0 | 0 % | 19 | 5 | 13.3 / 15 | 0 % | 400 | 0 |
| 101–150 | 343.1 / 440 | 343.1 | 0 | 0 % | 33 | 5 | 12.9 / 16.5 | 3 % | 600 | 0 |
| 151–200 | 532.5 / 619 | 532.5 | 0 | 0 % | 48 | 5 | 13.1 / 15.3 | 3 % | 800 | 0 |

Slutt: 800 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 513, over 30 dager: 212. Ord som ikke er spurt om på 60 dager: 47. Ordlisten i appen tok slutt dag 136. Økter uten nye ord: 0.

### B6. Forslag: lengre pauser etter 32 dager (64 og 128)

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 33.2 / 86 | 33.2 | 0 | 0 % | 7 | 5 | 12.5 / 14.8 | 0 % | 200 | 0 |
| 51–100 | 177.5 / 267 | 177.5 | 0 | 0 % | 20 | 5 | 13.2 / 15 | 0 % | 400 | 0 |
| 101–150 | 343.2 / 433 | 343.2 | 0 | 0 % | 34 | 5 | 12.9 / 16.5 | 3 % | 600 | 0 |
| 151–200 | 526.2 / 619 | 526.2 | 0 | 0 % | 48 | 5 | 13.1 / 15.3 | 3 % | 800 | 0 |

Slutt: 800 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 516, over 30 dager: 209. Ord som ikke er spurt om på 60 dager: 64. Ordlisten i appen tok slutt dag 136. Økter uten nye ord: 0.

### B7. B2 + B5 + B6 sammen

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 13.1 / 30 | 13.1 | 0 | 0 % | 2 | 4.1 | 11.8 / 14.5 | 0 % | 165 | 0 |
| 51–100 | 21.7 / 42 | 21.7 | 0 | 0 % | 2 | 2.4 | 11.6 / 14.3 | 0 % | 260 | 0 |
| 101–150 | 22.5 / 39 | 22.5 | 0 | 0 % | 2 | 2 | 11.3 / 14.3 | 0 % | 340 | 0 |
| 151–200 | 23.7 / 41 | 23.7 | 0 | 0 % | 2 | 1.9 | 11.2 / 14.3 | 0 % | 415 | 0 |

Slutt: 415 ord, 0 mestret. Ord under læring som har ventet over 7 dager: 0, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 46. Ordlisten i appen tok slutt dag –. Økter uten nye ord: 77.

## C. Peters ordbank som start, bare Dagens økt, hopper over hver femte dag

### 70 % riktig

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 422.1 / 501 | 356.2 | 65.9 | 94 % | 50 | 5 | 14.3 / 17 | 18 % | 594 | 18 |
| 51–100 | 621.2 / 722 | 604.6 | 16.5 | 15 % | 67 | 5 | 14.3 / 16.3 | 33 % | 794 | 19 |
| 101–150 | 823.3 / 913 | 807.9 | 15.3 | 32 % | 80 | 5 | 14.2 / 17.3 | 10 % | 994 | 17 |
| 151–200 | 1020 / 1108 | 1006.4 | 13.6 | 26 % | 100 | 5 | 14.6 / 18.3 | 30 % | 1194 | 16 |

Slutt: 1194 ord, 16 mestret. Ord under læring som har ventet over 7 dager: 999, over 30 dager: 702. Ord som ikke er spurt om på 60 dager: 422. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

### 80 % riktig

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 427.3 / 519 | 343 | 84.4 | 98 % | 53 | 5 | 13 / 14.3 | 0 % | 594 | 59 |
| 51–100 | 623.4 / 721 | 588 | 35.4 | 71 % | 97 | 5 | 13 / 15.5 | 3 % | 794 | 31 |
| 101–150 | 818.9 / 916 | 785.1 | 33.8 | 38 % | 98 | 5 | 13.1 / 14.3 | 0 % | 994 | 41 |
| 151–200 | 1007.3 / 1111 | 977.6 | 29.7 | 48 % | 109 | 5 | 13 / 14.8 | 0 % | 1194 | 29 |

Slutt: 1194 ord, 29 mestret. Ord under læring som har ventet over 7 dager: 996, over 30 dager: 743. Ord som ikke er spurt om på 60 dager: 511. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

### 90 % riktig

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 439.9 / 535 | 329.3 | 110.6 | 98 % | 52 | 5 | 12.1 / 13 | 0 % | 594 | 111 |
| 51–100 | 632.1 / 720 | 545.1 | 87 | 100 % | 102 | 5 | 12.2 / 13.3 | 0 % | 794 | 75 |
| 101–150 | 823 / 914 | 769.8 | 53.2 | 96 % | 150 | 5 | 12.2 / 14 | 0 % | 994 | 50 |
| 151–200 | 1010.5 / 1099 | 966 | 44.5 | 48 % | 166 | 5 | 12.2 / 13.5 | 0 % | 1194 | 48 |

Slutt: 1194 ord, 48 mestret. Ord under læring som har ventet over 7 dager: 980, over 30 dager: 718. Ord som ikke er spurt om på 60 dager: 532. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

### 80 % riktig, 95 % på mestrede ord

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 447.9 / 548 | 337.9 | 109.9 | 98 % | 53 | 5 | 12.5 / 14.5 | 0 % | 594 | 114 |
| 51–100 | 650 / 741 | 550.2 | 99.8 | 100 % | 103 | 5 | 12.5 / 14 | 0 % | 794 | 102 |
| 101–150 | 846.7 / 941 | 756.3 | 90.5 | 100 % | 153 | 5 | 12.6 / 14 | 0 % | 994 | 89 |
| 151–200 | 1043.7 / 1144 | 969.6 | 74.2 | 100 % | 203 | 5 | 12.5 / 14.3 | 0 % | 1194 | 77 |

Slutt: 1194 ord, 77 mestret. Ord under læring som har ventet over 7 dager: 1021, over 30 dager: 844. Ord som ikke er spurt om på 60 dager: 721. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

## D. Peters ordbank, forslag prøvd i simuleringen (80 % riktig, 95 % på mestrede ord, hopper over hver femte dag)

### D0. Som i dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 447.9 / 548 | 337.9 | 109.9 | 98 % | 53 | 5 | 12.5 / 14.5 | 0 % | 594 | 114 |
| 51–100 | 650 / 741 | 550.2 | 99.8 | 100 % | 103 | 5 | 12.5 / 14 | 0 % | 794 | 102 |
| 101–150 | 846.7 / 941 | 756.3 | 90.5 | 100 % | 153 | 5 | 12.6 / 14 | 0 % | 994 | 89 |
| 151–200 | 1043.7 / 1144 | 969.6 | 74.2 | 100 % | 203 | 5 | 12.5 / 14.3 | 0 % | 1194 | 77 |

Slutt: 1194 ord, 77 mestret. Ord under læring som har ventet over 7 dager: 1021, over 30 dager: 844. Ord som ikke er spurt om på 60 dager: 721. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

### D1. Ord under læring først i repetisjonen

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 425 / 508 | 293.6 | 131.4 | 0 % | 30 | 5 | 13.1 / 14.3 | 0 % | 594 | 139 |
| 51–100 | 604.4 / 685 | 461.6 | 142.7 | 0 % | 42 | 5 | 13 / 14.5 | 0 % | 794 | 146 |
| 101–150 | 779.1 / 867 | 630.7 | 148.4 | 0 % | 56 | 5 | 13 / 15 | 0 % | 994 | 151 |
| 151–200 | 967.8 / 1049 | 816.5 | 151.2 | 0 % | 70 | 5 | 13.1 / 14.8 | 0 % | 1194 | 151 |

Slutt: 1194 ord, 151 mestret. Ord under læring som har ventet over 7 dager: 797, over 30 dager: 493. Ord som ikke er spurt om på 60 dager: 329. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

### D2. Mestrede ord hviler 30 dager

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 345.1 / 427 | 325.2 | 20 | 56 % | 48 | 5 | 12.8 / 14.5 | 0 % | 594 | 125 |
| 51–100 | 510.7 / 617 | 503.9 | 6.8 | 43 % | 67 | 5 | 12.7 / 14.5 | 0 % | 794 | 123 |
| 101–150 | 709.4 / 790 | 703.6 | 5.8 | 46 % | 85 | 5 | 12.8 / 15 | 0 % | 994 | 120 |
| 151–200 | 901.9 / 996 | 895.7 | 6.2 | 47 % | 107 | 5 | 12.8 / 14.8 | 0 % | 1194 | 117 |

Slutt: 1194 ord, 117 mestret. Ord under læring som har ventet over 7 dager: 908, over 30 dager: 660. Ord som ikke er spurt om på 60 dager: 438. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

### D3. Ingen nye ord når over 20 ord venter

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 344.4 / 359 | 259.8 | 84.6 | 98 % | 51 | 0 | 9.3 / 10.5 | 0 % | 394 | 100 |
| 51–100 | 353.2 / 361 | 294.8 | 58.4 | 100 % | 101 | 0 | 9.2 / 10 | 0 % | 394 | 71 |
| 101–150 | 347 / 354 | 320.4 | 26.6 | 95 % | 150 | 0 | 9.3 / 10.5 | 0 % | 394 | 35 |
| 151–200 | 337.9 / 359 | 324.2 | 13.7 | 66 % | 176 | 0 | 9.6 / 10.8 | 0 % | 394 | 43 |

Slutt: 394 ord, 43 mestret. Ord under læring som har ventet over 7 dager: 289, over 30 dager: 171. Ord som ikke er spurt om på 60 dager: 52. Ordlisten i appen tok slutt dag –. Økter uten nye ord: 160.

### D4. 3 nye ord per økt

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 409.1 / 474 | 299.1 | 110 | 98 % | 53 | 3 | 10.7 / 11.8 | 0 % | 514 | 120 |
| 51–100 | 523 / 577 | 423.8 | 99.2 | 100 % | 103 | 3 | 10.7 / 11.8 | 0 % | 634 | 103 |
| 101–150 | 644.4 / 701 | 558.6 | 85.9 | 100 % | 153 | 3 | 10.7 / 11.8 | 0 % | 754 | 92 |
| 151–200 | 768.2 / 829 | 687.6 | 80.6 | 100 % | 201 | 3 | 10.8 / 11.5 | 0 % | 874 | 88 |

Slutt: 874 ord, 88 mestret. Ord under læring som har ventet over 7 dager: 710, over 30 dager: 574. Ord som ikke er spurt om på 60 dager: 514. Ordlisten i appen tok slutt dag 112. Økter uten nye ord: 0.

### D5. 20 kort i repetisjonen

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 438.3 / 534 | 329 | 109.3 | 98 % | 51 | 5 | 15.1 / 16.3 | 40 % | 594 | 111 |
| 51–100 | 634.7 / 729 | 554.5 | 80.2 | 100 % | 101 | 5 | 15.3 / 16.8 | 57 % | 794 | 71 |
| 101–150 | 828.5 / 926 | 779.3 | 49.2 | 89 % | 149 | 5 | 15.1 / 16.5 | 43 % | 994 | 53 |
| 151–200 | 1010.1 / 1098 | 968.1 | 41.9 | 68 % | 152 | 5 | 15.7 / 18.5 | 75 % | 1194 | 43 |

Slutt: 1194 ord, 43 mestret. Ord under læring som har ventet over 7 dager: 970, over 30 dager: 706. Ord som ikke er spurt om på 60 dager: 452. Ordlisten i appen tok slutt dag 68. Økter uten nye ord: 0.

### D6. D1 + D2 + D3 sammen

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 300.7 / 356 | 173.5 | 127.2 | 0 % | 13 | 0 | 10.2 / 11.8 | 0 % | 394 | 147 |
| 51–100 | 217 / 257 | 71.7 | 145.3 | 0 % | 9 | 0 | 10.4 / 12 | 0 % | 394 | 157 |
| 101–150 | 181.4 / 206 | 29 | 152.4 | 0 % | 2 | 0.5 | 10.4 / 12.8 | 0 % | 414 | 160 |
| 151–200 | 184.5 / 209 | 30.9 | 153.5 | 0 % | 2 | 0.5 | 10.5 / 14 | 0 % | 434 | 167 |

Slutt: 434 ord, 167 mestret. Ord under læring som har ventet over 7 dager: 0, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 146. Ordlisten i appen tok slutt dag –. Økter uten nye ord: 152.

### D7. D6 + feil svar to trinn ned + lengre pauser (64 og 128 dager)

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 290 / 355 | 162.8 | 127.2 | 0 % | 13 | 0 | 10.1 / 11.5 | 0 % | 394 | 138 |
| 51–100 | 177.3 / 228 | 42.4 | 135 | 0 % | 7 | 0.9 | 10.7 / 13.8 | 0 % | 429 | 150 |
| 101–150 | 156.9 / 178 | 23.3 | 133.6 | 1 % | 2 | 1.8 | 11.4 / 14.5 | 0 % | 499 | 153 |
| 151–200 | 166.1 / 184 | 23.9 | 142.1 | 0 % | 3 | 1.9 | 11.2 / 14.5 | 0 % | 574 | 155 |

Slutt: 574 ord, 155 mestret. Ord under læring som har ventet over 7 dager: 0, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 167. Ordlisten i appen tok slutt dag –. Økter uten nye ord: 124.

### D8. D7 og én runde Gloseøvelse hver dag

| Dager | Forfalt per dag (snitt / topp) | …under læring | …mestret | Mestrede ord i repetisjonen | Eldste ventende ord (dager) | Nye ord per økt | Minutter per økt (snitt / topp) | Økter over 15 min | Ord i banken | Mestret |
|---|---|---|---|---|---|---|---|---|---|---|
| 1–50 | 193.6 / 317 | 83.2 | 110.4 | 0 % | 10 | 0.9 | 17 / 20.3 | 98 % | 429 | 140 |
| 51–100 | 117.4 / 141 | 21.5 | 96 | 1 % | 2 | 3.1 | 18 / 20.3 | 98 % | 554 | 151 |
| 101–150 | 134 / 160 | 21.9 | 112.1 | 1 % | 2 | 2.9 | 18.1 / 20.5 | 98 % | 669 | 157 |
| 151–200 | 143.7 / 166 | 23 | 120.8 | 1 % | 2 | 2.6 | 17.9 / 21.3 | 100 % | 774 | 157 |

Slutt: 774 ord, 157 mestret. Ord under læring som har ventet over 7 dager: 0, over 30 dager: 0. Ord som ikke er spurt om på 60 dager: 142. Ordlisten i appen tok slutt dag 149. Økter uten nye ord: 84.
