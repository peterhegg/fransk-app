// Shared exercise frame. See docs/gjennomgang/HOWTO-RAMME.md.
export { default as ExerciseFrame, FrameTopBar, Instruction, PromptCard, PromptText, Phonetic, EmptyState, ChoiceGrid, AnswerInput, useExitConfirm, ActionBar } from "./ExerciseFrame.jsx";
export { default as GameShell } from "./GameShell.jsx";
export { default as FeedbackBox, AnswerLine } from "./FeedbackBox.jsx";
export { default as FeedbackIcon } from "./FeedbackIcon.jsx";
export { default as ProgressBar } from "./ProgressBar.jsx";
export { default as ResultScreen } from "./ResultScreen.jsx";
export { default as SpeakableWord } from "./SpeakableWord.jsx";
export { default as ExitConfirm } from "./ExitConfirm.jsx";
export { PrimaryButton, GhostButton } from "./Buttons.jsx";
export { useRetryOnce, retryStage, finalResult } from "./useRetryOnce.js";
export { useFeedbackEffects } from "./useFeedbackEffects.js";
export { playFeedback, effectPrefs, vibrate, canVibrate } from "./effects.js";
export { INSTRUCTIONS, FEEDBACK_TEXT, BUTTON_TEXT, EXIT_TEXT, GAME_EXIT_TEXT, RESULT_TEXT, ROUND_TEXT, GAME_TEXT, instruction, fillLang } from "./instructions.js";
export { REQUEUE_WRONG, requeuesWrong, requeueAtEnd, roundProgress, useRoundProgress, cardKeyOf, MAX_RETURNS } from "./roundQueue.js";
export { default as GameStart } from "./GameStart.jsx";
export { useGameRecord, submitScore, loadRecord, recordKey, isBetter, formatScore } from "./gameRecord.js";
export { useBackHandler, handleBackPress } from "./backGuard.js";
