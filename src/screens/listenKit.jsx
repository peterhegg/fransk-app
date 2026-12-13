import { useState, useEffect, useMemo, useRef } from "react";
import { loadListeningSpeed, listeningRate } from "../tts.js";
import { effectPrefs } from "../components/frame/index.js";
import { restartable } from "./speakAgain.js";

// The listening part that Lyttejakt, Hør tallet and Tour-spurt share: a big play button, a slow button,
// and the lock that keeps the answer buttons shut until the voice has played once.

export const SLOW_RATE = 0.5;
export const START_GRACE_MS = 900;       // no voice started within this: do not keep the answers locked
export const MAX_LOCK_MS = 6000;         // never keep the answers locked longer than this

// Local wording until the shared text file gets these (see the report).
export const LISTEN_TEXT = {
  hear: "Hør ordet",
  slow: "Sakte",
  slowAria: "Hør ordet sakte",
  listenFirst: "Lytt først.",
};

export function SpeakerIcon({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7" /><path d="M18.5 5.5a9 9 0 010 13" />
    </svg>
  );
}

export function SlowIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5M9.5 3h5" />
    </svg>
  );
}

// Reads `text` once when the question appears (the ref keeps StrictMode's second run from stopping it) and
// says when the answers may open. `say` never stops a voice that is playing: it plays the text again.
export function useListenLock({ speak, speaking, text }) {
  const say = useMemo(() => restartable(speak), [speak]);
  const [rate] = useState(() => listeningRate(loadListeningSpeed()));
  const [animate] = useState(() => effectPrefs().animation);
  const [ready, setReady] = useState(false);
  const autoPlayed = useRef(false);
  const heard = useRef(false);                  // the voice was seen talking for this question
  const speakingRef = useRef(speaking);
  useEffect(() => { speakingRef.current = speaking; });

  useEffect(() => {
    if (autoPlayed.current) return;
    autoPlayed.current = true;
    say?.(text, rate);
  }, [say, text, rate]);

  // Locked until the text has been played. If no voice ever starts (no speech support), unlock anyway.
  useEffect(() => {
    if (speaking) heard.current = true;
    else if (heard.current) setReady(true);
  }, [speaking]);
  useEffect(() => {
    const quick = setTimeout(() => { if (!heard.current) setReady(true); }, START_GRACE_MS);
    const cap = setTimeout(() => setReady(true), MAX_LOCK_MS);
    return () => { clearTimeout(quick); clearTimeout(cap); };
  }, []);

  return { say, rate, animate, ready, speakingRef };
}

// The two listen buttons and the «Lytt først.» line.
export function ListenControls({ say, text, rate, ready, picked, speaking, animate, labels = LISTEN_TEXT }) {
  return (
    <div className="lj-stage">
      <div className="lj-controls">
        <button type="button" className="lj-play press" data-playing={speaking ? "true" : "false"} data-animate={animate ? "true" : "false"} aria-label={labels.hear} onClick={() => say?.(text, rate)}>
          <SpeakerIcon />
        </button>
        <button type="button" className="lj-slow press" aria-label={labels.slowAria} onClick={() => say?.(text, SLOW_RATE)}>
          <SlowIcon /><span>{labels.slow}</span>
        </button>
      </div>
      <div className="lj-status" aria-live="polite">{ready || picked ? "" : labels.listenFirst}</div>
    </div>
  );
}
