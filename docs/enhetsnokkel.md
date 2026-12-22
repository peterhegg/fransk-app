# Personlig nøkkel per telefon

Hver telefon har sin egen nøkkel til Workeren (`fransk-proxy`). Den gamle app-nøkkelen ligger åpent i appens kode, så alle kan lese den. Den virker bare til den første personlige nøkkelen er laget.

Samme løsning som i Vin og vinyl (ADR-11 der).

## Koble til en telefon

Gjør dette i Terminal-appen på Macen, i prosjektmappen:

1. Kjør `npm run koble-telefon`.
2. Åpne appen på telefonen. Gå til Brukerprofil → Tilkobling.
3. Trykk «Skann koblingskode». Hold telefonen mot koden på skjermen.
4. Telefonen sier «Koblet til». Trykk Enter på Macen.

Flere enheter: gi hver sitt navn, for eksempel `npm run koble-telefon -- nettbrett`.

Mistet telefon: kjør kommandoen på nytt med samme navn. Da slutter den gamle nøkkelen å virke.

**Fra den første nøkkelen finnes, virker AI og opplesing bare på telefoner som er koblet til.** Øvelser og ordbank uten AI virker som før, også uten nett.

## Slik virker det

| Del | Hvor |
|---|---|
| Nøkkelformat og koblingslenke | `src/device-key/deviceKeyFormat.js` |
| Sjekken i Workeren | `src/device-key/deviceAuth.js` |
| Lagring på telefonen | `src/device-key/deviceKey.js` (`sprakappen-device-key`) |
| Alle kall til Workeren | `src/device-key/workerPost.js` |
| Meldingen «Telefonen er ikke koblet til» | `src/device-key/keyRequired.js`, `DeviceKeyHost.jsx` |
| Kortet i Brukerprofil | `src/device-key/DeviceKeySettings.jsx` |
| Skriptet på Macen | `scripts/koble-telefon.mjs` |

- Nøkkelen er 32 tilfeldige byte. Workeren har den som secret `DEVICE_KEY_<NAVN>`, telefonen i `localStorage`.
- Finnes minst én `DEVICE_KEY_*`, godtas bare de. En ødelagt nøkkel stenger døra, den åpner ikke for den gamle.
- Nøkkelen sendes i headeren `X-App-Token`. Den er aldri i en adresse til Workeren, i logg eller i en sikkerhetskopi, og den vises aldri.
- Feil eller manglende nøkkel gir 401 med koden `device_key_required`. Etter 20 slike i minuttet fra samme IP svarer Workeren 429. En god nøkkel rammes ikke. Telleren ligger i minnet til hver Worker-instans, så den bruker ikke av KV-kvoten.
- `POST /device-key` svarer `{ deviceKeys, valid }`. Den er POST fordi denne Workeren bare tar POST bak Origin-sjekken.
- Koblingslenken er `<appen>#koble=<nøkkel>`. Appen tar nøkkelen ut av adressen før noe annet leser den.
- En lenke kan åpne en nettleser som ikke deler data med den installerte appen. Derfor er skanning i appen hovedveien.
- Nøkkelen er felles for alle språk.

## Widgeten

Widgeten henter fortsatt data uten nøkkel (`GET /widget/<id>`). Å åpne et koblingsvindu krever samme nøkkel som resten.

Gjenstår: mens et vindu er åpent (30 minutter), får den første widgeten som spør, koblingen. En fremmed som spør akkurat da, kan få se streak-tallene.

## Fjerne den gamle nøkkelen (senere runde)

Vent til alle telefoner er koblet til. Slett så:

1. `src/device-key/legacyToken.js`.
2. Det som er merket `LEGACY_TOKEN` (finn det med `git grep LEGACY_TOKEN`): `deviceAuth.js`, `workerPost.js`, `vitest.config.js`, `cloudflare-worker.js` og `deploy.yml`.
3. `CLIENT_TOKEN` i Worker-testene: bruk en `DEVICE_KEY_*` i stedet.
4. `VITE_APP_TOKEN` i README, `.claude/launch.json` og eksempelfila for miljøvariabler (den endrer Peter selv).
5. Gjøres av Peter: Worker-secret `CLIENT_TOKEN` og GitHub-secret `VITE_APP_TOKEN`.
