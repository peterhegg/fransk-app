import { describe, it, expect } from "vitest";
import {
  rangeValues, validTourNumbers, listLevels, numberWord, maxValue, maxDigits, drawBags, buildQuestions, pressDigit, pressDelete,
  isCorrect, horTalletScore, recordMode, splitRecordMode, ROUND_NUMBERS, TIMED_QUEUE, TOUR_LEVEL, shuffled,
} from "./horTalletLogic.js";

const RANGES = [
  { id: "1-9", label: "1–9", base: 1, words: ["un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf"] },
  { id: "11-19", label: "11–19", base: 11, words: ["onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"] },
  { id: "10-90", label: "10–90", base: 10, step: 10, words: ["dix", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante-dix", "quatre-vingts", "quatre-vingt-dix"] },
  { id: "100-900", label: "100–900", base: 100, step: 100, words: ["cent", "deux cents", "trois cents", "quatre cents", "cinq cents", "six cents", "sept cents", "huit cents", "neuf cents"] },
];
const TOUR = [
  { id: "stage", min: 1, max: 21, say: (n) => `étape ${n}` },
  { id: "rank", min: 1, max: 180, say: (n) => `à la place numéro ${n}` },
  { id: "km", min: 1, max: 250, say: (n) => `à ${n} kilomètre${n > 1 ? "s" : ""} de l'arrivée` },
];
// A random source that counts up, so tests do not depend on luck.
const counter = () => { let i = 0; return () => ((i++ * 0.37) % 1); };

describe("levels", () => {
  it("rangeValues follows base and step", () => {
    expect(rangeValues(RANGES[0])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(rangeValues(RANGES[2])).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90]);
    expect(rangeValues(RANGES[3]).at(-1)).toBe(900);
  });

  it("one level per range, and the Tour level only when the language has valid templates", () => {
    expect(listLevels(RANGES, undefined).map(l => l.id)).toEqual(["1-9", "11-19", "10-90", "100-900"]);
    expect(listLevels(RANGES, []).map(l => l.id)).not.toContain(TOUR_LEVEL);
    expect(listLevels(RANGES, TOUR).map(l => l.id).at(-1)).toBe(TOUR_LEVEL);
    expect(listLevels(RANGES, [{ id: "x", min: 1, max: 5 }]).map(l => l.id)).not.toContain(TOUR_LEVEL);
    expect(listLevels(undefined, undefined)).toEqual([]);
  });

  it("validTourNumbers needs ids, whole ranges and a say() that gives text", () => {
    expect(validTourNumbers(TOUR)).toBe(true);
    expect(validTourNumbers([{ ...TOUR[0], min: 0 }])).toBe(false);
    expect(validTourNumbers([{ ...TOUR[0], max: 1 }])).toBe(false);
    expect(validTourNumbers([{ ...TOUR[0], say: () => "" }])).toBe(false);
    expect(validTourNumbers(null)).toBe(false);
  });

  it("the keypad takes as many digits as the biggest number of the level", () => {
    const [one, , tens, hundreds, tour] = [...listLevels(RANGES, TOUR).slice(0, 4), listLevels(RANGES, TOUR).at(-1)];
    expect(maxValue(one)).toBe(9);
    expect(maxDigits(one)).toBe(1);
    expect(maxDigits(tens)).toBe(2);
    expect(maxDigits(hundreds)).toBe(3);
    expect(maxValue(tour)).toBe(250);
    expect(maxDigits(tour)).toBe(3);
  });

  it("numberWord looks the number up in the ranges", () => {
    expect(numberWord(3, RANGES)).toBe("trois");
    expect(numberWord(17, RANGES)).toBe("dix-sept");
    expect(numberWord(80, RANGES)).toBe("quatre-vingts");
    expect(numberWord(200, RANGES)).toBe("deux cents");
    expect(numberWord(150, RANGES)).toBeNull();
    expect(numberWord(10, RANGES)).toBe("dix");
    expect(numberWord(5, undefined)).toBeNull();
  });
});

describe("drawing", () => {
  it("shuffled keeps every item", () => {
    expect([...shuffled([1, 2, 3, 4, 5], counter())].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("drawBags: never the same one twice in a row, and every item comes about equally often", () => {
    for (let run = 0; run < 50; run++) {
      const out = drawBags([1, 2, 3, 4, 5, 6, 7, 8, 9], 40);
      expect(out).toHaveLength(40);
      for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1]);
      const counts = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => out.filter(x => x === v).length);
      expect(Math.min(...counts)).toBeGreaterThanOrEqual(4);
      expect(Math.max(...counts)).toBeLessThanOrEqual(5);
    }
  });

  it("drawBags with one item still gives the count", () => {
    expect(drawBags([7], 3)).toEqual([7, 7, 7]);
  });
});

describe("questions", () => {
  const levels = listLevels(RANGES, TOUR);

  it("«10 tall» on a range: 10 numbers from the range, each at most twice, never twice in a row", () => {
    for (let run = 0; run < 50; run++) {
      const { questions } = buildQuestions(levels[1], "numbers10", { ranges: RANGES });
      expect(questions).toHaveLength(ROUND_NUMBERS);
      const values = questions.map(q => q.value);
      values.forEach(v => expect(rangeValues(RANGES[1])).toContain(v));
      for (let i = 1; i < values.length; i++) expect(values[i]).not.toBe(values[i - 1]);
      for (const v of new Set(values)) expect(values.filter(x => x === v).length).toBeLessThanOrEqual(2);
    }
  });

  it("a range question reads the digits and knows how the number is written", () => {
    const { questions } = buildQuestions(levels[2], "numbers10", { ranges: RANGES });
    for (const q of questions) {
      expect(q.text).toBe(String(q.value));
      expect(q.written).toBe(numberWord(q.value, RANGES));
      expect(q.help).toBeNull();
    }
  });

  it("«60 sekunder» lines up a long queue", () => {
    expect(buildQuestions(levels[0], "seconds60", { ranges: RANGES }).questions).toHaveLength(TIMED_QUEUE);
  });

  it("the Tour level uses every template, reads the whole phrase with the number as digits and keeps the Norwegian help", () => {
    const { questions } = buildQuestions(levels.at(-1), "numbers10", { ranges: RANGES });
    expect(questions).toHaveLength(ROUND_NUMBERS);
    expect(new Set(questions.map(q => q.template))).toEqual(new Set(["stage", "rank", "km"]));
    for (const q of questions) {
      expect(q.text).toContain(String(q.value));
      const t = TOUR.find(x => x.id === q.template);
      expect(q.value).toBeGreaterThanOrEqual(t.min);
      expect(q.value).toBeLessThanOrEqual(t.max);
      expect(q.text).toBe(t.say(q.value));
    }
    const stage = questions.find(q => q.template === "stage");
    expect(stage.help).toBe(`etappe ${stage.value}`);
    const km = questions.find(q => q.template === "km");
    expect(km.help).toBe(`${km.value} km igjen`);
  });

  it("a Tour number inside the number ranges also gets its number word", () => {
    const { questions } = buildQuestions(levels.at(-1), "numbers10", { ranges: RANGES, rng: () => 0.0 });
    const withWord = questions.filter(q => q.word);
    for (const q of withWord) expect(q.word).toBe(numberWord(q.value, RANGES));
  });

  it("no Tour question repeats in the same round", () => {
    for (let run = 0; run < 30; run++) {
      const { questions } = buildQuestions(levels.at(-1), "seconds60", { ranges: RANGES });
      const keys = questions.map(q => q.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("no level gives no questions", () => {
    expect(buildQuestions(null, "numbers10").questions).toEqual([]);
  });
});

describe("the keypad", () => {
  it("adds digits up to the length of the level", () => {
    expect(pressDigit("", "4", 2)).toBe("4");
    expect(pressDigit("4", "2", 2)).toBe("42");
    expect(pressDigit("42", "7", 2)).toBe("42");
  });

  it("ignores a leading zero and anything that is not a digit", () => {
    expect(pressDigit("", "0", 3)).toBe("");
    expect(pressDigit("1", "0", 3)).toBe("10");
    expect(pressDigit("1", "a", 3)).toBe("1");
    expect(pressDigit("1", "", 3)).toBe("1");
  });

  it("deletes the last digit", () => {
    expect(pressDelete("123")).toBe("12");
    expect(pressDelete("")).toBe("");
  });

  it("isCorrect compares as numbers and an empty answer is never right", () => {
    expect(isCorrect("97", 97)).toBe(true);
    expect(isCorrect("79", 97)).toBe(false);
    expect(isCorrect("", 0)).toBe(false);
  });
});

describe("score and record", () => {
  it("the score is the number of right answers", () => {
    expect(horTalletScore(7)).toBe(7);
  });

  it("the record mode keeps the level and the round apart", () => {
    expect(recordMode("1-9", "numbers10")).toBe("1-9-numbers10");
    expect(splitRecordMode("1-9-numbers10")).toEqual({ levelId: "1-9", mode: "numbers10" });
    expect(splitRecordMode(recordMode("tdf", "seconds60"))).toEqual({ levelId: "tdf", mode: "seconds60" });
    expect(splitRecordMode(recordMode("100-900", "seconds60"))).toEqual({ levelId: "100-900", mode: "seconds60" });
  });
});
