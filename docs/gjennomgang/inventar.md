# Inventar: øvelses- og spillskjermer (grunnmur, fase 0)

Kartlagt 2026-12-13 på `main` (931b59d). Kun lesing. Kilder: `src/exercises.jsx` (SKILL_ROWS), `src/App.jsx` (`startMode` + ruting), skjermfilene.

## 1. Kort oppsummert

- Det finnes **tre rammer** i dag, ingen felles:
  - **A «Kort-ramme»** (håndskrevet per skjerm): topplinje `← Tilbake | ikon+tittel | 🔊/🔇`, 3 px fremdriftslinje, kort i midten, Sjekk/Neste-knapp, **prikker** nederst. Kopiert inn i 9 filer med små avvik.
  - **B `GameUI.jsx`**: `GameHeader`, `GameProgress` (segmenter), `OptionButton`, `Dock`, `GameResult`, `LoadingState`. Brukt av 10 skjermer, men ikke av alle spill.
  - **C Egen layout**: Kategorisortering, Ordstokken, Tidspress (delvis), Sudoku, Kryssord (delvis), Bøyningstabell, Grammatikkteori.
- **Rett/feil-farger gjøres på fire måter**: tokens (`--color-success*`, `--color-error*`), hardkodet `rgba(0,184,148,…)` / `rgba(225,112,85,…)`, hardkodet hex (`#34d399`, `#f87171`, `#00c896`, `#f08a75`), og gradient mot mørk bakgrunn (`rgba(15,31,52,0.6)`, feil i lys modus og i tysk profil).
- **Ikon** ved rett/feil er tekst-tegn (`✓`, `✗`, `~`) eller mangler helt (Gloseøvelse ved feil har ingen overskrift, bare «Du svarte»). Ingen felles hake/kryss-ikon.
- **Animasjon**: `anim-correct` / `anim-wrong` finnes i CSS, men brukes bare av `OptionButton`. **Lyd og vibrasjon ved rett/feil finnes ikke** (vibrasjon kun i push-varsel).
- **Prøv igjen én gang** finnes ikke noe sted. Feil svar viser riktig svar med en gang. Tre skjermer legger feil ord tilbake i køen (se tabell).
- **Telling**: 9 skjermer har både linje og prikker. Linjen teller ulikt: `ferdig/total`, `(idx+1)/total`, `idx/total`. Prikker kuttes ved 20.
- **Resultatskjerm**: finnes i GameUI (`GameResult`), i Flervalg (egen), Generert flervalg, Oversett setningen, Si setningen (egne). Gloseøvelse og Ordoversettelse har **ingen** resultatskjerm (går rett tilbake).
- **Avslutt-dialog**: `ExitDialog` vises bare ved tilbake-tast på **Hjem**. Midt i en øvelse går `← Tilbake` og tilbake-tasten rett ut uten spørsmål. Spill rendrer ikke dialogen i det hele tatt. Dialogen har 🗼 og franske setninger («Houellebecq», «Pierre») også i tysk.
- **Hardkodet fransk** i brukertekst: 20+ steder (se §4). `VoiceScreen` har eneste språkbryter (`langCode === "fr" ? "fransk" : "tysk"`). Språkfilen har ikke norsk språknavn i dag.
- **Innstillinger**: `fransk-user-profile` (global nøkkel, `loadUserProfile`/`saveUserProfile` i `utils.jsx`) har allerede `readingMode` (Lexend + luft via `data-reading="easy"`), `dysleksi` (kun AI-prompt), `autoPlay`, `strictAccents`. `fransk-tutor-prefs` er per språk. Brytere ligger i profilarket i `HomeScreen.jsx`.
- **Trykk-for-lyd**: `SpeakButton` («Les opp» / «Sakte») per kort. Ingen felles komponent for å trykke på selve ordet (kun Kategorisortering gjør det, håndskrevet).
- **TTS**: én motor `src/tts.js` (`speak`, `stop`, `isSpeaking`, `subscribeSpeaking`). `App.jsx` har modulnivå `speak(text, rate)` som sendes ned som prop. `useSpeechSynthesis` finnes som hook.

## 2. Vanlige øvelser

Ramme: A = kort-ramme (håndskrevet), B = GameUI, C = egen.
Ved feil: hva skjer ved feil svar i dag.

