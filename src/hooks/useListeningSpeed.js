import { useState } from "react";
import { loadListeningSpeed, saveListeningSpeed, listeningRate } from "../tts.js";

// Remembered slow / normal / fast choice for listening exercises.
// Returns [speedId, setSpeedId, ttsRate].
export function useListeningSpeed() {
  const [speed, setSpeed] = useState(loadListeningSpeed);
  const choose = (id) => { setSpeed(id); saveListeningSpeed(id); };
  return [speed, choose, listeningRate(speed)];
}
