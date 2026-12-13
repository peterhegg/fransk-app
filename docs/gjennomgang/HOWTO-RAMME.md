# HOWTO: flytte en øvelse til felles ramme

For områdeledere. Alt ligger i `src/components/frame/` (import fra `./frame/index.js` eller `../components/frame/index.js`). Bevis å se på: `components/QuizExerciseScreen.jsx` (Gloseøvelse), `MultipleChoiceOnlyScreen.jsx` (Flervalg), `TranslationExerciseScreen.jsx` (Ordoversettelse), `screens/KategorisorteringScreen.jsx` (spill).

## Regler
- **Bare utseende.** Ikke rør svarsjekk (`checkQuizAnswer`), poeng (`updateWordPoints`), repetisjon (`scheduleNext`) eller rekkefølge/kø. Eksisterende tester skal være grønne uendret.
- Behold lagringsnøkler. Ingen nye nøkler uten migrering + test.
- Rett/feil: kun `FeedbackBox` (grønn + hake, rød + kryss, nøytral for «nesten»). Ingen egne farger, ingen `#hex`/`rgba` for rett/feil.
- Telling: kun `ProgressBar` (via `progress`-prop). **Ingen prikker.** `done` = besvarte kort, `total` = besvarte + igjen.
- Tekst: `instruction("…")`, `FEEDBACK_TEXT`, `BUTTON_TEXT` fra `instructions.js`. Mangler en oppgavetype: legg den til der (én kort norsk setning, `{lang}` for språknavn).
- Fremmedord: `SpeakableWord` (trykk = hør). `lang`-attributt på fremmedord.
- Svarfelt: `AnswerInput` (autokorrektur, stor forbokstav og stavekontroll er av).
- Test lys og mørk, fransk og tysk. Kontrasttesten må være grønn.

## Vanlig øvelse

```jsx
import { ExerciseFrame, PromptCard, PromptText, Phonetic, AnswerInput, ChoiceGrid, FeedbackBox, AnswerLine,
  ResultScreen, EmptyState, PrimaryButton, SpeakableWord, useRetryOnce, instruction, FEEDBACK_TEXT, BUTTON_TEXT, RESULT_TEXT } from "../components/frame/index.js";

<ExerciseFrame
  title="Ordoversettelse" icon={<Icon />} onBack={onBack}
  right={<AutoPlayToggle … />}                    // valgfritt høyre-felt
  progress={{ done: answered, total }}            // tynn linje
  answered={answered}                             // > 0 → «Vil du avslutte øvelsen?» ved Tilbake
  instruction={instruction("translateToNorwegian")}
  bottomNav={<BottomNav … />}>
  <PromptCard>
    <SpeakableWord text={card.fr} speak={speak}><PromptText>{card.fr}</PromptText></SpeakableWord>
    <Phonetic>{card.phonetic}</Phonetic>
  </PromptCard>
  {/* svarfelt, så FeedbackBox, så Neste */}
  <AnswerInput value={input} onChange={setInput} onSubmit={submit} placeholder="Skriv på norsk…" lang="no" />
  <PrimaryButton onClick={submit} disabled={!input.trim()}>{BUTTON_TEXT.check}</PrimaryButton>
</ExerciseFrame>
```

### Fast knapperad nederst (beslutning 17)
«Sjekk svar», «Neste» og «Se resultat» står på samme sted nederst hele tiden. Ikke legg dem inne i innholdet.
```jsx
const primary = !checked ? { label: BUTTON_TEXT.check, onClick: submit, disabled: !input.trim() }
  : { label: isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next, onClick: next };
<ExerciseFrame … primary={primary}>        {/* primary={null}: tom rad, samme høyde */}
```

Bunnmenyen viker automatisk mens knapperaden vises, på alle skjermer. Ingen skjermliste å holde oppdatert. Uten knapperad (`primary` utelatt, f.eks. resultat) vises menyen, og rammen gir plass til den.

### Telefonens tilbakeknapp
Rammen og spillskallet tar den selv: spør «Vil du avslutte …?» når minst ett svar er gitt, ellers rett ut. Egne lag som skal lukkes først (et kort, et ark): `useBackHandler(() => { close(); return true; })` fra `frame/backGuard.js`.

Etter svar:
```jsx
<FeedbackBox kind="correct" effectKey={cardKey} />                       // «Riktig!» + hake, glimt, lyd, vibrasjon
<FeedbackBox kind="wrong" effectKey={cardKey}>
  <AnswerLine label={FEEDBACK_TEXT.yourAnswer}>{input}</AnswerLine>
  <AnswerLine label={FEEDBACK_TEXT.correctAnswer} strong lang={langCode}>{card.fr}</AnswerLine>
</FeedbackBox>
<PrimaryButton reveal onClick={next}>{isLast ? BUTTON_TEXT.seeResult : BUTTON_TEXT.next}</PrimaryButton>
```
`effectKey` skal være unik per kort og trinn (f.eks. `${cardKey}|${retry.stage}`), så effektene spilles én gang per svar.

