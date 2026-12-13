# Forslag: 3 nye skriveøvelser

Bare forslag. Ingenting er bygget.
Ingen av de gamle øvelsene endres eller fjernes.

| # | Navn | Innsats | AI |
|---|---|---|---|
| 1 | Lydbiter | Liten | Nei |
| 2 | Du er kommentatoren | Middels | Nei |
| 3 | Min egen setning | Middels | Ja |

---

## 1. Lydbiter

Du hører et ord. Du setter det sammen av lydbiter, for eksempel `b` + `eau` + `coup`.

### Slik gjør du
1. Hør ordet.
2. Se den norske betydningen.
3. Trykk lydbitene i riktig rekkefølge. Noen biter skal ikke brukes.
4. Trykk «Sjekk svar».
5. Se og hør hele ordet.

### Hvorfor det hjelper
- **A1/A2:** Du lærer hvordan vanlige lyder skrives.
- **Dysleksi:** God hjelp. Færre brikker enn med enkeltbokstaver. Du øver på `eau`, `ou` og `ch` som én enhet.
- **Tour de France:** Litt hjelp. Du kobler lyd og skrift. Du øver ikke på rask tale eller hele setninger.

### Forskjell fra det som finnes
- **Ordstokken:** enkeltbokstaver, ingen lyd først, ingen feil brikker.
- **Hull i ordet:** du velger bare 1–2 bokstaver.
- **Lyttejakt:** du velger et ferdig ord.
- Den ligner likevel en del på Ordstokken.

### Ord fra ordbanken
- Enkeltord, 4–12 bokstaver, uten artikkel.
- Ordet må kunne deles i minst 2 biter.
- **Minst 8 egnede ord.** 10 ord per runde.
- `pickGameWords` velger svake og forfalne ord først.

### Gjenbruk
- `ExerciseFrame`, `PromptCard`, `FeedbackBox`, `AnswerLine`, `ResultScreen`, `SpeakableWord`
- `NotEnoughWords`, `pickGameWords`, `useRoundProgress`
- `Chip` fra `GameUI.jsx`
- `useListeningSpeed` og `ListeningSpeedControl`
- `lang.articlePattern` (fjerner artikkelen)

### Innsats
Liten.

### Fransk og tysk
- Virker på begge.
- Hvert språk trenger sin egen liste med lydbiter i språkfilen. Det er nytt.
  - Fransk: `eau`, `au`, `ou`, `oi`, `on`, `an`, `ch`, `gn`, `ill`, `qu`
  - Tysk (de-CH): `sch`, `ch`, `ei`, `ie`, `eu`, `äu`, `ck`, `tz`. Aldri `ß`.
- TTS leser hele ordet, ikke hver bit.

### AI
Nei.

### Endrer læringsmåte
**Ja.** Ny måte å stave på. Du må velge:
- Skal ordet få poeng og repetisjon?
- Skal «prøv igjen én gang» gjelde når du setter sammen biter?

---

## 2. Du er kommentatoren

Du får fakta fra et ritt. Du lager meldingen på fransk eller tysk.

### Slik gjør du
1. Se faktakortet. **Hvem:** dansken. **Hva:** angriper. **Hvor:** 5 km før mål.
2. Trykk ordbrikkene i riktig rekkefølge. Noen brikker er feil (feil tall, feil verb).
3. Trykk «Sjekk svar».
4. Hør setningen.

Nivå 2: Ett ord skriver du selv (verbet eller substantivet).

### Hvorfor det hjelper
- **A1/A2:** Korte, faste setninger som går igjen.
- **Dysleksi:** God hjelp på nivå 1 (ingen skriving). Nivå 2 er tyngre. Faktakortet har lite tekst.
- **Tour de France:** Stor hjelp. Setninger du har laget selv, er lettere å kjenne igjen på TV.

### Forskjell fra det som finnes
- **Bygg setningen:** du oversetter en hel setning. Her får du bare fakta, og må velge de rette ordene.
- **Tour-kommentar:** du hører og svarer på norsk. Her går det motsatt vei.
- **Tour-spurt:** ingen setningsbygging.

### Ord fra ordbanken
- Ferdige maler i språkfilen: «[Rytter] [verb] à [tall] kilomètres de l'arrivée.»
- En mal brukes bare når nøkkelordet (verb eller substantiv) finnes i ordbanken din.
- Feil brikker hentes også fra ordbanken.
- **Minst 6 bankord som passer i malene.** TdF-ord først.
- Har du for få, får du vanlig «For få ord»-melding.