| Øvelse (id) | Fil | Ramme | Topp | Fremdrift | Svarfelt | Rett/feil-boks | Neste | Resultat | Ved feil |
|---|---|---|---|---|---|---|---|---|---|
| Gloseøvelse (`glose`, `glose-tier-*`, `okt-due`) | `components/QuizExerciseScreen.jsx` (state i `App.jsx`) | A | Tilbake, ikon+tittel, autoplay | linje `ferdig/total` + prikker | flervalg 2×2 + «Bekreft svar», eller tekst + «Sjekk svar» | rgba-grønn «✓ Riktig!», krem «~ Nesten riktig!», rød uten overskrift (gradient m/ lærer), hex | «Neste ord →» / «Ferdig!» | ingen | riktig svar vises, ordet tilbake i køen, AI-hint-knapp |
| Grammatikkøvelse (`grammatikk-ovelse`) | samme komponent | A | samme | samme | samme | samme + «Huskeregel» | samme | ingen | samme |
| Flervalg (`flervalg`) | `components/MultipleChoiceOnlyScreen.jsx` | A | samme | linje `idx/total` + prikker | flervalg 2×2 + «Bekreft svar» | rgba-grønn «✓ Riktig!», rgba-rød «✗ Feil» + «Riktig: …» | «Neste →» / «Se resultat» | egen (🎯, to bokser, poenglinje, prikker, «Tilbake til hjem») | riktig svar vises, −2 poeng |
| Grammatikkflervalg (`grammatikk-flervalg`) **vernet** | samme komponent | A | samme | samme | samme | samme | samme | samme | samme |
| Ordoversettelse (`ordoversettelse`) | `components/TranslationExerciseScreen.jsx` | A | samme | linje `ferdig/total` + prikker | tekst + «Sjekk svar» | rgba-grønn «✓ Riktig!», krem «~ Nesten riktig!», rgba-rød «Prøv igjen neste gang» | «Neste ord →» / «Ferdig!» | ingen | riktig svar vises, ordet inn igjen 3 plasser lenger bak |
| Oversett grammatikken (`oversett-grammatikken`) **vernet** | samme komponent | A | samme | samme | samme | samme | samme | ingen | samme |
| Dagens gloser (`dagens-glose`) **fase 0 vernet** | `components/DagensExerciseScreen.jsx` (state i `App.jsx`) | A | samme | fase 0: linje `(idx+1)/total`; fase 1–2: linje + prikker | fase 0: to tekstfelt (norsk + målspråk); fase 1–2: tekst | fase 0: to små bokser per felt; fase 1–2: som Gloseøvelse | «Neste →», «Del 2 →», «Fullfør!», ved feil «Prøv igjen →» | ingen | ordet tilbake i køen |
| Daglig grammatikk (`dagens-grammatikk`) **vernet** | samme komponent | A | samme | samme | samme | samme | samme | ingen | samme |
| Dagens rettelse (`dagens-rettelse`) | `screens/DagensRettelseScreen.jsx` | A | Tilbake, tittel, autoplay | linje | tekst | rgba-grønn / rgba-rød, AI-huskeregel | Neste | egen | riktig svar vises |
| Artikkeltest (`artikkel-ovelse`) | `screens/FormExerciseScreen.jsx` | A-variant | Tilbake, tittel, autoplay | linje `pct` | knapper (artikler) | tokens (`--color-success/error`) | Neste | egen | riktig svar vises |
| Bøyingstest (`bøying-ovelse`) | samme fil | A-variant | samme | linje `pct` | tekst | tokens | Neste | egen | riktig svar vises |
| Bøyningstabell (`boyningstabell`) | `screens/BoyningsTabellScreen.jsx` | C | Tilbake | linje `riktige celler/alle` | tekst per celle | «✓ Riktig!» / «✗ Ikke helt. Riktig form:» | per celle | ingen | riktig form vises |
| Generert flervalg (`generert-flervalg`) **vernet** | `screens/GenerertFlervalgScreen.jsx` | A-variant | Tilbake, tittel | linje `(idx+1)/total` | flervalg | rgba-grønn / rgba-rød | Neste | egen (Riktige / Feil) | riktig svar + forklaring |
| Oversett setningen (`oversett-setningen`) | `screens/SentenceTranslationScreen.jsx` | A-variant | Tilbake, tittel | linje `(idx+1)/total` | tekst | «✓ Riktig!», «~ Nesten riktig!», «Feil svar» (rgba) | Neste | egen (Riktige / Feil) | riktig svar vises |
| Bygg setningen (`bygg-setningen`) | `screens/ByggSetningenScreen.jsx` | B | `GameHeader` | `GameProgress` segmenter | ordbrikker (`Chip`) + `Dock` | tokens | `PrimaryButton` | `GameResult` | riktig rekkefølge vises |
| Ordstokken (`ordstokken`) | `screens/OrdstokkenScreen.jsx` | C | «← Avslutt» + teller | linje `idx/total` | bokstavbrikker | hardkodet hex | auto | egen («Spill igjen») | riktig ord vises |
| Si ordet (`si-ordet`) | `screens/SayWordScreen.jsx` | A-variant | Tilbake, tittel | linje `(idx+1)/total` | mikrofon (`PronunciationCoach`) | egen (uttalescore) | Neste | egen | prøv på nytt (uttale) |
| Si setningen (`si-setningen`) | `screens/SaySentenceScreen.jsx` | A-variant | Tilbake, tittel | linje `(idx+1)/total` | mikrofon | egen | Neste | egen (Riktige / Feil) | prøv på nytt (uttale) |
| Lyttedetektiv (`lyttedetektiv`) | `screens/LyttedetektivScreen.jsx` | B | `GameHeader` | `GameProgress` | `OptionButton` | tokens + `anim-*` | `Dock` + `PrimaryButton` | `GameResult` | riktig valg markeres |
| Historiediktat (`historiediktat`) | `screens/HistoriediktatScreen.jsx` | B | `GameHeader` | ingen | tekstfelt | tokens | `Dock` | `GameResult` | fasit vises |
| Tour-kommentar (`tour-kommentar`, `okt-listen`) | `screens/TourKommentarScreen.jsx` | B | `GameHeader` | `GameProgress` | `OptionButton` | tokens + `anim-*` | `PrimaryButton` | `GameResult` | riktig valg + setningen vises |
| Grammatikkteori (`grammatikk-teori`) | `screens/GrammatikkTeoriScreen.jsx` | C (lesestoff) | Tilbake | ingen | – | – | – | – | – |
| Rollespill, Intervju, Snakk fritt, Teksthjelp | `RollespillScreen`, `interview/*`, `ChatScreen`, `VoiceScreen` | B / chat | `GameHeader` eller chat-topp | `GameProgress` (rollespill, reparasjonsfraser) | tekst / mikrofon | – | – | `GameResult` (rollespill) | – |

