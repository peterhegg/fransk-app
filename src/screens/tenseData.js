// Language data for «Før, nå eller senere?», keyed by language id. A language
// without an entry gets no cards.

// Near future built from an auxiliary + infinitive. A person is only built when
// the verb already has a present form starting with `subject`.
const FRENCH = {
  future: {
    infinitive: /^\p{L}+(er|ir|ïr|re)$/u,
    persons: [
      { subject: /^(je\s|j['’])/i, prefix: "je vais" },
      { subject: /^nous\s/i, prefix: "nous allons" },
      { subject: /^ils\s/i, prefix: "ils vont" },
    ],
  },
  // What the ear gets: -ai/-ais/-ait/-aient are one sound, and a doubled r or i
  // is hardly audible ("je courais" / "je courrai").
  soundKey: (s) => s.replace(/(aient|ais|ait|ai)(?=\s|$)/g, "é").replace(/rr/g, "r").replace(/ii/g, "i"),
};

export const TENSE_DATA = { fr: FRENCH };

// Form codes in the word bank. c, impv and pp are left out on purpose.
export const FORM_TIME = { pr: "now", pc: "past", imp: "past", f: "future" };

// Grammar bank topics.
export const TOPIC_TIME = {
  "passe-compose": "past", imparfait: "past",
  "futur-proche": "future",
  etre: "now", avoir: "now", "er-verbs": "now",
};