### Gjenbruk
- `ExerciseFrame`, `PromptCard`, `AnswerInput`, `FeedbackBox`, `AnswerLine`, `ResultScreen`
- `NotEnoughWords`, `useRetryOnce` (nivå 2)
- `Chip` fra `GameUI.jsx`
- Brikker sjekkes helt likt, som i Bygg setningen. Feil tall eller verb skal gi feil.
- `checkSentenceAnswer` fra `screens/sentence-check.js` bare for det skrevne ordet (nivå 2)
- `germanTileWord` fra `screens/german-nouns.js` (store bokstaver)
- `TOUR_COMMENTARY` i `tour/commentary.js` som forbilde for setningene

### Innsats
Middels. Mest arbeid er å skrive gode maler.

### Fransk og tysk
- Virker på begge.
- Hvert språk trenger egne maler, skrevet for hånd.
- Tysk: verbet står på plass nummer to. Malene må godta flere riktige rekkefølger.
- Malene bør leses av en som kan språket.

### AI
Nei. Virker uten nett.

### Endrer læringsmåte
**Ja.** Du lager språk ut fra fakta, ikke ved å oversette. Du må velge:
- Teller en melding som ett vanlig setningssvar?

---

## 3. Min egen setning

Du får 2 ord fra ordbanken. Du skriver din egen setning.

### Slik gjør du
1. Se og hør de 2 ordene.
2. Skriv en kort setning med begge.
3. Trykk «Sjekk svar».
4. Se én rettelse, forklart på norsk.
5. Skriv setningen én gang til, riktig.

### Hvorfor det hjelper
- **A1/A2:** Du velger selv hva du vil si. Det gjør ordene til dine.
- **Dysleksi:** Blandet. Fri skriving er tungt. Derfor: kort setning, bare én rettelse, og lyd på svaret.
- **Tour de France:** Liten hjelp. Målet er å forstå, ikke å skrive fritt.

### Forskjell fra det som finnes
- **Oversett setningen:** AI bestemmer hva du skal si.
- **Snakk fritt** og **Teksthjelpen:** åpen samtale, ingen fast oppgave med bankord.

### Ord fra ordbanken
- 2 ord per oppgave, helst ett verb og ett substantiv.
- Svake og forfalne ord først.
- **Minst 6 ord.** 5 oppgaver per runde.

### Gjenbruk
- `ExerciseFrame`, `PromptCard`, `AnswerInput`, `FeedbackBox`, `ResultScreen`, `SpeakableWord`
- `NotEnoughWords`, `pickGameWords`
- `proxyFetch` og `SERVICE_UNREACHABLE_MSG` fra `api.js`
- `loadUserProfile` (nivå og dysleksi i AI-teksten)
- `logSentenceAnswer`

### Innsats
Middels.

### Fransk og tysk
- Virker på begge.
- Språknavnet i AI-teksten hentes fra språkfilen (`getActiveLang`).
- Tysk: be om sveitsisk skrivemåte, alltid `ss`.
- `AnswerInput` har bare én linje. En setning bør få et felt med flere linjer. Det må lages.

### AI
**Ja.** Krever nett.

Test uten ekte AI:
- Bytt ut `proxyFetch` med et falskt svar i testen (`vi.mock("../api.js")`, som i `sentence-translation.test.jsx`).
- Falskt svar: `{"ok":false,"fixed":"Le coureur attaque.","why":"Bruk le foran coureur."}`
- Test også: riktig setning, ødelagt svar og nettfeil.

Dette må du sjekke selv:
- Skriv 10 setninger med ekte AI, på hvert språk.
- Er rettelsene riktige?
- Blir riktige setninger kalt feil?
- Er forklaringen kort og lett å lese?

### Endrer læringsmåte
**Ja.** Fri skriving rettet av AI er nytt. Du må velge:
- Skal ordene få poeng? (Forslag: nei. AI kan ta feil.)

---

## Anbefaling

**Lag «Du er kommentatoren» først.**

- Den hjelper mest mot målet i juli 2027.
- Den virker uten AI og uten nett.
- Du lager språket selv, uten tung skriving.

Start med nivå 1 (bare brikker) på fransk. Da er jobben mindre.

Vil du ha noe lite og raskt først: velg **Lydbiter**.
