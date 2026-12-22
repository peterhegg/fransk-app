# L'Atelier (Språkappen)

Personlig språkapp for én norsk elev (A1/A2, dysleksi): **fransk** og **sveitsertysk** (Schweizer Hochdeutsch). React + Vite, installerbar PWA, AI-tutor via Claude.

## Arkitektur

```
Nettleser (GitHub Pages, PWA) → Cloudflare Worker (fransk-proxy) → Anthropic API
                                        └─ KV: rate limits, push-abonnement, widget-data
```

- Ingen backend utover Worker. API-nøkkelen ligger kun som Worker-secret.
- Brukerdata (ord, fremgang, profil) ligger i `localStorage`, adskilt per språk (`src/storage-namespace.js`). Ta **sikkerhetskopi** i Brukerprofil → «Lagre kopi».
- Tale bruker nettleserens Web Speech API (`src/tts.js`, `src/hooks/useVoiceRecognition.jsx`).

## Kommandoer

```bash
npm run dev      # utviklingsserver
npm run build    # produksjonsbygg
npm run lint     # ESLint
npm test         # vitest (app + Worker)
npm run koble-telefon   # gir en telefon sin egen nøkkel (kjøres i Terminal-appen)
```

Appen ligger under base-stien `/fransk-app/` (se `vite.config.js`). Dev-server: **http://localhost:5173/fransk-app/** — `http://localhost:5173/` alene viser ikke appen. `.claude/launch.json` starter serveren med `--strictPort` på 5173 (feiler heller enn å falle til 5174 hvis porten er opptatt); naviger til `/fransk-app/` etter oppstart.

## Miljøvariabler og secrets

| Navn | Hvor | Bruk |
|---|---|---|
| `VITE_PROXY_URL` | `.env` / GitHub secret | Worker-URL |
| `VITE_APP_TOKEN` | `.env` / GitHub secret | Den gamle, delte app-nøkkelen (offentlig i bundle). Virker bare til den første `DEVICE_KEY_*` finnes |
| `DEVICE_KEY_<NAVN>` | Worker secret, laget av `npm run koble-telefon` | Personlig nøkkel per telefon, se [docs/enhetsnokkel.md](docs/enhetsnokkel.md) |
| `VITE_VAPID_PUBLIC_KEY` | `.env` / GitHub secret | Web Push |
| `ANTHROPIC_API_KEY`, `CLIENT_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Worker secrets (`wrangler secret put`) | Server-side |

Se `.env.example`. Sett også en **spend limit** i Anthropic Console.

## Lokal utvikling mot Worker

Worker (`cloudflare-worker.js`) svarer kun hvis `Origin`-headeren er `https://peterhegg.github.io` (hardkodet `PROD_ORIGIN`) eller lik Worker-variabelen **`DEV_ORIGIN`** (valgfri, ikke satt i `wrangler.toml`). Ellers 403, og nettleseren rapporterer CORS-feil. `http://localhost:5173` er derfor avvist av den deployede Workeren. Origin må matche eksakt (skjema + vert + port; `127.0.0.1` ≠ `localhost`).

**Anbefalt: egen lokal Worker (rører ikke produksjon).** Wrangler kjører Workeren lokalt med simulert KV (rate limits/budsjett er adskilt fra prod). Wrangler er ikke prosjektavhengighet; bruk global `wrangler` eller `npx wrangler`.

1. Lag `.dev.vars` i repo-roten (gitignorert — lim inn din egen nøkkel selv, aldri commit den; bruk en nøkkel med lav spend limit):

   ```
   ANTHROPIC_API_KEY=<din Anthropic-nøkkel>
   CLIENT_TOKEN=dev-local-token
   DEV_ORIGIN=http://localhost:5173
   ```

   `CLIENT_TOKEN` er et vilkårlig engangstoken for lokal bruk — bruk **ikke** prod-tokenet.

2. Start Workeren (port 8787): `npx wrangler dev`. Ikke bruk `--remote` (da brukes ekte KV).
3. Start appen med shell-variabler som overstyrer `.env`-filer (Vite lar prosessmiljøet vinne):

   ```bash
   VITE_PROXY_URL=http://localhost:8787 VITE_APP_TOKEN=dev-local-token npm run dev
   ```

**Alternativ: tillat localhost på den deployede Workeren.** Cloudflare-dashboard → Workers → `fransk-proxy` → Settings → Variables → legg til `DEV_ORIGIN` = `http://localhost:5173`. Bruk deretter prod-verdiene i din egen `.env`. Ulemper: utvider prod-CORS (en gyldig nøkkel er fortsatt påkrevd), AI-kall teller mot prod-budsjettet, og variabelen kan forsvinne ved neste `wrangler deploy` (CI) med mindre `keep_vars = true` settes. Fjern variabelen når du er ferdig.

**Nytt git worktree:** `.env` er gitignorert og følger ikke med. Uten den er `VITE_PROXY_URL` tom (CSP-advarsel i konsollen, AI-kall feiler). Kopier `.env` fra hovedkatalogen selv, eller bruk shell-variablene over.

Ikke legg ekte tokens/nøkler i repoet. `.dev.vars` og `*.local` er gitignorert.

## Deploy

- **App:** push til `main` → GitHub Actions (lint, test, bygg) → GitHub Pages.
- **Worker:** `wrangler login` og `wrangler deploy` (bruker `wrangler.toml`). Valgfritt: sett repo-variabel `WORKER_AUTO_DEPLOY=true` og secrets `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` for automatisk deploy (`.github/workflows/deploy-worker.yml`).

## Bilder

Dekorative kortbilder (Hjem) er selvhostet i `public/img/photos/<unsplash-id>.webp` (700×440 WebP, ~1,9 MB totalt; Unsplash-lisensen tillater gjenbruk). De refereres via `photo(id)` i `src/photos.js` (bruker `import.meta.env.BASE_URL`). De er **ikke** med i SW-precache (`globIgnores` i `vite.config.js`); `src/sw.js` cacher dem ved første visning (cache-first, `photos-v1`, maks 60). Mangler eller feiler et bilde, vises en CSS-gradient. Nytt bilde: last ned `https://images.unsplash.com/photo-<id>?w=700&h=440&fit=crop&q=60&fm=webp` til `public/img/photos/<id>.webp` (hold filen under ~75 kB).

## Struktur

```
src/
  App.jsx, main.jsx      rot, routing, feilgrense
  api.js                 proxyFetch mot Worker (token, timeout)
  tts.js                 felles tekst-til-tale
  backup.js              JSON-backup/restore
  utils.jsx              ord, poeng, repetisjon, streak, dato
  languages/             fr.js, de-ch.js (språkmoduler)
  screens/, components/  skjermer og øvelser (sjeldne skjermer er lazy)
  hooks/                 tale, samtale, push, tema
cloudflare-worker.js     proxy, /voice, push, widget
```

## Kjente begrensninger

- Hele vokabularet (begge språk) ligger i hovedbundlen.
- Delt app-token er ikke ekte autentisering; Worker beskyttes av rate limits og daglig budsjett.
- Uttalevurdering sammenligner transkripsjon, den måler ikke uttale.
