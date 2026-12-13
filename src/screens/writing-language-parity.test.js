import { describe, it, expect } from "vitest";
import translation from "../components/TranslationExerciseScreen.jsx?raw";
import sentence from "./SentenceTranslationScreen.jsx?raw";
import build from "./ByggSetningenScreen.jsx?raw";
import scramble from "./OrdstokkenScreen.jsx?raw";

const sources = { translation, sentence, build, scramble };

describe("writing exercises follow the active language", () => {
  it.each(Object.keys(sources))("%s has no hardcoded French text or flag", (name) => {
    expect(sources[name]).not.toMatch(/fransk(?!-)|franske|🇫🇷|passé composé|imparfait|subjonctif/i);
  });
});
