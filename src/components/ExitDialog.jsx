import { tutorName } from "../hooks/useTutorPrefs.js";
import ExitConfirm from "./frame/ExitConfirm.jsx";
import { APP_EXIT_PHRASES } from "./frame/instructions.js";

// Leaving the app from Home. Language-neutral: same Norwegian phrases for every language.
export default function ExitDialog({ phraseIdx, onStay, onExit }) {
  const phrase = APP_EXIT_PHRASES[Math.abs(phraseIdx) % APP_EXIT_PHRASES.length].replace("{tutor}", tutorName());
  return <ExitConfirm title={phrase} body={null} stayLabel="Bli værende" leaveLabel="Avslutt" onStay={onStay} onLeave={onExit} />;
}
