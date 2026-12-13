# Kartlegging: Ordforråd (fase 0)

Dato: 2026-12-13. Kun lesing, ingen kodeendringer. Testet i innebygd nettleser (375×812) med falske ord. Ingen mikrofon, ingen ekte AI-kall. `npm test`: 376/376.

Merket **(sett)** = sett i nettleseren eller kjørt. Resten er lest ut av koden.

## 0. Skjermer og filer

| Funksjon | Skjerm | Delt med Grammatikk |
|---|---|---|
| Dagens gloser (hjem) | `components/DagensExerciseScreen.jsx` + `App.jsx` | Ja (Daglig grammatikk) |
| Gloser `glose`, nivåene `glose-tier-*` | `components/QuizExerciseScreen.jsx` + `App.jsx` | Ja (Grammatikkøvelse) |
| Flervalg `flervalg` | `components/MultipleChoiceOnlyScreen.jsx` | Ja (Grammatikkflervalg) |
| Ordbank | `screens/BankScreen.jsx`, `screens/WordsScreen.jsx`, `components/WordDetailModal.jsx` | Banken + modal ja |
| Gruppevalg / teller | `components/GroupPicker.jsx` (Øv), `components/OrdmesterTeller.jsx` (Hjem) | GroupPicker ja |

Nivåene er ikke egne skjermer: de er Gloser med filtrert ordutvalg. Dagens gloser er ikke i Øv-raden, den startes fra Hjem.

## 1. Feil funnet (bør rettes først)

| # | Alvor | Feil | Hvor |
|---|---|---|---|
| F1 | Høy | Feil svar regnes som «nesten riktig»: avstand ≤ 2 er alltid «close». `il`→`tu`, `le`→`la`, `rot`→`toit`, `sur`→`sous` **(kjørt)**. Gjelder også feil valg i svarknappene i Gloser: ordet legges ikke tilbake i køen. | `utils.jsx` `checkQuizAnswer` (delt) |
| F2 | Høy | «Close» flytter ordet opp i repetisjonsnivå (lenger til neste gang) i Gloser og Dagens gloser. `applyAnswerToWord` gjør ikke det. | `App.jsx` `submitGlose`/`submitDagens` |
| F3 | Høy | Lys modus: kortet ved feil svar (med lærerfigur) har mørk gradient. Tekst nesten uleselig **(sett)**. | Quiz- og DagensExerciseScreen |
| F4 | Høy | Tomt nivå på Øv-fanen: trykk gjør ingenting. Meldingen finnes bare på Hjem og sier feil ting («Alle ord er mestret!»). Samme for tom ordbank. | `App.jsx`, `HomeScreen.jsx`, `OvelserScreen.jsx` |
| F5 | Høy | Ordbank: nytt navn på en innebygd kategori → ordene forsvinner fra lista (navnet lagres ikke). Ingen data slettes. | `WordsScreen.jsx` `confirmRename` |
| F6 | Middels | Slett kategori: ord med innebygd kategori hopper tilbake dit («Andre ord» tolkes som tom). Ingen bekreftelse. | `WordsScreen.jsx` / `getCatForWord` |
| F7 | Middels | De-CH: `stripParticles` fjerner fransk `de ` (treffer tysk hankjønn), men ikke `di`, `s`, `das`. Samme type svar vurderes ulikt per kjønn. | `utils.jsx` |
| F8 | Middels | Gloser slutter rett til Hjem. Ingen resultatskjerm, selv om svarene telles. | `App.jsx` `nextGlose` |
| F9 | Middels | «MESTRET»-overlegget: mørk bakgrunn + `var(--text)` → mørk tekst på mørkt i lys modus. | Quiz/Dagens |
| F10 | Middels | Øv-kort for nivåene: smale, tittelen klippes («Øv: Kjennskap – Bekjent») **(sett)**. | `design-system.css` / `exercises.jsx` |
| F11 | Lav | Nivå med bare ett ord: første kort har ett svaralternativ. Flervalg med 1–3 ord har for få. | `getQuizOptions`, `startGloseTier` |
| F12 | Lav | Flervalg blander forfalte og ikke-forfalte ord etter sortering, så repetisjonsplanen ignoreres. Endrer utvalg: **LÆRINGSMÅTE: needs Peter's yes**. | `MultipleChoiceOnlyScreen.jsx` (køen) |

## 2. Sjekkliste per funksjon

