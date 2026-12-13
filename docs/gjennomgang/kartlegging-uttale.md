# Kartlegging: uttale og lytting

Bygger på koden. Nettlesertesten ble ikke gjort (bruksgrense). Ingen skjermbilder ennå.

## Skjermer
| Skjerm | Svarsjekk / poeng | Ved feil | Ramme i dag |
|---|---|---|---|
| Si ordet | Azure-score (PronunciationCoach). Reserve: nettleserens gjenkjenning + avstandsregel. Ingen ordpoeng | «Prøv igjen» eller «Gå videre» | egen |
| Si setningen | Azure, eller ≥ 65 % av ordene. Teller daglig mål og setninger | samme | egen, AI-setninger, prikker + linje |
| Lyttedetektiv | flervalg (ord / AI-setning). Kun øktlogg | riktig vises, ingen retur | GameUI |
| Historiediktat | tekstfelt, streng likhet uten aksenter. Daglig mål per riktig | fasit + AI-forklaring, «Prøv igjen» | GameUI |
| Tour-kommentar (+ Dagens økt «listen», 4 stk) | flervalg. 0,25 poeng til ordbankord uten tjuvtitt | riktig svar + Neste | GameUI |

## Alvorlig: tysk (de-CH) virker ikke riktig
1. Uttalemåling er låst til `fr-FR` i `cloudflare-worker.js:384` og `:478`. Appen sender ikke språk. Tyske ord måles som fransk.
2. Coach-teksten i Workeren (`COACH_SYSTEM`) og lydlisten `pronunciation/sounds.js` («Svake lyder») er kun fransk.
3. Si setningen: AI-instruksen ber om franske setninger (`SaySentenceScreen.jsx:32-42,137`).
4. Tour-kommentar: kun franske setninger og fransk AI-generering, men vises også for tysk.
5. Lyttedetektiv og Historiediktat henter språk riktig.

## Andre fransk-spesifikke ting
- `SayWordScreen.jsx:13,90`: fast fransk artikkel-regex. Skal bruke `articlePattern`.
- Oppgavetekster: «på fransk» (SayWord, SaySentence), «Hør fransklyden» (Lyttedetektiv), `lang="fr"` (Tour-kommentar).

## Brukervennlighet
- Si ordet / Si setningen: hovedknappen flytter seg nedover i innholdet (ikke fast nederst). Bunnmenyen tar plass.
- Små treffflater: «Hør igjen» / «Gå videre» ca. 30 px. «Hør»/«Sakte» i Si setningen under 44 px.
- Oppgavetekst 10 px. For liten for dysleksi.
- Historiediktat, fyll-inn: små felt inne i teksten, 9 px nummer, ▶ liten. Tastaturet + Dock + meny kan dekke feltet (må testes). Feltene gjør alt til små bokstaver, og autofokus hopper videre etter antall tegn (kan hoppe for tidlig).
- Lyttedetektiv og Historiediktat: ingen «Vil du avslutte?» ved Tilbake. Android-tilbake går rett ut.
- Lyttedetektiv: svaralternativer 12–13 px.
- Trykk på selve ordet gir ikke lyd (mangler `SpeakableWord`).

## Rett/feil mot rammen
Si ordet/setningen bruker egne rgba-farger og emoji ✅❌, uten lyd/vibrasjon. Tour-kommentar har egen tekstlinje. Ingen bruker `FeedbackBox`, `ProgressBar`, `ResultScreen`. Lytte-/talelyd må ikke kollidere med effektlyd (mikrofon åpen).

## Ikke testet
Nettleser 375×812 lys/mørk, fr og de-CH.
