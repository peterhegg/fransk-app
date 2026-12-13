# Ordliste for grensesnittet

Samme ting skal hete det samme overalt. Standardtekstene ligger i `src/components/frame/instructions.js` (`BUTTON_TEXT`, `GAME_TEXT`). Testen `src/interface-words.test.js` låser tabellen.

| Hva | Tekst | Brukes ikke |
|---|---|---|
| Spill av lyd | **Hør** (eller «Hør ordet», «Hør tallet», «Hør historien») | Lytt, Les opp, Spill av |
| Spill av igjen | **Hør igjen** | Lytt igjen |
| Sakte lyd | **Sakte** (skjermleser: «Hør sakte») | Lytt sakte, Spill av sakte |
| Sjekke svaret | **Sjekk svar** | |
| Videre | **Neste** | Neste →, Neste setning →, Neste spørsmål → |
| Siste kort, før resultat | **Se resultat** | Ferdig 🎉, Fullfør! |
| Lukke når alt er gjort | **Ferdig** | Ferdig ✓ |
| Ny runde av et spill | **Spill igjen** | Ny runde |
| Beste resultat | **Rekord** / **Ny rekord!** | |

## Unntak (egne handlinger, ikke samme «Neste»)

- **«Neste ord»** i Bøyningstabellen: bytter ord. «Neste» nederst går til neste form, så to like knapper ville forvirret.
- **«Neste ord»** i Kryssord: flytter markøren til neste ord i rutenettet.
- **«Neste spørsmål»** i lista i Spørsmålstrening: velger et nytt spørsmål å øve på.
- **«Lytter…»** (mikrofonen er på) og overskrifter som «Lytting» er status, ikke knapper.

## «Hjem»-knapper som går til Øv (ikke endret)

| Skjerm | Knapp | Går til |
|---|---|---|
| Ordstokken, resultat | «Hjem» | Øv (`onBack`) |
| Bygg setningen, resultat | «Hjem» | Øv (`onBack`) |
| Tour-kommentar, kort runde | «Tilbake til Hjem» | dit du kom fra (`onBack`) |

Dagens gloser har «Tilbake til hjem», som også går dit du kom fra (vanligvis Hjem).