### Dagens gloser (3 faser)
1. **Lett:** ja. Ett trykk fra Hjem. Fase 0 har to felt; «Sjekk» er grå til begge er fylt, uten forklaring. «Hopp over» er liten og svak.
2. **Læring:** god: skrive av (fase 0, **vernet**), så gjenkjenne, så produsere. 5 ord × `exerciseRounds` (5) = 25 kort før test.
3. **Tilbakemelding:** grønn/rød + tekst. Fase 0: feil vises som `svar → fasit`, uten ✗. Fase 1/2: ✗ mangler, ingen lyd/vibrasjon/risting. Feil ord kommer igjen etter 3 kort.
4. **Telling:** fremdriftslinje + prikker. Riktig/galt telles, vises aldri. Sluttskjerm = ordliste. Rett = +1 poeng, feil = −2.
5. **Tekst:** «Del 1 — gjenkjenning (fr → no)», «Øv på stavingen», «Skriv ordet…» (sier ikke språk). Forslag: «Skriv ordet og betydningen», «Hva betyr det?», «Skriv på {språk}».
6. **Lys/mørk:** fase 0 OK begge **(sett)**. Se F3, F9.
7. **Språk:** «Fransk», «Skriv på fransk:», «(fr → no)» hardkodet, vises i de-CH.
8. **Lyd:** knapper finnes på kortet, ikke på sluttlista.
10. **Ordbank:** nye ord fra liste/AI, lagres i banken, fase 2 fylles med bankord.

### Gloser (inkl. tre nivåer)
1. **Lett:** ja. Valg må bekreftes med «Bekreft svar» (to trykk). Enter går ikke til neste.
2. **Læring:** god: begge retninger, blanding av valg og skriving (maks 6 valg per runde), 20 ord vektet mot svake.
3. **Tilbakemelding:** ✓ / ~ / ved feil ingen ✗. «Få tilbakemelding» (AI) bra. Ingen lyd/vibrasjon. Konfetti/fyrverkeri ved nytt nivå.
4. **Telling:** linje + prikker (maks 20). Ingen resultat (F8).
5. **Tekst:** «Repetisjon · niv. 1» gir lite. «Gloseøvelse», «Neste ord →», «Ferdig!».
6. **Lys/mørk:** F3, F9. «Nesten»-boksen bruker beige rgba, nær usynlig i lys. Nivånavn i poengmerket har kontrast 2,1–2,9 i lys **(sett/regnet)**.
7. **Språk:** «Oversett til fransk», «(norsk → fransk)» i AI-prompten. «Excellent!» og trikolor-fyrverkeri i de-CH.
8. **Lyd:** ikke på fremmedord i svarknappene.
10. **Ordbank:** ja, kun banken. Respekterer gruppevalg (også nivåene).

