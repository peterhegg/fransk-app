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
