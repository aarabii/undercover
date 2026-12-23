import type { Difficulty, WordPair } from "@game/types";
import { WORD_PAIRS } from "../data/words";

/** Every pair that fits a room's choices. No category chosen means all of them. */
export function pairsFor(categories: readonly string[], difficulty: Difficulty): WordPair[] {
  return WORD_PAIRS.filter(
    (p) =>
      (categories.length === 0 || categories.includes(p.category)) &&
      (difficulty === "mixed" || p.difficulty === difficulty)
  );
}

/**
 * A pair the room has not had yet. Once it has had them all, one from the half it had longest
 * ago, so that a choice of categories holds however long the group plays.
 */
export function getWordPair(
  categories: readonly string[] = [],
  difficulty: Difficulty = "mixed",
  usedPairIds: readonly string[] = [],
  rng: () => number = Math.random
): WordPair {
  const fitting = pairsFor(categories, difficulty);
  // Only a category that no longer exists leaves nothing to choose from
  const all = fitting.length > 0 ? fitting : pairsFor([], difficulty);

  let pool = all.filter((p) => !usedPairIds.includes(p.id));
  if (pool.length === 0) {
    const oldestFirst = [...all].sort((a, b) => usedPairIds.lastIndexOf(a.id) - usedPairIds.lastIndexOf(b.id));
    pool = oldestFirst.slice(0, Math.ceil(oldestFirst.length / 2));
  }
  return { ...pool[Math.floor(rng() * pool.length)] };
}
