# Nytt språk: mal og sjekkliste

Appen har én felles kode. Alt som skiller språkene står i språkfilen. Testen `src/languages/parity.test.js` passer på dette og feiler med en tydelig melding hvis et språk mangler noe.

## 1. Mal: `src/languages/<id>.js`

Kopier `de-ch.js` (den er selvstendig; `fr.js` låner fortsatt fra `constants.js`). Målordet ligger alltid i feltet `fr` i orddata, uansett språk (se toppen av `de-ch.js`).

```js
const xx = {
  id: "xx-YY",                 // samme som nøkkelen i LANGUAGES
  label: "Språknavn",          // vises i språkvelgeren
  nameEn: "Language",
  nameNo: "språknavn",         // norsk, liten forbokstav: «Oversett til språknavn.»
  flag: "🏳️",
  brand: "Appnavn",
  locale: "xx-YY",             // tale og gjenkjenning
  dateLocale: "xx-YY",
  themeAttr: "xx-YY",          // fargeprofil i design-system.css
  greeting: (hour) => "…",     // hilsen på Hjem
  tutor: { defaultPersona: "a", personas: [{ id: "a", label: "A", gender: "m" }, { id: "b", label: "B", gender: "f" }] },
  modeImages: { glose, "dagens-grammatikk", "grammatikk-ovelse", teksthjelp, fri },   // lokale bilder: photo("…")
  goalImages: { … },           // valgfri
  systemPrompt, systemPromptFor, bookExcerpts, vocabGenPrompt,
  promptName: "…",             // språknavn i AI-instrukser (engelsk)
  quizPrompt: { functionWords, pastTense, auxiliaries, narrativeTense, objectPronouns, futurePerfect, subjunctive }, // Generert flervalg
  formLabels: { … },           // valgfri: bøyningsnavn (pr, pc, imp …)
  goals: [{ id: "core", … }, { id: "everyday", … }, { id: "tdf", … }],   // disse tre er påkrevd
  ordmesterGoals, vocabList, vocabCatOrder, vocabCatMap, staticVocab, grammarTopics,
};
export default xx;
```

## 2. Sjekkliste

1. Lag språkfilen etter malen. Kjør `npm test`. Les meldingene fra `parity.test.js` og rett til de er borte.
2. Registrer språket i `src/languages/index.js` (`LANGUAGES`).
3. Fargeprofil: legg til `[data-lang="xx-YY"] { … }` og `[data-lang="xx-YY"][data-theme="dark"] { … }` i `design-system.css`. Rør **ikke** `--fb-*` (rett/feil er like i alle språk). Kontrasttesten (`src/components/frame/contrast.test.js`) må få med den nye profilen: legg den til i `PROFILES` i `contrast.js`.
4. Lagring: `storage-namespace.js` gir språket egne nøkler automatisk (`xx-YY:…`). Ikke lag egne nøkler for språket.
5. Tekst: bruk `instruction("…")` fra `src/components/frame/instructions.js` og `langNameNo` fra `content.js`. Aldri skriv språknavnet i en skjerm.
6. Øvelser som bare finnes på ett språk: sett `langs: ["xx-YY"]` i `exercises.jsx` **og** legg id-en i `LANGUAGE_ONLY` i `parity.test.js`, med grunn.
7. Tale: sjekk at telefonen har en stemme for `locale` (Innstillinger → Tekst til tale).
8. Skjermbilder lys + mørk av Hjem, Øv og én øvelse per type.
9. `npm test`, `npm run lint`, `npm run build` grønne.

## 3. Hva testen sjekker

- Alle påkrevde felt finnes og har riktig type. Valgfrie felt: `formLabels`, `goalImages`.
- Ingen ukjente felt: et nytt felt må inn i alle språk.
- Mål `core`, `everyday`, `tdf` finnes. `staticVocab` hører til et mål. Alle ord har `fr` og `no`.
- To lærere (m + f). Fargeprofil lys og mørk finnes. `greeting`, `systemPromptFor`, `vocabGenPrompt` gir tekst.
- Samme felt og samme kategorirekkefølge i alle språk.
- Øvelsesregisteret er likt, unntatt `LANGUAGE_ONLY` (i dag: `intervju` kun fransk).
- Ingen nye språkgrener (`if (langId === "fr")`) i koden. Kjente grener står i `KNOWN_LANGUAGE_BRANCHES` med grunn.
- Hardkodet «fransk» i skjermer kan bare gå ned (tak per fil i `FRENCH_TEXT_CEILING`).

## 4. Kjente avvik i dag (fra testen)

| Hvor | Avvik | Eier |
|---|---|---|
| `App.jsx`, `OvelserScreen.jsx` | Dagens økt og anbefalinger er bare på for fransk | hovedøkt / snakk-hjem |
| `VoiceScreen.jsx` | eget språknavn i stedet for `langNameNo` | snakk-hjem |
| `utils.jsx`, `phonetic-migration.js` | franske artikkel-hjelpere og migreringer (riktig at de bare gjelder fransk) | – |
| `fr.modeImages` | mangler `dagens-glose` (bildet ble borte), har fallback | – |
| se `inventar.md` §4 | hardkodet «fransk» i brukertekst | områdeledere |