### Flervalg
1. **Lett:** ja. Store knapper. Bekreft-steg.
2. **Læring:** kun gjenkjenning, inntil 10 ord i begge retninger. Distraktorer etter lengde, ikke tema.
3. **Tilbakemelding:** ✓ / ✗ + fasit. Ved feil: ingen lydknapper, knappene forsvinner i stedet for å farges. Ord kommer ikke igjen.
4. **Telling:** linje + prikker + resultatskjerm (best av de fire). +0,25 / −2: åtte riktige henter inn én feil (endring = **LÆRINGSMÅTE: needs Peter's yes**). «Tilbake til hjem» går egentlig dit du kom fra.
5. **Tekst:** «Velg riktig svar, 0,25 pt/rett» → «Velg riktig ord». «Flervalg · …» gjentar tittelen. Norsk → fremmed mangler oppgavetekst.
6. **Lys/mørk:** lys OK **(sett)**.
7. **Språk:** «Fransk → Norsk» / «Norsk → Fransk» hardkodet.
8. **Lyd:** ikke på alternativene.
10. **Ordbank:** ja.

### Ordbank (Banken, Ordbanken, ord-modal)
1. **Lett:** Banken → Ordbanken er to nivåer. Ingen søk. Kategorier lukket ved start. Nivåfiltrene tar tre linjer. «Kopier» og «Nullstill» ligger fast nederst og tar ca. 1/5 av skjermen **(sett)**; «Nullstill» har bekreftelse.
2. **Læring:** oppslag. Ingen øving herfra.
3. **Tilbakemelding:** import viser antall. «Legg til» av et ord som finnes gjør ingenting uten beskjed.
4. **Telling:** antall per nivå og kategori, poeng per ord. Bra.
5. **Tekst:** «pts» → «poeng». Importforklaringen er teknisk. Grønn ✓ foran alle ord, også «ikke lært» (misvisende).
6. **Lys/mørk:** grunnleggende OK begge **(sett)**. Harde beige rgba-rammer/flater er svake i lys (også sporet i OrdmesterTeller). 10 px grå tekst er tung å lese.
7. **Språk:** «Fransk ord *», «Fransk», «fr-stavemåter», eksemplene `bonjour`/`bånsjur` vises i de-CH **(sett)**.
8. **Lyd/dysleksi:** lyd bare i modalen (36 px knapp). Skrift 10–12 px mange steder.
10. **Data:** import/eksport/redigering finnes. F5, F6.

## 3. Felles for flere funksjoner (til `grunnmur` / hovedøkt)

1. Én ramme: topp, tynn linje, oppgavetekst, svarfelt, rett/feil-boks, Neste, resultat. I dag kopiert tre ganger med ulik tekst og størrelse.
2. Rett/feil-komponent med ✓/✗, tokens for lys/mørk, lyd/vibrasjon/animasjon. Erstatter harde `rgba(230,211,168…)`, `#00c896`, `#f08a75`, mørk gradient.
3. Tre tilstander: riktig, nesten, feil. Token for «nesten» mangler (`--amber` har 1,9 i kontrast i lys).
4. «Prøv igjen én gang» (vedtatt): ingen av skjermene har det.
5. Kun linje, ikke prikker.
6. Felles resultatskjerm.
7. `SpeakableWord` også på svaralternativer, ordkort og sluttlister.
8. Språknavn fra språkfilen, og artikkelliste per språk for svarsjekken.
9. Standardtekster: «Hva betyr det?», «Skriv på {språk}», «Velg riktig ord», «Sjekk», «Neste», «Se resultat». I dag: «Sjekk»/«Sjekk svar»/«Bekreft svar», «Neste →»/«Neste ord →».
10. Kontrast på nivåfargene (`MASTERY_COLORS`): lys 2,1–3,6 for fem av seks, mørk 3,1–3,9 for de to mørkeste. Trenger tokens per tema.
11. Minste skriftstørrelse 13–14 px (nå 10–12 px på etiketter).
12. Meldingen «ingen ord her» må kunne vises på alle faner (F4).

## 4. Forslag til arbeidspakker (fase 1)

| Pakke | Innhold | Filer | Modell |
|---|---|---|---|
| A. Svarsjekk | F1, F2, F7 + tester. Strengere grense for korte ord er en regelendring: **LÆRINGSMÅTE: needs Peter's yes** | `utils.jsx`, `App.jsx` (hovedøkt/grunnmur) | Opus medium |
| B. Gloser + nivåer | Ramme, resultatskjerm, F4, F8, F11, tekster | `QuizExerciseScreen` (avtales med grammatikk), `App.jsx` | Sonnet medium |
| C. Flervalg | Ramme, lyd ved feil, tekster | `MultipleChoiceOnlyScreen` (avtales med grammatikk) | Sonnet medium |
| D. Dagens gloser | Kun utseende/tekst/tilbakemelding, F3, F9. Flyten urørt | `DagensExerciseScreen` (avtales med grammatikk) | Sonnet medium |
| E. Ordbank | F5, F6, språktekster, søk, lyd på ordkort, plass nederst | `WordsScreen`, `BankScreen`, `WordDetailModal` | Sonnet medium |

A og ramma først. B–D etter ramma. E kan gå parallelt.

## 5. Forslag (ingenting bygges uten ja)

**Forbedringer**
- Søk i ordbanken.
- «Øv på disse» fra en kategori eller et nivå i ordbanken.
- Ett trykk i valgoppgaver (uten bekreft-steg). **LÆRINGSMÅTE: needs Peter's yes**
- Riktig/galt alternativ farges der det står.
- Distraktorer fra samme kategori. **LÆRINGSMÅTE: needs Peter's yes**
- Vise artikkel/kjønn på glosene (fransk migrering har fjernet le/la fra banken).

**Nye øvelser** (alle henter fra ordbanken)
1. Lytt og skriv: hør ett ord, skriv det.
2. Vanskelige ord: skriv av ordene du oftest bommer på (samme mønster som fase 0).
3. Bildegloser: huskehjelp-bildet → velg/skriv ordet.
4. Ukas runde: blandet repetisjon av bare forfalte ord.

## 6. Åpne spørsmål
1. F1: skal korte ord kreve (nesten) eksakt svar? Forslag: 1–3 bokstaver eksakt, 4–6 maks 1 feil.
2. Gjelder «prøv igjen én gang» flervalg med fire knapper?
3. Skal feil i Flervalg fortsatt trekke 2 poeng?
4. Hvem eier de delte skjermene (Quiz, Flervalg, Dagens) i fase 1: `grunnmur`, `ordforrad` eller `grammatikk`?
