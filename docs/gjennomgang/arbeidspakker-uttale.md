# Arbeidspakker: uttale og lytting

| # | Pakke | Verdi / innsats | Peters ja? | Delte filer |
|---|---|---|---|---|
| U0 | Tysk uttalemåling: appen sender språk, Worker bruker de-riktig locale og coach-tekst. Lydliste per språk. Sjekk først at Azure støtter locale | høy / middels–stor | Ja (Worker må deployes) | cloudflare-worker.js, languages/* |
| U1 | Tysk innhold: Si setningen bruker `promptName`. Tour-kommentar: bare fransk (`langs: ["fr"]` + LANGUAGE_ONLY) til tyske setninger finnes | høy / liten | Ja for å skjule Tour på tysk | exercises.jsx, parity.test.js |
| U2 | Språktekst og `articlePattern`: `instruction("sayWord"/"saySentence"/"listenChoose")` | middels / liten | Nei | parity.test.js (senke tak) |
| U3 | Felles ramme for Si ordet + Si setningen: fast knapp, FeedbackBox, ProgressBar, ResultScreen, Tilbake-spørsmål, 44 px, tom bank, trykk-for-lyd. Uendret svarsjekk | høy / middels | Nei | ingen |
| U4 | Samme for Lyttedetektiv og Tour-kommentar (GameShell / ramme) | høy / middels | Nei | ingen |
| U5 | Historiediktat: ramme, større felt, synlig over tastatur, avslutt-spørsmål | høy / middels | Nei | ingen |
| U6 | Feil kort tilbake på slutten / prøv igjen i diktat | lav / liten | Ja (læringsmåte) | ingen |

Anbefalt rekkefølge: U1, U2, U3, U4, U5, så U0.

## Status 2026-12-13
- Ferdig: U0, U1 (Si setningen på målspråket, Tour-kommentar skjult på tysk), U2, U3, U4, U5.
- Ikke gjort: U6 (venter på Peter).

## Worker-endringer som må deployes (`cloudflare-worker.js`)
1. Tillatt `language`: `fr-FR` (standard) og `de-CH` (måles som Azure `de-DE`, de-CH støttes ikke).
2. `/pronounce` og `/pronounce/coach`: ukjent språk gir 400.
3. `callAzure` bruker valgt locale i stedet for fast `fr-FR` (også retry og debug).
4. Ny tysk coach-instruks (`COACH_SYSTEM_DE`), aldri ß. ß blir ss i tyske svar.
5. Fransk er uendret.

Deploy Worker før eller samtidig med appen. Med gammel Worker går tysk til reserveflyten uten uttalescore, men bruker likevel Azure-kvote.

## Funn, ikke rettet
- Diktat: Enter i et felt sjekker hele diktaten.
- Diktat: markøren kan hoppe til neste felt for tidlig.
- Avslutt-spørsmålet i Si ordet sier at svarene er lagret, men reserveflyten lagrer ingenting.
- `PronunciationCoach` og `PronunciationFallback` har egne knapper og noe liten tekst.
- `fr.articlePattern` mangler «des » (SayWord legger det til selv).
