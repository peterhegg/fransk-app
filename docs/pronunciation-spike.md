# Pronunciation spike — Azure Speech Pronunciation Assessment (fr-FR)

Status: **built and unit-tested against mocked Azure responses. Not yet verified against real Azure** (needs the user's Azure resource). Sections marked ⚠ are unverified assumptions to confirm with the steps below, then update this file.

## Request shape (implemented in `cloudflare-worker.js`, `callAzure`)

```
POST https://{AZURE_SPEECH_REGION}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=fr-FR&format=detailed
Ocp-Apim-Subscription-Key: {AZURE_SPEECH_KEY}
Content-Type: audio/wav; codecs=audio/pcm; samplerate=16000
Accept: application/json
Pronunciation-Assessment: base64(utf8(JSON))
<body: raw WAV bytes, 16 kHz mono 16-bit PCM>
```

`Pronunciation-Assessment` JSON (⚠ `EnableMiscue` as JSON boolean, not the string `"True"`; confirm Azure accepts it):

```json
{ "ReferenceText": "bonjour", "GradingSystem": "HundredMark", "Granularity": "Phoneme", "Dimension": "Comprehensive", "EnableMiscue": true }
```

- `Granularity`: `Phoneme` (words + phonemes), `Word`, or `FullText`. We ask for `Phoneme`; the response parser works whether or not phonemes come back.
- No prosody (`EnableProsodyAssessment`) — documented for en-US only.
- Fast Transcription API does **not** support pronunciation assessment; the short-audio endpoint above is the right one.

## Response shape expected (⚠ confirm field names with `probe.mjs`)

```json
{
  "RecognitionStatus": "Success",
  "Offset": 0, "Duration": 0, "DisplayText": "Bonjour.",
  "NBest": [{
    "Confidence": 0.9, "Lexical": "bonjour", "Display": "Bonjour.",
    "AccuracyScore": 71, "FluencyScore": 90, "CompletenessScore": 100, "PronScore": 78,
    "Words": [{
      "Word": "bonjour", "Offset": 5000000, "Duration": 7250000,
      "AccuracyScore": 71, "ErrorType": "None",
      "Phonemes": [{ "Phoneme": "b", "AccuracyScore": 80, "Offset": 0, "Duration": 0 }]
    }]
  }]
}
```

`RecognitionStatus` other than `Success` (`NoMatch`, `InitialSilenceTimeout`, …) → Worker returns 422 `no_speech`. Offsets/durations are 100-ns ticks; the Worker converts to seconds (`start`, `dur`) so the UI can replay one word.

Worker → client (normalized; see `normalizeAssessment`):
`{ ok, recognized, scores:{pron,accuracy,fluency,completeness}, words:[{word,accuracy,error,phonemes|null,start,dur}], hasPhonemes, durationSec }`
Errors are always JSON `{ error, code }` with codes `azure_unconfigured | azure_daily_limit | azure_error | no_speech | rate_limited | audio_invalid | audio_too_long | audio_too_short | bad_request | too_large`.

## fr-FR phoneme-level data — expected: word-level only ⚠

Microsoft Q&A threads (e.g. "Phonemes are not available for pronunciation recognition in French") say fr-FR returns **empty phoneme names by design**; syllable groups are en-US only. Not yet verified with a real key. Consequence for the design:

- The UI colour-codes **words** (always available).
- "Weak sounds" are derived from **phonemes when Azure returns names**, otherwise from **spelling patterns of low-scoring words** (`src/pronunciation/sounds.js`: r, nasal vowels, u/ou, eu, silent endings, liaison, j/ch, oi, gn/ill). Word accuracy is attributed to every sound category the word contains and aggregated over many attempts — noisy per attempt, informative over time.
- The Worker drops phonemes with empty names, so `hasPhonemes` is `false` if Azure sends empty names.

## Audio limits

- Short-audio REST: ≤ 60 s for recognition, **≤ 30 s for pronunciation assessment** (Microsoft docs). Worker caps at **20 s** (`MAX_AUDIO_SECONDS`) and **≥ 0.3 s**; 16 kHz mono 16-bit = 32 KB/s → ≤ 640 KB, ≈ 854 KB as base64 inside the JSON body (body cap 1.1 MB for all POST routes, read with a streaming cap).
- Client recording: words auto-stop after 1 s of silence / 6 s max; sentences after 1.5 s / 15 s max.
- Recognition vs. reference: with `EnableMiscue: true` Azure's free recognition decides what was said, so a word it hears as something else («train» → "trin") is an Omission scored 0, or the take is NoMatch. The Worker therefore scores single words against the reference (`EnableMiscue: false`, `interactive` endpoint), and retries a sentence once that way when it comes back NoMatch or with every word omitted (the retry counts as a call).
- Short words: the client pads every clip with 0.3 s silence before and 0.5 s after, and sends any take whose peak level passed 0.005 (speech threshold 0.012), so a quick, soft word like «train» is left to Azure instead of being dropped as silence. `no_speech` replies carry Azure's `recognitionStatus`; `NoMatch` gets its own message («fant ikke ordet») instead of «hørte ikke noe».

## Latency ⚠ (not measured)

Expect ~1–2 s for a short utterance (upload ≤ 0.5 MB + Azure). Measure with the spike page (it prints round-trip ms) and record here: `____ ms for a 2 s word`, `____ ms for a 6 s sentence`.

## Cost estimate ⚠ (not verified against the Azure price calculator)

Azure bills audio duration. Community figure ≈ US$1 per audio hour for pronunciation assessment; the F0 free tier gives 5 audio hours/month (unclear whether pronunciation assessment draws on it). Only the recorded clip is billed, not time spent listening. If ~40 % of a practice minute is recorded audio: ≈ **US$0.007 per practice minute** for Azure, plus Haiku coaching (~300 tokens in / 120 out ≈ US$0.001 per coached attempt, ≈ US$0.004 per practice minute). **≈ US$0.01 per practice minute, ≈ US$0.15 per 15-minute day** on a paid tier; likely US$0 on F0 at this volume (15 min/day × 40 % × 30 days ≈ 3 audio hours).

## Safeguards in the Worker

Same origin + `X-App-Token` as other routes; own per-minute IP bucket (30/min, separate from the Claude bucket); Azure timeout 12 s with one retry; **own daily cap** (1800 s of audio and 400 calls per Oslo day, KV key `azure:<date>`) and **monthly cap** (4.5 h, KV key `azure-month:<YYYY-MM>`), both independent of the US$1 Claude budget; `/pronounce/coach` (Claude Haiku) goes through the normal Claude budget + daily IP limit.

## Feedback rules (coach result view)

`src/pronunciation/feedback.js` decides what is shown; the Worker enforces the same limits for Claude's text.

- Three steps, words first, score small: **✓ Bra!** (≥ 85), **Nesten!** (60–84), **✗ Øv mer** (< 60), then "80 av 100". No per-word numbers on the chips (they were word accuracy, which differs from the overall PronScore and confused).
- ≥ 85: short praise, no tips, "Neste" is the main button.
- 60–84: ONE line about the word that pulled the score down most, max 12 words. < 60: the same plus "Hør sakte, og prøv igjen."
- Under 85 on the first try "Prøv igjen" is the main button. A better score on the same text shows "Bedre enn sist: 66 → 80".
- Hør / Sakte / ▶ Deg buttons sit right under the tip for that word.
- Only measured data drives the tip. Word score only (expected for fr-FR): "Hør «porter» sakte, og si det etter. Si: portæ." (app phonetic). Claude is called only when Azure returned named phonemes for the weak word, and gets only the weak words, their phoneme scores and the profile level.
- Profile level sets the number of tips: A1 and A1/A2 → 1, A2 → 2, higher → 3. Extra lines (more Claude tips, or a general "Vanlig for nordmenn" hint from spelling) sit behind a closed "Vis mer".
- Never word-stress advice: filtered by regex in both Worker and app. Never more than 12 words per tip: clamped in both.

## Azure usage meter

- **Counters (KV, Oslo time, value `calls,seconds`):** `azure:<YYYY-MM-DD>` per day (TTL ~25 h) and `azure-month:<YYYY-MM>` per month (TTL ~35 days). Every Azure call counts as a call, also failed ones and debug probes; audio seconds are added when Azure answers 200.
- **Limits:** per day 1800 s and 400 calls (`AZURE_DAILY_SECONDS`, `AZURE_DAILY_CALLS`) → code `azure_daily_limit`. Per month `AZURE_MONTHLY_SECONDS` = 4.5 h (16200 s) → code `azure_monthly_limit`. The monthly value is a margin under the F0 free tier's assumed 5 audio hours/month and has not been checked against the Azure portal; it is one constant at the top of `cloudflare-worker.js`. Both codes are HTTP 429 and make the app fall back to "Ikke uttalescore".
- **Route:** `POST /pronounce/usage` (same token and origin checks, own rate bucket 20/min, not behind the Claude budget) → `{ today: { calls, seconds, callsLimit, secondsLimit }, month: { calls, seconds, secondsLimit } }`.
- **In the app:** "📊 Svake lyder" (from Si ordet / Si setningen) shows "Azure denne måneden: 1,2 av 4,5 t" and "I dag: 3 av 30 min". The same meter is in the diagnostics box. Under the record button it appears only when a limit is at 80 % or more. Against a Worker without the route it stays hidden.
- **The numbers are the Worker's own count**, not Azure's billing meter. They can differ from the Azure portal: other use of the same key is not seen, KV counters are not atomic, Azure may round or bill differently, and the month counter started when this was deployed (seeded with that day's count).

## Spike steps

### A. Create the Azure Speech resource (once, ~5 min)

1. portal.azure.com → **Create a resource** → search **Speech** → *Speech* (Azure AI services) → Create.
2. Subscription/resource group: any. **Region: West Europe** (or Sweden Central / Norway East — any EU region; must match `AZURE_SPEECH_REGION` in `wrangler.toml`, default `westeurope`). **Pricing tier: Free F0** (or S0 if F0 is unavailable).
3. Create → **Go to resource** → **Keys and Endpoint**. Copy **KEY 1** (never paste it in chat or commit it). Note **Location/Region** (e.g. `westeurope`).

### B. Give the Worker the key

```bash
cd <repo> && npx wrangler secret put AZURE_SPEECH_KEY
```

Paste KEY 1 at the prompt. Region is the plain var `AZURE_SPEECH_REGION` in `wrangler.toml` — edit it if you did not pick `westeurope`.

### C. Test locally (optional but recommended before deploy)

1. Create `.dev.vars` in the repo root (git-ignored):
   ```
   CLIENT_TOKEN=any-local-token
   ANTHROPIC_API_KEY=<your key>
   AZURE_SPEECH_KEY=<KEY 1>
   AZURE_SPEECH_REGION=westeurope
   DEV_ORIGIN=http://localhost:8000
   ```
2. Terminal 1: `npx wrangler dev` (serves on :8787). Terminal 2: `python3 -m http.server 8000` in the repo root.
3. Open `http://localhost:8000/scripts/pronunciation-spike/index.html`, enter the token, record a sentence, read the JSON and the printed round-trip time.
4. Raw Azure response (to settle the ⚠ items): download the WAV from the page, then
   ```bash
   read -s AZURE_SPEECH_KEY && export AZURE_SPEECH_KEY   # paste KEY 1, Enter — keeps it out of shell history
   AZURE_SPEECH_REGION=westeurope node scripts/pronunciation-spike/probe.mjs spike.wav "Bonjour, je voudrais un café." Phoneme
   ```
   Check: HTTP 200? `Phoneme` accepted? Are `Words[].Phonemes[].Phoneme` non-empty? `EnableMiscue` accepted?

### D. Deploy

```bash
npx wrangler deploy
```

(The app's `VITE_PROXY_URL` / `VITE_APP_TOKEN` stay as they are.)

## Verified locally without Azure (2026-12-09)

- Chromium, fake microphone stream → `MediaRecorder` → `decodeAudioData` → WAV: header is RIFF/WAVE, 1 channel, 16000 Hz, 16-bit; a ~3 s clip is ≈ 96 KB (≈ 128 KB base64). Silence auto-stop fires.
- Full UI flow against **mocked** `/pronounce` + `/pronounce/coach` responses: consent notice → record → word chips → per-word replay (Web Audio, so the page CSP needs no `media-src`) → coaching → weak-sounds panel → fallback banner on `azure_daily_limit`.
- Worker routes: unit tests with mocked Azure/Anthropic `fetch` (`cloudflare-worker.test.js`), including the debug mode.
- Diagnostics box: checked in Chromium with a fake microphone and mocked Worker replies (debug reply, Worker without debug, Azure 400 with probes, copy to clipboard).
- Review findings and fixes: `docs/uttalecoach-review.md`.
- **Not verified:** real Azure request/response, real scores, latency, iOS Safari recording (mp4/AAC path), real Claude coaching text.

## In-app diagnostics (no terminal, no DevTools)

Hidden, off by default. Needs a Worker deployed with the `debug` mode of `/pronounce` (`npx wrangler deploy`).

1. Open **Si ordet** or **Si setningen** in the app.
2. Hold a finger on the line "🔒 Opptaket sendes til Microsoft Azure …" for 2 seconds → a "🛠 Diagnostikk" box appears. (Same as setting localStorage `fransk-debug-pronunciation` = `1`.)
3. Record one word, then one sentence. For the last row of the table: say one sentence badly on purpose.
4. Tap **📋 Kopier diagnostikk** and paste the text into the chat. It holds the last three attempts; raw Azure fields only for the latest. No keys, tokens or headers are in it.
5. **Slå av** in the box turns it off again.

What it shows per attempt: Worker HTTP status, Azure HTTP status and attempts, whether Azure accepted `Granularity: Phoneme` and `EnableMiscue`, whether `Words[].Phonemes` is empty or filled (and whether the phonemes have names), where the scores sit, latency (client round trip / Worker / Azure), audio length and size, recorder format, coach call status, and the trimmed raw Azure JSON.

How it works:
- Client sends `debug: true` in the `/pronounce` body only while the flag is on. Same token/origin/rate limit/daily cap as normal calls.
- Worker adds `debug: { sent, azure: { status, ms, attempts, errorBody? }, accepted, probes, audio, found, raw, workerMs }` to its normal reply (also on errors). `raw` is the Azure JSON cut to 8 items per array and 80 characters per string.
- Only in debug mode: if Azure answers 400, the Worker retries up to three simpler requests (without `EnableMiscue`, `Granularity: Word`, both) to show which parameter Azure rejects. Each counts against the daily call cap. Normal mode never does this.
- Against a Worker without debug mode the box says "Worker debug mangler" and still shows the client-side numbers.
- While the box is on, a failing call does not switch to the "Ikke uttalescore" fallback, so the failure stays readable.

### What to change in the coach, depending on the result (not done yet)

| Diagnostics say | Change |
|---|---|
| `Words[].Phonemes` filled with names | Nothing in the Worker. Weak sounds then come from real phoneme scores (`soundOfPhoneme` already handles this); check that its phoneme table matches the names Azure uses. |
| Phonemes filled, scores but **no names** (expected for fr-FR) | Keep word-level colouring. Optional: use the lowest phoneme score's position inside the word to point at "start / middle / end of the word". Otherwise send `Granularity: Word` to make replies smaller. |
| `Words[].Phonemes` empty | Send `Granularity: Word`; drop the phoneme branch in `normalizeAssessment`. Weak sounds stay spelling-based. |
| `EnableMiscue` rejected (probe "without EnableMiscue" is the one that works) | Remove it from `ASSESSMENT_PARAMS`; omitted/inserted words are then not reported, so the coach should compare `recognized` with the reference text itself. |
| Scores in `NBest[0].PronunciationAssessment` instead of `NBest[0]` | Nothing: `normalizeAssessment` reads both. |
| Azure latency above ~3 s for a word | Lower `AZURE_TIMEOUT_MS`, drop the retry for words. |

## Verified against real Azure (fill in from the pasted diagnostics)

| Item | Result |
|---|---|
| HTTP status / Phoneme granularity accepted | |
| fr-FR phoneme names present? | |
| `EnableMiscue` boolean accepted? | |
| Latency word / sentence | |
| Real scores for a deliberately bad pronunciation | |
