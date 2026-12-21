import { useState, useCallback, useRef } from "react";
import { useVoiceRecognition } from "./useVoiceRecognition.jsx";
import { useSpeechSynthesis } from "./useSpeechSynthesis.jsx";
import { proxyFetch, apiErrorText, SERVICE_UNREACHABLE_MSG } from "../api.js";
import { micErrorText } from "./useVoiceRecognition.jsx";
import { PROXY_URL } from "../constants.js";
import { logSpeakingAnswer } from "../utils.jsx";
import { langCode } from "../content.js";

// The proxy URL may or may not end with a slash.
const VOICE_PATH = PROXY_URL?.endsWith("/") ? "voice" : "/voice";
const NO_REPLY_MSG = "Fikk ikke svar. Prøv igjen.";

export function useConversation() {
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState("idle"); // "idle" | "listening" | "thinking" | "speaking" | "error"
  const [currentCorrection, setCurrentCorrection] = useState(null);
  const [errorMessage, setErrorMessage] = useState(""); // stays until the next try
  const [estimatedLevel] = useState("A2");

  const historyRef = useRef([]);
  const pendingCorrectionRef = useRef(null);
  // Bumped whenever the conversation is reset or the screen is left, so a reply that
  // arrives afterwards is dropped instead of being spoken or added to the history.
  const epochRef = useRef(0);
  const abortRef = useRef(null);

  const { startListening: startRec, stopListening: stopRec } = useVoiceRecognition();
  const { speak, stop: stopSpeaking, isSpeaking } = useSpeechSynthesis();

  const pushMessage = (msg) => {
    historyRef.current = [...historyRef.current, msg];
    setHistory([...historyRef.current]);
  };

  const fail = useCallback((message) => {
    setErrorMessage(message);
    setStatus("error");
    setTimeout(() => setStatus(s => (s === "error" ? "idle" : s)), 3000);
  }, []);

  const cancelPending = useCallback(() => {
    epochRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const sendToApi = useCallback(async (userMessage) => {
    const epoch = epochRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("thinking");
    setCurrentCorrection(null);
    pushMessage({ role: "user", content: userMessage });

    try {
      const res = await proxyFetch({
        // The proxy appends userMessage itself, so leave out the one just pushed.
        history: historyRef.current.slice(-21, -1),
        userMessage,
        language: langCode,
      }, { path: VOICE_PATH, signal: controller.signal });

      const data = await res.json().catch(() => ({}));
      if (epoch !== epochRef.current) return;
      if (!res.ok) { fail(apiErrorText(data, res.status)); return; }
      if (!data.reply) { fail(NO_REPLY_MSG); return; }

      pushMessage({ role: "assistant", content: data.reply });
      logSpeakingAnswer();
      pendingCorrectionRef.current = data.correction || null;

      setStatus("speaking");
      speak(data.reply, {
        onEnd: () => {
          setStatus("idle");
          if (pendingCorrectionRef.current) {
            setCurrentCorrection(pendingCorrectionRef.current);
            pendingCorrectionRef.current = null;
          }
        },
      });
    } catch {
      if (epoch !== epochRef.current) return;
      fail(SERVICE_UNREACHABLE_MSG);
    }
  }, [speak, fail]);

  const startListening = useCallback(() => {
    if (isSpeaking) stopSpeaking();
    setCurrentCorrection(null);
    setErrorMessage("");
    setStatus("listening");
    startRec((transcript, meta) => {
      // The recognizer joins its alternatives with "|"; the first is the best guess.
      const best = transcript.split("|")[0].trim();
      if (!best) {
        // Nothing usable heard — don't send an empty turn to the API.
        if (meta?.error && meta.error !== "no-speech") fail(micErrorText(meta.error));
        else {
          setErrorMessage(micErrorText(meta?.error));
          setStatus("idle");
        }
        return;
      }
      sendToApi(best);
    });
  }, [isSpeaking, stopSpeaking, startRec, sendToApi, fail]);

  const stopListening = useCallback(() => {
    stopRec();
  }, [stopRec]);

  // Lets the UI interrupt Pierre mid-sentence (unlike stopListening, which
  // only stops speech recognition — irrelevant while status is "speaking").
  const interruptSpeaking = useCallback(() => {
    stopSpeaking();
    setStatus("idle");
  }, [stopSpeaking]);

  // Unmount cleanup: stop the underlying engines only — no state updates,
  // since the component driving them is already gone.
  const stopAll = useCallback(() => {
    cancelPending();
    stopRec();
    stopSpeaking();
  }, [cancelPending, stopRec, stopSpeaking]);

  const reset = useCallback(() => {
    cancelPending();
    stopSpeaking();
    historyRef.current = [];
    setHistory([]);
    setStatus("idle");
    setCurrentCorrection(null);
    setErrorMessage("");
    pendingCorrectionRef.current = null;
  }, [cancelPending, stopSpeaking]);

  return {
    history,
    status,
    currentCorrection,
    errorMessage,
    estimatedLevel,
    startListening,
    stopListening,
    interruptSpeaking,
    stopAll,
    reset,
  };
}
