# Contributing Word Packs & Pairs

The `@game/words` package (`packages/words`) stores the secret word pairs used by the server. Adding new word pairs is a data-only change that requires no knowledge of the game engine or server internals.

> [!IMPORTANT]
> `packages/words` is strictly server-only. It is never imported by `apps/web` so players cannot inspect the client bundle to deduce their role or the opposing word.

---

## 1. How Word Pairs Are Stored

Each category has one file under `packages/words/src/data/`, such as `food.ts` or `pop-culture.ts`. It holds that category's pairs at all five levels:

```ts
export const FOOD: CategoryWords = {
  easy: [
    ["Pancake", "Waffle"],
    ["Espresso", "Cappuccino"],
  ],
  medium: [
    ["Burger", "Sandwich"],
  ],
  // hard, expert, party
};
```

The host picks any number of categories and one level in the lobby, or `mixed` for every level. A room gets each pair that fits its choice once before one comes back, and never a pair from outside it.

**Every word appears once in the whole bank**, whatever its spelling: `The Office` and `office` count as the same word.

A machine-readable JSON Schema for one category is available at [`packages/words/word-pack.schema.json`](../packages/words/word-pack.schema.json).

### Compiled `WordPair` Model

`packages/words/src/data/words.ts` puts the categories together in `WORDS` and turns them into `WordPair` objects in `WORD_PAIRS`, with IDs like `food-easy-1`. The IDs never leave the server.

When a game starts, the engine flips a fair coin to decide which of the two words the Civilians get, so their order in the file does not favour either role.

### Recognized Categories

Every category key must match one of the 15 `Category` identifiers defined in [`packages/words/src/constants/categories.ts`](../packages/words/src/constants/categories.ts):

- `Food`
- `Animals`
- `Objects`
- `Places`
- `Entertainment`
- `Companies`
- `Technology`
- `Sports`
- `PopCulture`
- `TravelAndNature`
- `JobsAndRoles`
- `Funny`
- `Gaming`
- `MoviesAndSeries`
- `FamousPersons`

---

## 2. Quality Rules for a Good Word Pair

A strong Undercover word pair makes spoken clue rounds tense without feeling unfair:

1. **Related but distinguishable**: Both words should share a category, setting, or function so early clues ("I have this in the morning", "It has four legs") apply to both, while specific traits eventually separate them.
   - *Good*: `Pancake` / `Waffle`, `Library` / `Bookstore`, `Bluetooth` / `Wi-Fi`
   - *Too distant*: `Pancake` / `Helicopter` (the Undercover is exposed on the first clue)
   - *Too identical*: `Couch` / `Sofa` (players give identical clues forever and Mr. White automatically guesses the synonym)
2. **Symmetric specificity**: Both words should sit at the same level of generality. Avoid pairing a broad category with a single subtype (for example, `Bird` / `Penguin`).
3. **Spoken-clue friendly**: Words should be concise (1–2 words) and natural to describe out loud without spelling or gestures.
4. **Culturally clear**: Avoid obscure local slang or niche brand names in the default pack unless they are widely recognized by general players. Region-specific or language-specific references belong in dedicated language/regional packs.
5. **No offensive or NSFW content**: Keep the default word bank welcoming for friends, families, classrooms, and workplaces.

### Difficulty Guidelines

- **`easy`**: Distinct physical or functional differences once players narrow down the topic (e.g. `Umbrella` / `Raincoat`).
- **`medium`**: Close siblings that share many everyday clues (e.g. `Burger` / `Sandwich`, `Wolf` / `Fox`).
- **`hard`**: Subtle distinctions that require careful, precise clues to tell apart (e.g. `Broth` / `Stock`, `Upload` / `Download`).
- **`expert`**: Ultra-close semantic twins and brain-teasing distinctions for veteran groups (e.g. `Macaron` / `Macaroon`, `Authentication` / `Authorization`).
- **`party`**: High-energy, relatable, and chaotic game-night pairs for loud group rounds (e.g. `Truth or Dare` / `Never Have I Ever`, `Blue Shell` / `Draw Four Card`).

---

## 3. Adding a New Word Pair

1. Open the category's file in `packages/words/src/data/` and add your `["...", "..."]` to the right level.
2. Update that category's number of pairs in [`packages/types/src/constants/categories.ts`](../packages/types/src/constants/categories.ts). The lobby shows it, and the website may not import the words themselves.
3. Run the checks:
   ```bash
   bun run validate:words
   bun run test
   ```

`bun run validate:words` checks that:
- every word is used once in the whole bank, and says where a repeated one is already used;
- every category has at least 10 pairs at every level;
- no word is empty, has stray spaces or is longer than 32 characters;
- the numbers shown in the lobby are right, and prints the correct line if they are not.

To add a category, add its ID to `packages/words/src/constants/categories.ts`, a file for its pairs, an entry in `WORDS`, and its label and numbers in `packages/types/src/constants/categories.ts`.

---

## 4. Adding a New Language or Regional Pack

To propose or add a new language pack (such as Hindi, Hinglish, Spanish, or French):

1. Create a subdirectory or data module under `packages/words/src/data/<locale>/` (for example, `packages/words/src/data/hi/` or `packages/words/src/data/hinglish/`) with one file per category, in the structure described by [`packages/words/word-pack.schema.json`](../packages/words/word-pack.schema.json).
2. Keep both words of a pair in the same script and register (for example, Devanagari for Hindi or consistent Romanized spelling for Hinglish). Mr. White's final guess must match the civilian word itself, so choose the most common spelling.
3. Update `scripts/validate-words.ts` and `tests/words/words.test.ts` to validate the new pack alongside the default pack.
4. Open an issue using the **Suggest Word Pairs** template (`.github/ISSUE_TEMPLATE/word_pair_suggestion.yml`) or submit a pull request referencing [`CONTRIBUTING.md`](../CONTRIBUTING.md).
