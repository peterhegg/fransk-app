// Tiny feature check, safe to import from the main bundle (no recording code).
export function recordingSupported() {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && (window.AudioContext || window.webkitAudioContext));
}
