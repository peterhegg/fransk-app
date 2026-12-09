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
- Client recording: words auto-stop after 1.2 s of silence / 6 s max; sentences / 15 s max.

## Latency ⚠ (not measured)

Expect ~1–2 s for a short utterance (upload ≤ 0.5 MB + Azure). Measure with the spike page (it prints round-trip ms) and record here: `____ ms for a 2 s word`, `____ ms for a 6 s sentence`.

## Cost estimate ⚠ (not verified against the Azure price calculator)

Azure bills audio duration. Community figure ≈ US$1 per audio hour for pronunciation assessment; the F0 free tier gives 5 audio hours/month (unclear whether pronunciation assessment draws on it). Only the recorded clip is billed, not time spent listening. If ~40 % of a practice minute is recorded audio: ≈ **US$0.007 per practice minute** for Azure, plus Haiku coaching (~300 tokens in / 120 out ≈ US$0.001 per coached attempt, ≈ US$0.004 per practice minute). **≈ US$0.01 per practice minute, ≈ US$0.15 per 15-minute day** on a paid tier; likely US$0 on F0 at this volume (15 min/day × 40 % × 30 days ≈ 3 audio hours).

## Safeguards in the Worker

Same origin + `X-App-Token` as other routes; own per-minute IP bucket (30/min, separate from the Claude bucket); Azure timeout 12 s with one retry; **own daily cap** (1800 s of audio and 400 calls per Oslo day, KV key `azure:<date>`) independent of the US$1 Claude budget; `/pronounce/coach` (Claude Haiku) goes through the normal Claude budget + daily IP limit.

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
- Worker routes: 16 unit tests with mocked Azure/Anthropic `fetch` (`cloudflare-worker.test.js`).
- Review findings and fixes: `docs/uttalecoach-review.md`.
- **Not verified:** real Azure request/response, real scores, latency, iOS Safari recording (mp4/AAC path), real Claude coaching text.

## Verified against real Azure (fill in after step C)

| Item | Result |
|---|---|
| HTTP status / Phoneme granularity accepted | |
| fr-FR phoneme names present? | |
| `EnableMiscue` boolean accepted? | |
| Latency word / sentence | |
| Real scores for a deliberately bad pronunciation | |
