# Brukervennlighet: Ordforråd

REGLER §7 punkt 11. Testet i innebygd nettleser, 375×812, mørkt tema, Peters ordliste (277 linjer). Ingen kodeendring.

Ikke testet: ekte telefon, ekte skjermtastatur, ekte berøringsgester, mikrofon.

## Ordbanken

### 1. Finne et ord (størst gevinst)
- **I dag:** 24 seksjoner, lukket: ca. 3 skjermer. Tour de France er nr. 22 (ca. 2 skjermer ned). Alt åpent: ca. 22 000 px (ca. 36 skjermer). I Ordbanken krever ett bestemt ord at Peter husker kategorien, åpner den og blar. Hjem har allerede søk (ord eller tema) som åpner ordkortet, men Ordbanken har det ikke.
- **Bedre:** samme søkefelt øverst i Ordbanken. Billig tillegg: senest brukte kategorier (TdF) øverst.
- **Verdi:** høy. Søk i Ordbanken er ny funksjon der, **trenger Peters ja**. Ikke bygd.

### 2. Flytte ord til annen kategori
- **I dag:** Banken → Ordbanken → åpne kategori → bla → trykk ord → «Endre» → bla i arket → velg kategori → bla → «Lagre kategori». Ca. 7 trykk + 3 runder blaing per ord. 23 ord = ca. 160 trykk. Arket vokser til 1034 px, «Lagre kategori» ligger under skjermkanten.
- **Bedre:**
  1. Trykk på kategori lagrer med en gang (vis «Angre»). Fjerner «Lagre kategori» og blaingen til den.
  2. «Velg flere» (eller langt trykk) → kryss av ord → «Flytt til …» i ark nederst.
- **Verdi:** høy. (1) er liten. (2) er ny funksjon, **trenger Peters ja**.

### 3. Dra et ord til en kategori
- **I dag:** ikke mulig.
- **Vurdering:** frarådes som hovedmåte. Lang liste, dra kolliderer med blaing, krever autoblaing, og tommelen dekker målet. «Velg flere» + «Flytt til» er raskere og sikrere. Dra kan eventuelt komme i tillegg senere.
- Dra for å endre rekkefølge på kategorier: ingen rekkefølge kan endres i dag, ikke savnet i testen.

### 4. Treffflater
| Element | I dag | Forslag |
|---|---|---|
| Kategoribrikker i ordkortet (28 stk) | 28 px høye | minst 44 px |
| «Endre» i ordkortet | 57×28 | minst 44 høy |
| «Endre» i Kategorier-arket | 52×28 | minst 44 høy |
| «✕» (slett kategori) | 31×30, tett ved «Endre» | 44×44, mer luft |

Hovedskjermen i Ordbanken har ingen knapper under 44 px. «✕» ber om bekreftelse når kategorien har ord.

**Verdi:** middels til høy, liten jobb, endrer ikke virkemåten.

### 5. Tilbake-knappen på Android
- **I dag:** tilbake mens ordkort (eller Kategorier-arket, lest av koden) er åpent går helt ut av Ordbanken. Alle kategorier lukkes, ulagrede endringer forsvinner.
- **Bedre:** tilbake lukker bare arket. Husk åpne kategorier og blaposisjon.
- **Verdi:** høy, liten jobb. Feil, ikke ny funksjon. Berører `App.jsx` (delt fil, MIDT først).

## Øvelsene

### 6. Flervalg og Gloser med valg
- **I dag:** 3 trykk per spørsmål (svar → «Sjekk svar» → «Neste»), ca. 60 trykk for 20. «Sjekk svar» og «Neste» flytter seg (y≈597 → 652).
- **Bedre:** fast knapperad nederst, så tommelen står i ro. Valgfritt: trykk på svar sjekker med en gang (2 trykk).
- **Verdi:** fast plass middels; direkte sjekk høy, men **LÆRINGSMÅTE: trenger Peters ja** (mister sjansen til å ombestemme seg).

### 7. Gloser med skriving
- **I dag:** Enter sender svaret. Knappen flytter seg mellom tilstandene (586 → 641 → 727). Etter svar mister skjermen fokus, så Enter går ikke videre (bare relevant med fysisk tastatur).
- **Bedre:** fast knapperad nederst; fokus på «Neste» etter svar. Sjekk på ekte telefon at tastaturet ikke dekker «Sjekk svar».
- **Verdi:** lav til middels.

### 8. Dagens gloser, avskriving (lest av koden)
- **I dag:** to felt. Enter i første felt gjør ingenting før det andre er fylt ut, så Peter må trykke i felt 2. 25 kort = 25 unødige trykk.
- **Bedre:** Enter hopper til det andre feltet når det er tomt (tastaturtasten viser «Neste»).
- **Verdi:** middels, liten jobb. Øvelsen er beskyttet, **trenger Peters ja**.

### 9. Starte øvelse fra Øv
- **I dag:** nivåkortene ligger i en sidelengs rad. «Gloseøvelse» ligger utenfor skjermen (x≈367), krever sveip. Dagens gloser står ikke i raden.
- **Bedre:** vis begge øvelseskortene uten sveip (to i bredden under nivåene).
- **Verdi:** middels. Delt skjerm (grunnmur).

## Forslått rekkefølge
1. Tilbake lukker bare arket (5).
2. Treffflater (4).
3. Kategori lagres ved trykk (2.1).
4. Krever Peters ja: søk i Ordbanken (1), «Velg flere» (2.2), Enter til neste felt (8), direkte sjekk (6).
