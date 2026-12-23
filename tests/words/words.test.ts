import { describe, expect, test } from "bun:test";
import { CATEGORIES, LEVELS, WORDS, WORD_PAIRS, getWordPair, pairsFor } from "@game/words";

/** The same word however it is written: "The Office" and "office", "Beyonce" and "Beyoncé". */
const plain = (word: string) =>
  word
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/^the /, "")
    .trim();

describe("Word bank", () => {
  test("uses every word once, in one pair of one category", () => {
    const places = new Map<string, string[]>();
    for (const { category, difficulty, a, b } of WORD_PAIRS) {
      for (const word of [a, b]) {
        places.set(plain(word), [...(places.get(plain(word)) ?? []), `${category}/${difficulty}: ${a} / ${b}`]);
      }
    }
    expect([...places.values()].filter((found) => found.length > 1)).toEqual([]);
  });

  test("has at least ten pairs for every category at every level", () => {
    const thin = CATEGORIES.flatMap((category) =>
      LEVELS.filter((level) => WORDS[category][level].length < 10).map((level) => `${category}/${level}`)
    );
    expect(thin).toEqual([]);
  });

  test("has tidy words that fit on a card and in Mr. White's answer", () => {
    for (const word of WORD_PAIRS.flatMap(({ a, b }) => [a, b])) {
      expect(word).toBe(word.trim().replace(/\s+/g, " "));
      expect(word.length).toBeGreaterThan(0);
      expect(word.length).toBeLessThanOrEqual(32);
    }
  });

  test("has ids that are unique and give no word away", () => {
    expect(new Set(WORD_PAIRS.map((p) => p.id)).size).toBe(WORD_PAIRS.length);
    for (const { id } of WORD_PAIRS) expect(id).toMatch(/^[a-z]+-(easy|medium|hard|expert|party)-\d+$/);
  });
});

describe("Choosing a pair", () => {
  const seeded = (seed: number) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  test("draws from the chosen categories and level, and from everything without a choice", () => {
    const chosen = pairsFor(["Food", "Gaming"], "hard");
    expect(new Set(chosen.map((p) => `${p.category}/${p.difficulty}`))).toEqual(new Set(["Food/hard", "Gaming/hard"]));
    expect(chosen).toHaveLength(WORDS.Food.hard.length + WORDS.Gaming.hard.length);
    expect(pairsFor([], "mixed")).toHaveLength(WORD_PAIRS.length);
    expect(pairsFor(["Animals"], "mixed")).toHaveLength(LEVELS.reduce((n, level) => n + WORDS.Animals[level].length, 0));
  });

  test("gives every fitting pair once, then goes on without leaving the choice", () => {
    const rng = seeded(7);
    const fitting = pairsFor(["Food", "Animals"], "easy").map((p) => p.id);
    let used: string[] = [];
    const draw = () => {
      const { id } = getWordPair(["Food", "Animals"], "easy", used, rng);
      used = [...used.filter((other) => other !== id), id];
      return id;
    };
    const first = Array.from({ length: fitting.length }, draw);
    expect([...first].sort()).toEqual([...fitting].sort());

    for (let i = 0; i < 100; i++) {
      const recent = used.slice(-Math.floor(fitting.length / 2));
      const id = draw();
      expect(fitting).toContain(id);
      expect(recent).not.toContain(id);
    }
  });

  test("still finds a pair when a chosen category no longer exists", () => {
    expect(getWordPair(["Retired"], "party", [], () => 0.5).difficulty).toBe("party");
  });

  test("is decided by the injected random numbers alone", () => {
    expect(getWordPair(["Animals"], "easy", [], () => 0)).toMatchObject({ a: WORDS.Animals.easy[0][0], b: WORDS.Animals.easy[0][1] });
  });
});
