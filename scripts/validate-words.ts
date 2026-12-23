import { WORD_CATEGORIES } from "../packages/types/src/constants/categories";
import { CATEGORIES, LEVELS, WORDS } from "../packages/words/src/index";

const MIN_PAIRS = 10;
const MAX_LENGTH = 32;

const errors: string[] = [];
const seen = new Map<string, string>();
let total = 0;

/** The same word however it is written, so "The Office" and "office" count as one. */
function plain(word: string): string {
  return word
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/^the /, "")
    .trim();
}

for (const category of CATEGORIES) {
  const levels = WORDS[category] as Record<string, readonly (readonly unknown[])[]>;
  for (const extra of Object.keys(levels).filter((level) => !(LEVELS as readonly string[]).includes(level))) {
    errors.push(`${category}: unknown level "${extra}". Allowed: ${LEVELS.join(", ")}.`);
  }

  for (const level of LEVELS) {
    const pairs = levels[level] ?? [];
    if (pairs.length < MIN_PAIRS) {
      errors.push(`${category}/${level}: ${pairs.length} pairs, but at least ${MIN_PAIRS} are needed.`);
    }
    pairs.forEach((pair, index) => {
      const place = `${category}/${level} #${index + 1} (${pair.join(" / ")})`;
      total++;
      if (pair.length !== 2) errors.push(`${place}: a pair has exactly two words.`);
      for (const word of pair) {
        if (typeof word !== "string" || word.trim() === "") {
          errors.push(`${place}: a word is empty.`);
          continue;
        }
        if (word !== word.trim().replace(/\s+/g, " ")) errors.push(`${place}: "${word}" has stray spaces.`);
        if (word.length > MAX_LENGTH) errors.push(`${place}: "${word}" is longer than ${MAX_LENGTH} characters.`);
        const earlier = seen.get(plain(word));
        if (earlier) errors.push(`${place}: "${word}" is already used in ${earlier}. Every word appears once.`);
        else seen.set(plain(word), place);
      }
    });
  }

  // The website shows these numbers but may not import the words, so it has a copy.
  const real = LEVELS.map((level) => `${level}: ${levels[level]?.length ?? 0}`).join(", ");
  const listed = WORD_CATEGORIES.find((entry) => entry.id === category);
  const shown = listed && LEVELS.map((level) => `${level}: ${listed.pairs[level]}`).join(", ");
  if (shown !== real) {
    errors.push(`packages/types/src/constants/categories.ts: ${category} should say { ${real} }.`);
  }
}

if (errors.length > 0) {
  console.error(`Word bank check failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`Word bank check passed: ${total} pairs, ${seen.size} different words, ${CATEGORIES.length} categories, ${LEVELS.length} levels.`);
