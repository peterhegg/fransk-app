import { useState, useCallback, useRef } from "react";
import { useVoiceRecognition } from "./useVoiceRecognition.jsx";
import { useSpeechSynthesis } from "./useSpeechSynthesis.jsx";
import { proxyFetch, apiErrorText, SERVICE_UNREACHABLE_MSG } from "../api.js";
import { micErrorText } from "./useVoiceRecognition.jsx";
import { PROXY_URL } from "../constants.js";
import { logVoiceSession } from "../utils.jsx";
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

  const sendToApi = useCallback(async (userMessage) => {
    setStatus("thinking");
    setCurrentCorrection(null);
    pushMessage({ role: "user", content: userMessage });

    try {
      const res = await proxyFetch({
        history: historyRef.current.slice(-20),
        userMessage,
        language: langCode,
      }, { path: VOICE_PATH });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) { fail(apiErrorText(data, res.status)); return; }
      if (!data.reply) { fail(NO_REPLY_MSG); return; }

      pushMessage({ role: "assistant", content: data.reply });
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
      fail(SERVICE_UNREACHABLE_MSG);
    }
  }, [speak, fail]);

  const startListening = useCallback(() => {
    if (isSpeaking) stopSpeaking();
    setCurrentCorrection(null);
    setErrorMessage("");
    setStatus("listening");
    startRec((transcript, meta) => {
      if (!transcript.trim()) {
        // Nothing usable heard — don't send an empty turn to the API.
        if (meta?.error && meta.error !== "no-speech") fail(micErrorText(meta.error));
        else {
          setErrorMessage(micErrorText(meta?.error));
          setStatus("idle");
        }
        return;
      }
      sendToApi(transcript);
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
    stopRec();
    stopSpeaking();
  }, [stopRec, stopSpeaking]);

  const reset = useCallback(() => {
    if (historyRef.current.length > 0) logVoiceSession();
    stopSpeaking();
    historyRef.current = [];
    setHistory([]);
    setStatus("idle");
    setCurrentCorrection(null);
    setErrorMessage("");
    pendingCorrectionRef.current = null;
  }, [stopSpeaking]);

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
