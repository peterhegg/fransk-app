import { PrimaryButton as BasePrimary } from "../components/GameUI.jsx";

// GameUI's PrimaryButton uses --on-accent, which is white in the dark theme: white on the cream
// accent is hard to read. Interview screens use the page background colour as text instead
// (same choice as PronunciationCoach). Remove this wrapper once the design tokens are fixed.
export function PrimaryButton({ style, ...props }) {
  return <BasePrimary {...props} style={{ color: props.disabled ? undefined : "var(--bg)", ...style }} />;
}