Tom bank: `<EmptyState icon={icon} message={emptyMsg} />` inne i rammen.
Slutt: vis `ResultScreen` inne i rammen med `confirmExit={false}`:
```jsx
<ResultScreen stats={[{ label: RESULT_TEXT.correct, value: c, tone: "success" }, { label: RESULT_TEXT.wrong, value: w, tone: "error" }]}
  primary={{ label: BUTTON_TEXT.finish, onClick: finish }} />
```
Har øvelsen avsluttende logikk i `onNext`/`onFinish` (logg, streak): kall den fra «Ferdig», og la Tilbake på resultatskjermen gjøre det samme.

## Prøv igjen én gang

Peters regel: første feil → prøv igjen; andre feil → vis riktig svar. **Forsøk 2 teller som et vanlig svar** (poeng, repetisjon, daglig mål), men fremdrift, riktig/feil-telling og køen følger forsøk 1.

- **På**: der man skriver svaret selv.
- **Av**: flervalg (lett å gjette), spill med tid, og vernede øvelser (Dagens gloser fase 0, Daglig grammatikk, Oversett grammatikken, Grammatikkflervalg, Generert flervalg). Hovedøkt tar flaggene til Peter.

```js
const cardKey = `${card.id ?? card.fr}|${answered}`;          // ny verdi per kort
const retry = useRetryOnce({ enabled: retryOnce, firstResult: checked ? result : null, resetKey: cardKey });
// retry.stage: "answer" → vis svarfelt; "retry" → FeedbackBox kind="retry" + nytt svarfelt; "done" → vis retry.result
const submitSecond = () => {
  const r2 = checkQuizAnswer(secondInput, card, isReverse);   // samme sjekk som forsøk 1
  retry.submitSecond(r2, secondInput);
  scoreAnswer(r2);                                             // samme poengfunksjon som forsøk 1
};
```
Del submit i to: `submit` (setter checked/result/stats/history) og `scoreAnswer(res)` (poeng, repetisjon, logg). Forsøk 2 kaller bare `scoreAnswer`. Se `TranslationExerciseScreen.jsx`. Ligger poengene i `App.jsx` (Gloseøvelse): skjermen tar imot `onRetryScore(result)`.

## Feil kort tilbake på slutten av runden

Peters beslutning 7: i Grammatikkøvelse, Grammatikkflervalg og Generert flervalg kommer et feil kort tilbake **én gang** på slutten av runden. Flaggene står i `REQUEUE_WRONG` i `frame/roundQueue.js`.

```js
import { requeueAtEnd, requeuesWrong, useRoundProgress } from "../components/frame/index.js";
const rest = queue.slice(1);
const remaining = wasWrong && requeuesWrong("min-ovelse") ? requeueAtEnd(rest, card) : rest;   // kommer tilbake én gang
const round = useRoundProgress(queue, checked);       // queue[0] = kortet som vises nå
<ExerciseFrame progress={{ done: round.done, total: round.total }} … />
{round.repeating && <div>{ROUND_TEXT.repeatWrong}</div>}
```
- Telleren teller **kort**, ikke svar: 6 kort er alltid «… av 6», også når et kort kommer tilbake.
- Et kort som kommer tilbake, er et vanlig svar (poeng, repetisjon, statistikk), som i Gloseøvelse i dag.
- «Se resultat» kommer først når det ikke er flere kort, heller ikke et som skal tilbake.

## Spill

```jsx
<GameShell title="Kategorisortering" icon="🗂️" onBack={onBack} bottomNav={…}
  progress={{ done: answered, total }} answered={answered}
  right={<span>{score}/{total}</span>}
  confirmExit={!timed}>                                        // spill med tid: false
  <Instruction>{instruction("sortCategory")}</Instruction>
  … spillets eget oppsett …
  <FeedbackBox kind={ok ? "correct" : "wrong"} effectKey={idx} />
</GameShell>
```
### Ord og tom bank
```jsx
const pick = pickGameWords(gloseWords, { count: 10, min: 6, filter: w => !w.fr.includes(" ") });   // svake og forfalne først
if (!pick.enough) return <GameShell {...shell} confirmExit={false}><NotEnoughWords have={pick.available} need={pick.min} onBack={onBack} /></GameShell>;
// pick.repeats === true: færre ord enn runden, ord kommer igjen
```
Aldri start en tom runde med klokke som går. Minstekravet i meldingen skal være det spillet faktisk bruker.

### Klokke i spill
Bruk rammens klokke, ikke egen `setInterval`. Den står stille mens «Vil du avslutte spillet?» er åpen og fortsetter ved «Fortsett».
```jsx
useGameClock(() => setTimeLeft(t => Math.max(0, t - 1)));   // Tidspress: nedtelling
useGameClock(() => setSeconds(s => s + 1), !done);          // Memory: tid brukt; false = stoppet
```
Kall den i spillkomponenten som viser `GameShell`. Trenger du bare å vite om dialogen er åpen: `useExitDialogOpen()`.

