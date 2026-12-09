// THROWAWAY: sends a WAV straight to Azure and prints the RAW response, so the
// real response shape (and whether fr-FR returns phoneme names) can be checked.
//
//   read -s AZURE_SPEECH_KEY && export AZURE_SPEECH_KEY   # keeps the key out of shell history
//   AZURE_SPEECH_REGION=westeurope \
//     node scripts/pronunciation-spike/probe.mjs spike.wav "Bonjour, je voudrais un café." [Phoneme|Word|FullText]
//
// The key is read from the environment only; nothing is stored or logged.
import { readFileSync } from "node:fs";

const [file, referenceText, granularity = "Phoneme"] = process.argv.slice(2);
const { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region } = process.env;
if (!file || !referenceText || !key || !region) {
  console.error("usage: AZURE_SPEECH_KEY=… AZURE_SPEECH_REGION=… node probe.mjs <16kHz-mono.wav> <referenceText> [Phoneme|Word|FullText]");
  process.exit(1);
}
const params = { ReferenceText: referenceText, GradingSystem: "HundredMark", Granularity: granularity, Dimension: "Comprehensive", EnableMiscue: true };
const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=fr-FR&format=detailed`;
const t0 = performance.now();
const res = await fetch(url, {
  method: "POST",
  headers: {
    "Ocp-Apim-Subscription-Key": key,
    "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
    Accept: "application/json",
    "Pronunciation-Assessment": Buffer.from(JSON.stringify(params)).toString("base64"),
  },
  body: readFileSync(file),
});
console.log(`HTTP ${res.status} in ${Math.round(performance.now() - t0)} ms (request header params: ${JSON.stringify(params)})`);
console.log(await res.text());
