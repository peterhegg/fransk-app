# Sikkerhet + bugs: to uavhengige runder (des 2026)

Runde 1 -> fiks (4196971, 8091805, aa8e29c) -> runde 2 på fikset kode -> fiks (d56e239, aa3230f, a7d8c72).
Runde 1: sikkerhet 0K/1H/6M/12L, bugs 1K/5H/9M/14L. Runde 2: sikkerhet 0K/0H/4M/13L, bugs 0K/2H/7M/12L.
Tester: 142 filer / 2396 grønne. Ingen funn er rapportert kritisk etter fiks.

## Åpne punkter (trenger Peters beslutning)
- VITE_APP_TOKEN ligger i offentlig bundle: løst i koden med personlig nøkkel per telefon (docs/enhetsnokkel.md). Virker fra den første nøkkelen er laget med `npm run koble-telefon`. Etterpå skal den gamle nøkkelen fjernes.
- Budsjett/kvoter i KV er ikke atomiske og fail-open ved KV-feil (Durable Object eller reserver før kall). Sett Spend limit i Anthropic Console.
- Widget-paring: «første GET vinner» + global paringsnøkkel lekker eierdata. Trenger engangskode/lenke.
- Flervalg vurderes med fuzzy checkQuizAnswer (App.jsx ~731) og «close»-semantikk i MultipleChoiceOnlyScreen: endrer øvelsesvurdering, krever godkjenning.
- getQuizOptions: kallsteder bør håndtere <2 alternativer (berører øvelser).
- Korrupt ordbank blokkerer all lagring til stash er gjenopprettet manuelt; mangler gjenopprettings-UI.
- setWords-updater-sideeffekter og import-tellere i WordsScreen/Grammatikkbanken.
- VAPID-e-post hardkodet i worker, actions ikke SHA-pinnet, 23 dev-sårbarheter (vite 8.0.13), nøkler uten prefiks (theme m.fl. på delt origin).
- android-widget/widget.js endret (tilfeldig ID): publisert artefakt må oppdateres via android-widget-builder.
