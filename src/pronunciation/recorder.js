// Microphone capture with simple silence auto-stop. Returns 16 kHz mono WAV.
import { blobToWav, wavDurationSec } from "./wav.js";

const SPEECH_RMS = 0.012;  // above this counts as speech (iOS noise suppression keeps levels low)
const MAYBE_SPEECH_RMS = 0.005; // below this the take is treated as silence and not sent
const POLL_MS = 80;

// Rejects with an Error whose `code` is "not-allowed" | "audio-capture" (no input device) |
// "unsupported" | "start-failed" (anything else); the original error is kept as `cause`.
const fail = (e, code) => Object.assign(new Error(e?.message || "mic", { cause: e }), { code, cause: e });
const NO_DEVICE = new Set(["NotFoundError", "DevicesNotFoundError", "OverconstrainedError"]);
export async function startRecording({ maxSeconds = 8, silenceMs = 1200, onLevel, onAutoStop } = {}) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    throw Object.assign(new Error("unsupported"), { code: "unsupported" });
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    const denied = e?.name === "NotAllowedError" || e?.name === "SecurityError";
    throw fail(e, denied ? "not-allowed" : NO_DEVICE.has(e?.name) ? "audio-capture" : "start-failed");
  }

  const chunks = [];
  let recorder, actx, analyser;
  let poll = null;
  let maxTimer = null;
  const releaseCapture = () => {
    clearInterval(poll);
    clearTimeout(maxTimer);
    stream.getTracks().forEach(t => t.stop());
    try { actx?.close?.(); } catch {}
  };
  let recorderFailed = false;
  try {
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    recorder.onerror = () => { recorderFailed = true; };

    // Level meter + silence detection run on a separate analysis context.
    const Ctx = window.AudioContext || window.webkitAudioContext;
    actx = new Ctx();
    analyser = actx.createAnalyser();
    analyser.fftSize = 1024;
    actx.createMediaStreamSource(stream).connect(analyser);
  } catch (e) {
    releaseCapture();
    throw fail(e, e?.name === "NotSupportedError" ? "unsupported" : "start-failed");
  }
  const buf = new Float32Array(analyser.fftSize);
  // Created after an await, so iOS may leave this context suspended. Then the
  // meter reads silence: never auto-stop on it and never call the take "silent".
  actx.resume?.().catch(() => {});
  let meterWorked = false;

  let heardSpeech = false;
  let peakRms = 0;
  let lastSpeechAt = Date.now();
  let finished = false;
  const startedAt = Date.now();

  const cleanup = releaseCapture;

  const finish = () => new Promise((resolve, reject) => {
    if (finished) { reject(new Error("already-stopped")); return; }
    finished = true;
    cleanup();
    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        if (recorderFailed || !blob.size) throw new Error("empty");
        const wav = await blobToWav(blob);
        resolve({
          // A short or soft word may never cross SPEECH_RMS between two polls:
          // anything above MAYBE_SPEECH_RMS is still sent and left to Azure.
          wav, durationSec: wavDurationSec(wav), heardSpeech: heardSpeech || peakRms >= MAYBE_SPEECH_RMS || !meterWorked,
          info: { mimeType: blob.type, blobBytes: blob.size, meterWorked, peakRms: Math.round(peakRms * 1000) / 1000 }, // diagnostics only
        });
      } catch (e) { reject(e); }
    };
    if (recorder.state !== "inactive") recorder.stop(); else recorder.onstop();
  });

  let autoPromise = null;
  const autoStop = () => {
    if (finished) return;
    autoPromise = finish();
    autoPromise.catch(() => {});
    onAutoStop?.(autoPromise);
  };

  poll = setInterval(() => {
    if (actx.state !== "running") return; // no level data: manual stop / max timer only
    meterWorked = true;
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    if (rms > peakRms) peakRms = rms;
    onLevel?.(Math.min(1, rms * 6));
    if (rms > SPEECH_RMS) { heardSpeech = true; lastSpeechAt = Date.now(); }
    else if (heardSpeech && Date.now() - lastSpeechAt >= silenceMs) autoStop();
    else if (!heardSpeech && Date.now() - startedAt > 4000 + silenceMs) autoStop(); // never spoke
  }, POLL_MS);
  maxTimer = setTimeout(autoStop, maxSeconds * 1000);

  try { recorder.start(); } catch (e) {
    releaseCapture();
    throw fail(e, e?.name === "NotSupportedError" ? "unsupported" : "start-failed");
  }

  return {
    // Resolves with { wav, durationSec, heardSpeech }; if auto-stop already fired, returns that result.
    stop: () => (autoPromise || finish()),
    cancel: () => { if (!finished) { finished = true; cleanup(); try { recorder.stop(); } catch {} } },
  };
}
