# Plan: gjennomgang av alle funksjoner

Start: 2026-12-13. Eier: hovedøkt. Integrasjonsgren: `gjennomgang` (ikke `main` før Peter sier ja).
Regler som gjelder alle: `REGLER.md`.

## Mål
1. Lett å bruke og nok læringsbytte per funksjon.
2. Tilbakemeldinger (rett/feil, prøv igjen, riktig svar).
3. Visuelt: farger/effekter ved rett og feil, telling av svar, tekst kortere og tydeligere.
4. Rød tråd: samme følelse overalt i appen.
5. Se om vi trenger nye funksjoner/øvelser (særlig spill).
6. Bedre enkeltfunksjoner. Se hvordan de henger sammen med resten, i lys og mørk modus.
7. Helt likt oppsett på alle språk (fransk, tysk-CH) og fremtidige språk.

## Økttre

```
Hovedøkt  (styrer nivå 2, filkø for delte filer, konsistens, Peter)
├── grunnmur     felles ramme + tokens + språktest        (Fase 0)
├── ordforrad    Gloser | Ordflervalg | Ordbank
├── skrive       Oversetting | Setningsbygging
├── grammatikk   Øvelser | Tabeller og teori | Flervalg
├── spill        Eksisterende A | Eksisterende B | Nye spill | Spillramme + highscore
├── uttale       Si ordet/setningen | Lytting
├── snakk-hjem   Snakk/rollespill/teksthjelp | Intervju (fr) | Hjem + Dagens økt + Øv-fane
└── sikkerhet    sikkerhet + bugg, etter hver fase og til slutt
        (hver funksjonsøkt kan starte egne oppgaveøkter: tekst, lys/mørk, språktest, tilbakemelding ...)
```

### Nivå 2 og modeller
| Økt | Oppgave | Modell |
|---|---|---|
| `grunnmur` | Tegne og bygge felles ramme, rett/feil-stil, effekter, innstillinger, språktest | Fable høy mens rammen tegnes → byttes ned til Opus medium |
| `ordforrad`, `skrive`, `grammatikk`, `spill`, `uttale`, `snakk-hjem` | Områdeledere. Kartlegger, deler ut, merger | Opus medium |
| funksjonsøkter (nivå 3) | Forbedre funksjonene | Sonnet medium. Opus medium for pedagogikk/spilldesign |
| oppgaveøkter (nivå 4) | Smale oppgaver | Sonnet lav/medium |
| `sikkerhet` | Sikkerhets- og buggjennomgang, retter | Opus medium per fase, høy til slutt |

Bytt ned så snart oppgaven som trengte tung modell er ferdig.

## Faser
**Fase 0 (nå).**
- `grunnmur` bygger felles grunnmur (under).
- `ordforrad`, `skrive`, `grammatikk`, `spill` gjør **kun kartlegging** (ingen kodeendringer): vurderer hver funksjon mot sjekklisten i `REGLER.md` §7, finner felles problemer, foreslår forbedringer. Rapporterer til hovedøkt. Hovedøkt samler det felles og gir det til `grunnmur`.
**Fase 1.** Når grunnmuren er merget inn i `gjennomgang`: Ordforråd, Skrive, Grammatikk, Spill flytter over til felles ramme og forbedres (Peters prioritet). `sikkerhet` kjører etter hvert område.
**Fase 2.** Uttale og lytting, Snakk og Hjem.
**Fase 3.** Hovedøkt: konsistensrevisjon, språkparitet, lys/mørk-kontrast, full sikkerhetsrunde. Peter får eksempler → ja → merge til `main` + deploy.

## Grunnmur (fase 0, `grunnmur`)
1. Inventar av alle øvelsesskjermer: hvilken ramme hver bruker i dag, hva som er hardkodet til fransk.
2. **Felles ramme** for vanlige øvelser: topp (tilbake, tittel, tynn fremdriftslinje), oppgavetekst, svarfelt, rett/feil-boks, Neste, resultatskjerm, avslutt-dialog. Eget lett skall for spill (samme farger/knapper/rett-feil).
3. **Rett/feil-stil**: grønn med hake / rød med kryss, tokens for lys og mørk, animasjon (glimt/risting), lyd (dempes under TTS), vibrasjon (feature-detect), bryter i innstillinger.
4. **Prøv igjen én gang**, så riktig svar. Hook/komponent, ikke kopiert per skjerm.
5. **Tekst:** liste med standardformuleringer for oppgavetyper (norsk, én setning). Legges i én fil.
6. **Lesbarhet:** større skrift + luft som token, bryter for dysleksifont (Lexend), `SpeakableWord`-komponent med trykk-for-lyd.
7. **Språktest** som sammenligner `fr` og `de-CH` konfig + øvelsesregister og feiler ved avvik. Mal + sjekkliste for nytt språk i `docs/gjennomgang/NYTT-SPRAK.md`.
8. **Kontrastmåler**: skript/test som måler tekst/bakgrunn for sentrale tokens i lys og mørk.
9. Overlever data: ingen endring av lagringsnøkler uten migrering.
Ferdig når: 1 øvelse per type er flyttet som bevis, test/lint/build grønne, skjermbilder lys+mørk, fr+de-CH.

## Spill (Peters ønsker)
- Behold de 5 eksisterende (minst det). Se på hva som mangler av læringsspill.
- **Foreslå 10 nye spill** (kort beskrivelse, hva det trener, tid å bygge, passer det A1/A2 + dysleksi). Peter likte **galgespill** og **lyttespill**. Ikke bygg før Peter har valgt.
- Egen highscore per spill. Ingen ordpoeng.

## Sikkerhet og bugg (`sikkerhet`)
- Går gjennom diffen per fase mot `gjennomgang`: skills `bugreview` og `sikkerhetsanalyse` kan brukes.
- Sjekker: XSS fra AI-svar, proxy/Worker-validering, hemmeligheter i klientkode, localStorage-migrering og datatap, feil i nye lyd/vibrasjon-API-er, offline/PWA-cache, krasj, tilbakegang i tester, race conditions i økter.
- Retter selv på egen gren (kutt fra `gjennomgang` etter at området er merget), og rapporterer til hovedøkt. Rører ikke et område mens det området har en aktiv økt.

## Hovedøkt-ansvar
- Filkø for delte filer. Registrering av nye skjermer.
- Etter hver fase: konsistensrevisjon (grep etter avvik fra felles ramme, tekst, farger), skjermbilder, rapport til Peter.
- Peter spørres kun ved **veldig store ting**: fjerne/slå sammen øvelse, endre læringsmåte, endre lagrede data, merge/deploy. Da: kort, tydelig, dagligdagse ord.

## Statuslogg (hovedøkt oppdaterer)
- 2026-12-13: plan skrevet, `gjennomgang`-gren opprettet fra `main` (57a378c).
- 2026-12-13: fase 0 startet. Økter: `grunnmur` (Fable høy, gren gj-grunnmur), `ordforrad`/`skrive`/`grammatikk` (Sonnet, kun kartlegging), `spill` (Opus, kartlegging + 10 spillforslag). Appen kan ikke velge `source_branch` her, så økter kuttes fra `main` og tar `git merge --ff-only gjennomgang` som første steg. `gj-base` er en reserve-gren på samme commit.
- Neste: `sikkerhet` startes etter første område er merget. `uttale` og `snakk-hjem` startes i fase 2.
