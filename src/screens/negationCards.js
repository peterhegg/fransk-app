// Card building for «Skjedde det eller ikke?». Negations are made by rule, and
// only from shapes the rule is certain about; everything else is skipped.
// French only: a language without rules here gets no cards.
import { shuffle } from "../utils.jsx";

export const BUILD_SIZE = 5;
export const MIN_FORMS = 6;
const LISTEN_HALF = 4;
const GRAMMAR_MAX = 2;
const TDF_HEAD_START = 3;
const LANGS = new Set(["fr"]);

const AUXILIARIES = {
  je: ["ai", "suis"], "j'": ["ai"], tu: ["as", "es"],
  il: ["a", "est"], elle: ["a", "est"], on: ["a", "est"],
  nous: ["avons", "sommes"], vous: ["avez", "êtes"], ils: ["ont", "sont"], elles: ["ont", "sont"],
};
const INFINITIVE = /^\p{L}+(er|ir|ïr|re)$/u;
const SHAPE = /^(j'|je |tu |il |elle |on |nous |vous |ils |elles )(.+)$/i;
const WORD = /^\p{L}+$/u;
const PARTICIPLE = /(é|i|u|û|s|t)e?s?$/i;
const NEGATORS = /^(ne|pas|plus|jamais|rien)$/i;
const VOWEL = /^[aàâeéèêëiîïoôöuùûüœæ]/i;

const clean = (s) => String(s || "").normalize("NFC").replace(/’/g, "'").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();

// Whether "ne" becomes "n'" before this verb; null when it cannot be told.
function elides(verb, subject, type, forms) {
  if (VOWEL.test(verb)) return true;
  if (/^y/i.test(verb)) return null;
  if (!/^h/i.test(verb)) return false;
  if (subject === "j'") return true;
  if (subject === "je") return false;
  // h may be silent or not; the "je" form of the same verb shows which.
  const first = forms.map(([f, t]) => (t === type ? clean(f).toLowerCase() : "")).find(f => /^(j'|je )h/.test(f));
  return first ? first.startsWith("j'") : null;
}

// The positive sentence with both negations, or null if the rule cannot do it.
export function negate(word, form, type) {
  if (type !== "pr" && type !== "pc") return null;
  // One plain infinitive: no reflexives and no multi-word expressions.
  if (!INFINITIVE.test(clean(word.fr))) return null;
  if (String(form).includes("/")) return null;
  const text = clean(form);
  const match = text.match(SHAPE);
  if (!match) return null;
  const subjectToken = match[1].trim();
  const subject = subjectToken.toLowerCase();
  const [verb, ...rest] = match[2].split(" ");
  if (![verb, ...rest].every(w => WORD.test(w))) return null;
  // Already negated.
  if ([verb, ...rest].some(w => NEGATORS.test(w))) return null;
  if (type === "pr" && rest.length) return null;
  if (type === "pc" && (rest.length !== 1 || !AUXILIARIES[subject].includes(verb.toLowerCase()) || !PARTICIPLE.test(rest[0]))) return null;
  // "j'" only stands before a vowel sound, "je" never before a vowel.
  if (subject === "j'" && !VOWEL.test(verb) && !/^h/i.test(verb)) return null;
  if (subject === "je" && VOWEL.test(verb)) return null;
  const elided = elides(verb, subject, type, word.forms || []);
  if (elided === null) return null;

  const tail = rest.length ? ` ${rest.join(" ")}` : "";
  const before = subject === "j'" ? match[1] : `${subjectToken} `;
  const fullSubject = subject === "j'" ? `${subjectToken[0]}e` : subjectToken;
  return {
    positive: text,
    spoken: `${before}${verb} pas${tail}`,
    full: `${fullSubject} ${elided ? "n'" : "ne "}${verb} pas${tail}`,
    tokens: [subjectToken, verb, ...rest],
    elided,
  };
}

function wordForms(word, tdf) {
  return (word.forms || []).flatMap(([form, type]) => {
    const made = negate(word, form, type);
    if (!made) return [];
    const verb = clean(word.fr);
    return [{ ...made, id: `${verb}|${made.positive}`, verb, verbNo: clean(word.no), type, tdf }];
  });
}

function grammarCard(item) {
  const text = clean(item.fr);
  if (item.topicId !== "negation" || !text || text.includes("/") || !/(^|\s)(ne\s|n')/i.test(text)) return null;
  return { id: `negation|${text}`, kind: "listen", happened: false, spoken: text, no: clean(item.no), present: true };
}

export function negationPool(words, { isTdf = () => false } = {}) {
  const seen = new Set();
  return words.flatMap(w => wordForms(w, isTdf(w))).filter(f => {
    const key = f.positive.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Takes `count` forms spread over verbs and the two tenses, Tour de France first.
function take(list, count, uses) {
  const picked = [];
  const used = (key) => uses.get(key) || 0;
  const rank = (f) => (used(f.verb) + (f.tdf ? 0 : TDF_HEAD_START)) * 100 + used(f.type);
  while (picked.length < count && list.length) {
    let best = 0;
    for (let i = 1; i < list.length; i++) if (rank(list[i]) < rank(list[best])) best = i;
    const [form] = list.splice(best, 1);
    uses.set(form.verb, used(form.verb) + 1);
    uses.set(form.type, used(form.type) + 1);
    picked.push(form);
  }
  return picked;
}

const listenCard = (f, happened) => ({
  id: `listen|${f.id}`, kind: "listen", happened, spoken: happened ? f.positive : f.spoken,
  verb: f.verb, verbNo: f.verbNo, present: f.type === "pr",
});

const buildCard = (f) => ({
  id: `build|${f.id}`, kind: "build", tokens: f.tokens, positive: f.positive, full: f.full, elided: f.elided,
  verb: f.verb, verbNo: f.verbNo,
});

// Listening cards first (as many yes as no), then building cards. [] when the
// word bank has too few usable forms.
export function buildNegationQueue(words, grammarWords = [], { lang, isTdf } = {}) {
  if (!LANGS.has(lang)) return [];
  const pool = shuffle(negationPool(words, { isTdf }));
  if (pool.length < MIN_FORMS) return [];
  const grammar = shuffle(grammarWords.map(grammarCard).filter(Boolean)).slice(0, GRAMMAR_MAX);
  const half = Math.min(LISTEN_HALF, Math.floor((pool.length + grammar.length) / 2));

  const left = [...pool];
  const uses = new Map();
  const yes = take(left, half, uses);
  const no = take(left, half - grammar.length, uses);
  const listen = shuffle([
    ...yes.map(f => listenCard(f, true)),
    ...no.map(f => listenCard(f, false)),
    ...grammar,
  ]);
  const build = take(left, BUILD_SIZE, uses);
  build.push(...shuffle([...yes, ...no]).slice(0, BUILD_SIZE - build.length));
  return [...listen, ...shuffle(build).map(buildCard)];
}
