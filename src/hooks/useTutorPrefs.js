import { useState, useCallback } from "react";

export const KEY = "fransk-tutor-prefs";

const DEFAULTS = {
  tutorPersona: "henri",
  tutorName: "Henri",
  tutorVisibility: "all",
};

export function loadTutorPrefs() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveTutorPrefs(prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {}
}

export function useTutorPrefs() {
  const [prefs, setPrefs] = useState(loadTutorPrefs);
  const updatePrefs = useCallback((updates) => {
    setPrefs(prev => {
      const next = { ...prev, ...updates };
      saveTutorPrefs(next);
      return next;
    });
  }, []);
  return [prefs, updatePrefs];
}

// Name of the tutor the user has chosen, for UI text outside React state.
export const tutorName = () => loadTutorPrefs().tutorName || DEFAULTS.tutorName;

export function tutorVisible(prefs) {
  return prefs.tutorVisibility !== "hidden";
}
