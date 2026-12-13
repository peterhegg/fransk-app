// The locale that keys the pronunciation data and goes to the Worker.
import { getActiveLang, LANGUAGES, DEFAULT_LANG } from "../languages/index.js";

export const DEFAULT_LOCALE = LANGUAGES[DEFAULT_LANG].locale;
export const activeLocale = () => getActiveLang().locale;