## 3. Spill (SKILL_ROWS «Spill»)

| Spill (id) | Fil | Ramme | Topp | Fremdrift | Rett/feil | Resultat | Tid | Highscore |
|---|---|---|---|---|---|---|---|---|
| Memory (`memory-match`) | `screens/MemoryMatchScreen.jsx` | B | `GameHeader` | teller i topp | tokens (`--color-success-bg`) | `GameResult` | nei | nei |
| Tidspress (`tidspress`) | `screens/TidspressScreen.jsx` | B/C | «← Avslutt», egen | tidslinje (grønn/gul/rød) | `OptionButton` + `anim-*` | `GameResult` | **ja, 60 s** | `fransk-tidspress-highscore` |
| Kategorisortering (`kategorisortering`) | `screens/KategorisorteringScreen.jsx` | C | «← Avslutt» + `score/total` | linje `idx/total` | hardkodet hex (`#34d399`, `#f87171`), kategorifarger hex | egen («Spill igjen») | nei | nei |
| Kryssord (`kryssord`) | `screens/KryssordScreen.jsx` | B/C | `GameHeader` | ingen | tokens | egen i skjermen | nei | nei |
| Tallsudoku (`sudoku`) **vernet** | `screens/SudokuScreen.jsx` | C | «← Tilbake», «← Bytt» | ingen | `--color-error`, `--color-success-bg` | egen | nei | nei |

Ingen av spillene rendrer `ExitDialog`. Bare Tidspress har highscore.

## 4. Hardkodet fransk (brukertekst og AI-prompt)

Funnet med `grep`. `fr`-feltet i orddata og `fransk-*`-lagringsnøkler er **ikke** med (de er interne og skal ikke endres).

