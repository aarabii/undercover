import { describe, expect, test } from "bun:test";
import { WORD_CATEGORIES } from "@game/types";
import { CATEGORIES, LEVELS, WORDS } from "@game/words";

describe("category list offered in the lobby", () => {
  test("matches the word bank's categories, in order", () => {
    expect(WORD_CATEGORIES.map((c) => c.id)).toEqual([...CATEGORIES]);
  });

  test("has a distinct readable label for each", () => {
    const labels = WORD_CATEGORIES.map((c) => c.label);
    expect(new Set(labels).size).toBe(labels.length);
    for (const label of labels) expect(label).not.toMatch(/[a-z][A-Z]/);
  });

  test("tells the truth about how many pairs there are", () => {
    for (const { id, pairs } of WORD_CATEGORIES) {
      const real = Object.fromEntries(LEVELS.map((level) => [level, WORDS[id][level].length]));
      expect({ id, pairs: { ...pairs } }).toEqual({ id, pairs: real } as any);
    }
  });
});
