// WAV helpers for pronunciation scoring. Azure's short-audio endpoint wants
// 16 kHz mono 16-bit PCM; the Worker rejects anything else. No dependencies, so
// the spike page can import this file directly.
export const TARGET_RATE = 16000;

// Averages channels into one Float32Array.
export function mixToMono(channels) {
  if (channels.length === 1) return channels[0];
  const out = new Float32Array(channels[0].length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  return out;
}

// Linear-interpolation resampler. decodeAudioData on a 16 kHz AudioContext
// already resamples (with a proper filter); this is the fallback when it doesn't.
export function resample(samples, fromRate, toRate = TARGET_RATE) {
  if (fromRate === toRate) return samples;
  const ratio = fromRate / toRate;
  const length = Math.floor(samples.length / ratio);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, samples.length - 1);
    out[i] = samples[i0] + (samples[i1] - samples[i0]) * (pos - i0);
  }
  return out;
}

// Float32 [-1, 1] → 16-bit PCM WAV bytes (44-byte header + data).
export function encodeWav(samples, sampleRate = TARGET_RATE) {
  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const tag = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  tag(0, "RIFF"); v.setUint32(4, 36 + dataBytes, true); tag(8, "WAVE");
  tag(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  tag(36, "data"); v.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buf);
}

export function wavDurationSec(bytes) {
  return Math.max(0, (bytes.length - 44) / (TARGET_RATE * 2));
}

// Uint8Array → base64 without blowing the call stack on large buffers.
export function bytesToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// Decodes a MediaRecorder blob (webm/opus on Chrome, mp4/aac on Safari) into
// 16 kHz mono 16-bit WAV bytes.
// Silence around the clip: short words spoken right at the start or end of a
// take are otherwise easily missed by the recognizer (and by MediaRecorder's
// first/last frames). Costs under a second of Azure audio per attempt.
export const PAD_START_SEC = 0.3;
export const PAD_END_SEC = 0.5;

export function padSilence(samples, rate = TARGET_RATE, startSec = PAD_START_SEC, endSec = PAD_END_SEC) {
  const lead = Math.round(startSec * rate), tail = Math.round(endSec * rate);
  const out = new Float32Array(lead + samples.length + tail);
  out.set(samples, lead);
  return out;
}

export async function blobToWav(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let ctx;
  try { ctx = new Ctx({ sampleRate: TARGET_RATE }); } catch { ctx = new Ctx(); }
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
    const mono = resample(mixToMono(channels), decoded.sampleRate, TARGET_RATE);
    return encodeWav(padSilence(mono), TARGET_RATE);
  } finally {
    ctx.close?.();
  }
}
