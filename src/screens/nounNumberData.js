// Language data for «Én eller flere?», keyed by language id. Each article lists
// the numbers it can stand for. `topic` is the grammar bank topic with nouns.
export const NOUN_DATA = {
  fr: {
    topic: "articles",
    articles: {
      le: ["one"], la: ["one"], "l'": ["one"], un: ["one"], une: ["one"],
      les: ["many"], des: ["many"],
    },
  },
  "de-CH": {
    topic: "artikel",
    articles: {
      der: ["one"], das: ["one"], ein: ["one"], eine: ["one"],
      die: ["one", "many"],
    },
  },
};