Automatisk videre til neste spørsmål: bruk `useGameTimeout(onNext, ms)`, ikke egen `setTimeout`. `ms = null` betyr at ingenting venter. Den holder igjen mens dialogen er åpen (ingenting leses opp bak den), venter bare resten av tiden etter «Fortsett», kjører én gang, og faller bort når skjermen lukkes.

### Start, rekord og resultat
Hvert spill har egen rekord per spill, per modus og per språk. Ingen ordpoeng.
```jsx
import { GameShell, GameStart, ResultScreen, useGameRecord, GAME_TEXT, BUTTON_TEXT } from "../components/frame/index.js";

const g = useGameRecord("lyttejakt", { modes: ["words10", "seconds60"] });   // better: "lower" for tid
if (g.phase === "start") return (
  <GameShell {...shell} confirmExit={false}>
    <GameStart icon="🎧" title="Lyttejakt" instruction={instruction("listenChoose")}
      modes={[{ id: "words10", label: "10 ord" }, { id: "seconds60", label: "60 sekunder" }]}
      mode={g.mode} onMode={g.setMode} record={g.record} onStart={g.start} />
  </GameShell>
);
if (g.phase === "result") return (
  <GameShell {...shell} confirmExit={false}>
    <ResultScreen record={g.result} stats={[…]} primary={{ label: BUTTON_TEXT.playAgain, onClick: g.again }} secondary={{ label: "Hjem", onClick: onBack }} />
  </GameShell>
);
// spill: <Runde key={g.round} … onDone={score => g.finish(score)} />
```
- Rekordtyper: `better: "higher"` + `unit: "points"` (Tidspress) eller `"percent"` (Kategorisortering), `better: "lower"` + `unit: "seconds"` (Memory, Kryssord, Sudoku per vanskelighet som `mode`).
- Brett med ulik størrelse (Memory par, Kryssord ord): `finish(score, sizeMode(size, vanlig))`. Vanlig størrelse (8) beholder nøkkelen uten tillegg, mindre brett får `-<størrelse>`. Vis hvilken størrelse rekorden gjelder.
- Lik score er ikke ny rekord. Gammel rekord leses før lagring, så «Ny rekord!»/«Rekord: …» blir riktig.
- Tidspress: `useGameRecord("tidspress")` leser `fransk-tidspress-highscore` første gang og kopierer den til ny nøkkel. Gammel nøkkel blir stående.
- «Hjem» på resultatskjermen: `secondary={{ label: GAME_TEXT.home, onClick: () => onNav("home") }}` (går til Hjem, ikke Øv).
- Avbryt midt i en runde: GameShell spør «Vil du avslutte spillet? Runden blir ikke lagret.», også på telefonens tilbakeknapp. Gi `answered` (> 0 når runden er i gang). Start-/resultatskjerm: `confirmExit={false}`. Sudoku lagrer selv og kan bruke `confirmExit={false}`.
- Ved feil i spill: vis riktig svar og vent på «Neste» i en fast plass nederst (se Kategorisortering), eller minst 2,5 s.
- Rekorden lagres under `fransk-game-record-<spill>[-<modus>]`. Tysk får `de-CH:` foran automatisk.
- Uten modusvalg: hopp over startskjermen hvis spillet kan starte rett på (færre trykk), og bruk `submitScore(gameId, null, score)` ved slutten (se Kategorisortering).
- `unit="seconds"` viser tid som m:ss.
- Gamle rekordnøkler (f.eks. `fransk-tidspress-highscore`) beholdes; flytt dem bare med migrering og test.

Knapper i spill: `OptionButton`/`Chip` fra `GameUI.jsx` bruker de samme fargene (`--fb-*`). Egne valgknapper: klassen `ex-option`, og ved rett/feil `--fb-correct*`/`--fb-wrong*` + `fb-anim-correct`/`fb-anim-wrong`. Uten `FeedbackBox`: kall `useFeedbackEffects(kind, key)` for lyd og vibrasjon.

## Effekter og innstillinger
- Tre brytere i profilarket (Hjem → profil): Animasjon, Lyd, Vibrasjon. Lagret i `fransk-user-profile` som `fxAnimation`, `fxSound`, `fxVibration` (standard på).
- Lyd er stille mens TTS snakker. Vibrasjon sjekker `navigator.vibrate`. Animasjon er av ved `prefers-reduced-motion`.
- `FeedbackBox` gjør alt dette selv.

## Lesbarhet
Bruk tokens, ikke faste px: `--ex-instruction-size`, `--ex-body-size`, `--ex-small-size` (minste tekst i en øvelse, 15 px), `--ex-prompt-size`, `--ex-line`, `--ex-gap`, `--ex-touch` (52 px). Med «Lesevennlig tekst» på (Lexend) blir alle større automatisk.

## Sjekk før merge
`npm test` (kontrast + språk + ramme), `npm run lint`, `npm run build`, skjermbilder lys/mørk på fransk og tysk.
