# Brukervennlighet: funn (dra-sortere, 2026-12-13)

Kort gjennomlesing av koden, rettet mot samme type problem som mål-rekkefølgen: mange trykk, små treffflater, skjulte handlinger. Funnet i kode. **Fikset i runde 2:** nr. 2, 5, 6 og 8 (nr. 8 gjelder mål-rekkefølge og Ordmester, ikke profilarket). Nr. 7: InterviewScreen hadde allerede 44 px; SudokuScreen tas av Spill. Nr. 1, 3, 4 og 9 tas av Ordforråd. Sortert etter nytte.

Mål-rekkefølgen var den eneste lista med pil opp/ned. Den har nå dra-håndtak (`src/components/SortableList.jsx`, kan gjenbrukes).

| # | Hvor | Slik gjør Peter i dag | Bedre |
|---|---|---|---|
| 1 | `src/screens/WordsScreen.jsx` (ordliste), `src/components/WordDetailModal.jsx` | Flytte ord til annen kategori: åpne ett ord, velge kategori, lagre. Om igjen for hvert ord (26 ord ligger i «Andre ord»). | «Velg flere»: huk av ord, ett trykk «Flytt til …». Peter har sagt ja (beslutning 16). |
| 2 | `src/screens/HomeScreen.jsx` (søketreff) | Lydknapp 30×30 px inne i en rad som selv åpner ordet. Lett å bomme. | 44×44 px. |
| 3 | `src/screens/WordsScreen.jsx` (`CategoryManager`) | «Endre», «✕», «OK» er ca. 28 px høye, og slett ligger tett på endre. | Minst 44 px og mer luft mellom. |
| 4 | `src/components/WordDetailModal.jsx` (kategorivalg) | Kategoribrikkene er ca. 26 px høye. Velg, så eget trykk på «Lagre kategori». | 44 px brikker; lagre ved valg. |
| 5 | `src/screens/HomeScreen.jsx` (`OrdmesterEditModal`) | Slett-kryss 30×30 px, sletter uten å spørre. Tallfeltet må tømmes og skrives på nytt. | 44 px kryss + «angre»; marker alt ved trykk, `inputMode="numeric"`. |
| 6 | `src/screens/ChatScreen.jsx` (topplinje) | «◈ antall ord»-knappen er ca. 24 px høy. | Minst 44 px. |
| 7 | `src/screens/SudokuScreen.jsx`, `src/screens/InterviewScreen.jsx` | «Tilbake» er bare tekst uten padding (ca. 17 px). | Bruk `GameHeader` eller `minHeight: 44`. |
| 8 | `src/screens/HomeScreen.jsx` (`SheetModal`) | Dra ned eller trykk utenfor lukker arket og kaster ulagret rekkefølge/mål uten varsel. | Spør «Forkaste endringer?», eller lagre automatisk. |
| 9 | `src/screens/WordsScreen.jsx` (`CategoryManager`) | Arket har strek på toppen, men kan ikke dras ned. | Samme `SheetModal` overalt. |

Ikke tatt med: trykk på brikker i Ordstokken og Bygg setningen. Det er selve øvelsen; endring krever Peters ja.
