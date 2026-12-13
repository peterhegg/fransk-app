# Kartlegging: Snakk og Hjem (2026-12-13)

Kode lest. Kort målt i nettleser (375×812, fransk, mørk, falske svar): Hjem, profilarket, Snakk-huben, Teksthjelp.
Ikke testet i bruk: Rollespill, Snakk fritt, Intervju, Øv, tysk, lys modus, tastatur på Android.

## Skjermer i dag

| Skjerm | Virkemåte | Rett/feil og tilbakemelding |
|---|---|---|
| Snakk-huben | 4 valg (tysk: 3, uten Intervju) | – |
| Snakk fritt (`VoiceScreen`) | Trykk mikrofon, AI svarer med tale, mikrofon starter igjen | Ett rettekort. Forklaringen er på fransk/tysk, ikke norsk |
| Teksthjelp (`ChatScreen`) | Chat, boksetninger, forslagsknapper. Lærte ord lagres i banken | ✓/✗-linjer fra AI |
| Rollespill | 6 scener, 3 svarforslag eller skriv selv, 6 turer, terningkast | Rettelser først til slutt. Ingen rett/feil underveis |
| Intervju (bare fransk) | Simulator, spørsmålstrening, reparasjonsfraser | Uttalescore / tilbakemelding til slutt |
| Hjem | Dagens økt, TdF-nedtelling (bare fransk), tall, læreren, søk, Dagens øvelse, 7 dager, læringsmål, Ordmester | – |
| Øv | Anbefalt + rader med kort, gruppevalg | Ett trykk starter |
| BottomNav | 4 faner, skjules ved tastatur og knapperad | – |

## Funn

### Feil
1. Snakk fritt telles bare som økt hvis man trykker «Ny» (`useConversation.jsx`, kun `reset` logger). Går man ut, telles ingenting.
2. Rollespill: hvis AI-kallet feiler midt i, byttes svarene til tre faste fraser uten noen melding.
3. Rollespill: «done» før 6 turer gir en tom «…»-boble.

### Fransk tekst på tysk
- `ChatScreen.jsx:16-17`: «fransk tekst», «om fransk», «virtuell franskmann».
- `HomeScreen.jsx:1288`: «Bonsoir, igjen.»
- `CorrectionCard.jsx`: «Petite correction».
- `HomeScreen` `tp`-fallback «Henri» og `ChatScreen`-nøkkelen `fransk-recent-texts` (intern, ok).

### Paritet
- Dagens økt, TdF-nedtelling og «okt»-anbefalingen er bare på for fransk (`App.jsx`, `OvelserScreen`). Lyttesteget bruker Tour-kommentar; må sjekkes for tysk.
- Intervju bare fransk: bevisst.

### Tommel og treffflater
- Teksthjelp: 🔊/🐢 er 14×19 px. Boksamling-knappen 38 px. Send 39 px. Forslagsbrikker ca. 32 px.
- Profilarket: brytere 26 px høye (har `switch-hit`, faktisk flate ikke målt), nivå 28 px, øvrige valg 39–41 px.
- Profilarket lukkes uten «Forkaste endringer?» (mangler `dirty`).
- Rollespill: 🇳🇴-knapp ca. 25 px, «→» og skrivefelt ca. 40 px. Svarpanelet (3 valg + felt) dekker opptil ca. 300 px.
- Snakk fritt: «Ny» ca. 24 px.
- Språkvelger-rader ca. 40 px. «Tilbakestill»/«Lukk» i ark ca. 40 px.

### Tastatur
- Chat har egen `keyboardOffset`. Rollespill har feltet i en `Dock` uten slik håndtering: må testes på Android.

### Dysleksi
- Liten skrift: rollespill norsk oversettelse 11 px, scenetekst 12 px, profilark 10–11 px, historikk 8–9 px.
- Boblene i Snakk fritt er i kursiv serif (tungt å lese).
- Trykk-for-lyd mangler i Snakk fritt, Rollespill (bare autoopplesing) og søketreff har egen knapp (ok).
- Chat og rollespill bruker ikke `SpeakableWord` eller lesbarhetstokens.

### Felles ramme
- Ingen av skjermene mine bruker `components/frame`. Rollespill spør ikke «Vil du avslutte?» via tilbake-knappen (må testes).

### Utenfor området
- `cloudflare-worker.js`: rettekortets forklaring bes skrevet på fransk/tysk. Bør være norsk (endrer læringsmåte + deploy av Worker).
- `ChatScreen.jsx` sender modellnavn fra klienten; Worker begrenser til tillatte (ok).