| Fil:linje | Tekst | Type |
|---|---|---|
| `components/QuizExerciseScreen.jsx:106` | «Oversett til fransk» | oppgavetekst |
| `components/QuizExerciseScreen.jsx:44` | «(norsk → fransk)» | AI-prompt |
| `components/TranslationExerciseScreen.jsx:143` | «Oversett til fransk» | oppgavetekst |
| `components/MultipleChoiceOnlyScreen.jsx:168` | «Norsk → Fransk» / «Fransk → Norsk» | etikett |
| `components/DagensExerciseScreen.jsx:94, 305` | «Fransk», «Skriv på fransk:» | etikett, oppgavetekst |
| `screens/DagensRettelseScreen.jsx:72–77, 163, 198` | «Skriv på fransk», «Norsk → Fransk», «franskkort» | oppgavetekst, AI-prompt |
| `screens/FormExerciseScreen.jsx:299` | «Skriv på fransk:» | oppgavetekst |
| `screens/SayWordScreen.jsx:177` | «Si dette ordet høyt på fransk» | oppgavetekst |
| `screens/SaySentenceScreen.jsx:32–42, 306` | «Si denne setningen på fransk», «fransktutor» | oppgavetekst, AI-prompt |
| `screens/SentenceTranslationScreen.jsx:42` | «korrekt fransk oversettelse» | AI-prompt |
| `screens/LyttedetektivScreen.jsx:180` | «Hør fransklyden» | oppgavetekst |
| `screens/MemoryMatchScreen.jsx:137` | «Match norsk og fransk» | oppgavetekst |
| `screens/TidspressScreen.jsx:128, 203` | «velg riktig fransk», «Hva er fransk for…» | oppgavetekst |
| `screens/ByggSetningenScreen.jsx:223` | «🇫🇷 → 🇳🇴 Fra fransk» | etikett + flagg |
| `screens/KryssordScreen.jsx:420` | «fransk kryssord» | AI-prompt |
| `screens/WordsScreen.jsx:366`, `components/WordDetailModal.jsx:152` | «Fransk ord *», «Fransk» | etikett |
| `screens/HomeScreen.jsx:777` | «Spiller av fransk automatisk i øvelser» | innstilling |
| `screens/ChatScreen.jsx:15–16` | «Lim inn fransk tekst», «virtuell franskmann» | velkomst |
| `exercises.jsx:40, 44–46, 90` | «Match norsk og fransk», «Stav det franske ordet», «Fyll inn franske ord», «skriv tallene på fransk» | undertekst i Øv |
| `constants.js:1040–1052` (`EXIT_PHRASES`) + `ExitDialog.jsx` 🗼 | franske setninger, Houellebecq, Eiffeltårn | avslutt-dialog |
| `screens/KategorisorteringScreen.jsx:11`, `utils.jsx` (`normFr`, `loadGeneratedVocab`) | regex `le |la |les |l'` | logikk (fransk artikkel) |
| `exercises.jsx:23` | «Øv på le / la / les / l'» (Artikkeltest) | undertekst |
| `screens/GrammatikkTeoriScreen.jsx` | hele teoriinnholdet er fransk grammatikk i komponenten | innhold |
| `screens/VoiceScreen.jsx:14` | `langCode === "fr" ? "fransk" : "tysk"` | eneste språkbryter i kode |
| `components/QuizExerciseScreen.jsx`, `DagensExerciseScreen.jsx` | `rgba(15,31,52,0.6)`, `rgba(9,21,38,0.92)`, `#00c896`, `#f08a75`, `#ffd700` | farger fra fransk mørk profil |

## 5. Felles problemer grunnmuren må løse

1. Tre rammer → én ramme for øvelser + ett lett skall for spill.
2. Fire måter å farge rett/feil på → ett sett tokens, målt kontrast i lys og mørk, begge språkprofiler.
3. Ingen felles ikon → hake/kryss som SVG.
4. Linje + prikker → kun tynn linje, én måte å telle på.
5. Ingen «prøv igjen én gang» → felles hook.
6. Ingen lyd/vibrasjon, animasjon bare delvis → felles effektmodul med brytere.
7. Språknavn hardkodet → norsk språknavn i språkfilen + tekstfil med standardformuleringer.
8. `ExitDialog` har fransk innhold og vises ikke i øvelser → nøytral, felles dialog i rammen.
9. Resultatskjerm mangler i Gloseøvelse og Ordoversettelse, og er ulik ellers → én felles.
10. Trykk-for-lyd på selve ordet mangler → `SpeakableWord`.

## 6. Ting som påvirker læringsmåte (krever Peters ja via hovedøkt)

- **Prøv igjen og poeng**: i dag gis/trekkes poeng og SR-nivå i det svaret sjekkes. Med «prøv igjen én gang» må vi velge når det telles (se START-melding).
- **Køen**: Gloseøvelse, Ordoversettelse og Dagens gloser legger feil ord tilbake i køen. Beholdes uendret.
- **Resultatskjerm** i Gloseøvelse/Ordoversettelse er ny (kun visning, endrer ikke læring).
