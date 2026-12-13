# Sluttkontroll Ordforråd (2026-12-13)

## Nytt for deg
- **Ordbanken:** søkefelt (fransk/tysk eller norsk), «Velg flere» → «Flytt til …» med «Angre», større knapper, «Lagre kategori» står alltid synlig. Rediger avviser dublett.
- **Gloser:** ordene du bommet på listes til slutt, Enter går videre, fire alternativer også på små nivåer. Feil ord kommer igjen sist i runden (fra grunnmur).
- **Flervalg:** alternativene blir stående med ✓/✗, lyd også i omvendt retning, knappen står fast nederst. Feil ord kommer igjen (fra grunnmur).
- **Dagens gloser:** nytt utseende, se under.
- **Ordkort (Hjem og Ordbanken):** knapper minst 44 px.

## Dagens gloser: synlige endringer
1. Prikkene er borte, også de grønne/røde i testdelene.
2. «Tilbake» spør før du går ut når du har svart.
3. Lyd/vibrasjon ved svar også i avskrivingen.
4. Framdriftslinja teller ikke lenger ett kort for mye etter svar.
5. Fast knapp nederst, samme svarbokser som andre øvelser.

Tomt felt + Enter flytter til det andre feltet **som før** (rettet i 2f3f310).

**Uendret:** kortrekkefølge, antall runder, poeng og to skrivefelt. Testene bekrefter runder, skrivefelt og Enter. Rekkefølge og poeng har ingen egen test; koden for dem (App.jsx) er ikke endret av denne pakken.

## Prøvd
375×812 i innebygd nettleser, fr og de-CH, lys og mørk, liten bank (1 og 8 oppdiktede ord), tom bank og din bank (276 ord; fila har én dublett). 646 tester, lint 0 feil (9 gamle advarsler), bygg ok.

## Ikke prøvd
Ekte telefon, skjermtastatur, vibrasjon, faktisk lyd. Ikke alle kombinasjoner av språk × tema på alle skjermer. Kontrast er vurdert med øyet, ikke målt.

## Sjekkliste §7
1. Lett å bruke: ja, hovedknapp på fast plass, treffflater 44 px.
2. Læringsbytte: gjenkjenning (Flervalg), skriving (Gloser, Dagens).
3. Tilbakemelding: farge, ikon, lyd/vibrasjon, fasit; feil ord kommer igjen.
4. Framdrift og resultat: ja.
5. Tekst: kort, norsk, språknavn fra språkfilen.
6. Lys/mørk: sett, se skjermbilder.
7. Fransk/tysk: samme oppsett, tester grønne.
8. Trykk-for-lyd og lydskrift: ja.
9. Tester, lint, bygg grønne; ingen lagringsnøkler endret.
10. Forslag: sperre «Lagre» ved tomt ord.
11. Brukervennlighet: se `brukervennlighet-ordforrad.md`.

## Funn (ikke rettet)
- «Rediger» lar deg lagre et tomt ord (mitt område, liten fiks).
- Tom-bank-teksten sier «Dagens øvelse – glose», kortet heter «Dagens fem gloser» (App.jsx og flere skjermer, utenfor mitt område).

## Skjermbilder
`skjermbilder/ordforrad-*.jpg` (oppdiktede ord): Dagens og Flervalg før/etter; Ordbanken, Velg flere, resultat i Gloser og ordkort (de-CH) etter.
