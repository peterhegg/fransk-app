import { useState, useRef, useCallback, useEffect } from "react";
import { speechLocale } from "../content.js";

const ERROR_TEXT = {
  "not-allowed": "Mikrofontilgang er blokkert. Tillat mikrofon i nettleserinnstillingene.",
  "service-not-allowed": "Mikrofontilgang er blokkert. Tillat mikrofon i nettleserinnstillingene.",
  "audio-capture": "Fant ingen mikrofon.",
  network: "Ingen kontakt med talegjenkjenningen. Sjekk nettet og prøv igjen.",
  "no-speech": "Ingenting ble fanget opp — si det litt høyere.",
  unsupported: "Talegjenkjenning støttes ikke i denne nettleseren.",
  "start-failed": "Mikrofonen startet ikke. Prøv igjen.",
};

// How long to wait for the browser before giving up. The start limit is generous
// so a permission prompt can be answered first.
export const START_TIMEOUT_MS = 10000;
export const END_TIMEOUT_MS = 4000; // stop() was called but onend never came
export const ERROR_END_TIMEOUT_MS = 1000; // onerror without onend

export function micErrorText(code) {
  return code ? (ERROR_TEXT[code] || "Talegjenkjenning feilet. Prøv igjen.") : "";
}

function detach(r) {
  if (!r) return;
  r.onresult = r.onstart = r.onerror = r.onend = null;
  try { r.abort(); } catch {}
}

export function useVoiceRecognition() {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);
  const sessionRef = useRef(null); // the running recognition: { stop, cancel }

  const startListening = useCallback((onResult, {
    timeoutMs = 7000,
    hintWord = null,
    shouldStopEarly = null,
    continuous = true,
    accumulateFinals = false,
    silenceMs = 2000,
  } = {}) => {
    sessionRef.current?.cancel();
    sessionRef.current = null;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setStatus("unsupported");
      setError("unsupported");
      onResult("", { error: "unsupported" });
      return;
    }

    setError(null);
    let r = null;
    let errorCode = null;
    let started = false;
    let stopRequested = false;
    let done = false;
    let timer = null;
    let silenceTimer = null;
    let watchdog = null; // fires if the browser stays silent
    let finalTranscript = "";
    let bestInterim = "";
    const accumulatedFinals = [];

    const clearTimers = () => {
      clearTimeout(timer);
      clearTimeout(silenceTimer);
      clearTimeout(watchdog);
    };

    // Every path ends here exactly once, so the caller always gets an answer.
    const finish = () => {
      if (done) return;
      done = true;
      clearTimers();
      setStatus("idle");
      const result = accumulateFinals
        ? (accumulatedFinals.join(" ") || bestInterim)
        : (finalTranscript || bestInterim);
      const code = errorCode
        || (result.trim() ? null : started || stopRequested ? "no-speech" : "start-failed");
      setError(code);
      onResult(result, { error: code });
    };

    const giveUpAfter = (ms) => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => { detach(r); finish(); }, ms);
    };

    const stop = () => {
      if (done) return;
      stopRequested = true;
      clearTimeout(timer);
      clearTimeout(silenceTimer);
      giveUpAfter(END_TIMEOUT_MS);
      try { r.stop(); } catch { detach(r); finish(); }
    };

    const cancel = () => {
      done = true;
      clearTimers();
      detach(r);
    };

    const fail = () => {
      detach(r);
      errorCode = "start-failed";
      finish();
    };

    const markStarted = () => {
      if (started || stopRequested) return;
      started = true;
      clearTimeout(watchdog);
      setStatus("listening");
      timer = setTimeout(stop, timeoutMs);
    };

    try {
      r = new SR();
      r.lang = speechLocale;
      r.continuous = continuous;
      r.interimResults = true;
      r.maxAlternatives = 5;
    } catch {
      fail();
      return;
    }

    // Grammar hint — massively improves short-word recognition
    if (hintWord) {
      const GL = window.SpeechGrammarList || window.webkitSpeechGrammarList;
      if (GL) {
        try {
          const grammar = `#JSGF V1.0; grammar word; public <word> = ${hintWord};`;
          const list = new GL();
          list.addFromString(grammar, 1);
          r.grammars = list;
        } catch { /* optional hint */ }
      }
    }

    r.onresult = (e) => {
      markStarted();
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const alts = Array.from(e.results[i]).map(a => a.transcript);
        if (e.results[i].isFinal) {
          if (accumulateFinals) {
            // Accumulate finals; reset silence timer after each recognized chunk
            accumulatedFinals.push(alts[0].trim());
            clearTimeout(silenceTimer);
            silenceTimer = setTimeout(stop, silenceMs);
          } else {
            finalTranscript = alts.join("|");
            stop();
          }
          return;
        } else {
          if (alts[0] && alts[0].trim().length > 0) {
            bestInterim = alts.join("|");
            if (shouldStopEarly && shouldStopEarly(bestInterim)) {
              finalTranscript = bestInterim;
              stop();
              return;
            }
          }
        }
      }
    };

    r.onstart = markStarted;

    r.onerror = (e) => {
      clearTimeout(timer);
      clearTimeout(silenceTimer);
      if (e.error !== "aborted") { errorCode = e.error; setStatus("idle"); }
      giveUpAfter(ERROR_END_TIMEOUT_MS);
    };

    r.onend = finish;

    sessionRef.current = { stop, cancel };
    giveUpAfter(START_TIMEOUT_MS);
    try {
      r.start();
    } catch {
      fail();
    }
  }, []);

  const stopListening = useCallback(() => {
    sessionRef.current?.stop();
  }, []);

  // Release the mic on unmount without firing onResult into a dead screen.
  useEffect(() => () => {
    sessionRef.current?.cancel();
    sessionRef.current = null;
  }, []);

  return { status, error, startListening, stopListening };
}
