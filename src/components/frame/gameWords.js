import { selectExerciseWords } from "../../utils.jsx";

// The one word picker for games: weak and due words first (selectExerciseWords),
// optional filter (e.g. single words with phonetics), and an honest answer when
// the bank is too small, so a game never starts an empty round.
//   const pick = pickGameWords(gloseWords, { count: 10, min: 4, filter: w => !w.fr.includes(" ") });
//   if (!pick.enough) return <NotEnoughWords have={pick.available} need={pick.min} … />;
export function pickGameWords(words, { count = 10, min = 4, filter = null } = {}) {
  const pool = (words || []).filter(w => w && w.fr && w.no && (!filter || filter(w)));
  const enough = pool.length >= min;
  return {
    words: enough ? selectExerciseWords(pool, count) : [],
    available: pool.length,
    min,
    enough,
    // Fewer words than the round asks for: words will come again.
    repeats: enough && pool.length < count,
  };
}
