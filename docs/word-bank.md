# Word Bank & Randomness Engine

- **840 curated pairs** made of 1,680 different words, in 15 categories. No word is used twice.
- **5 levels**: `easy`, `medium`, `hard`, `expert` and `party`, with 10 to 16 pairs in each category. The lobby also offers `mixed`, which is all of them.
- **Any combination of categories**: the host picks as many as they like, and the lobby shows how many pairs fit. Every pair that fits comes up once before one is repeated.
- **50/50 coin-flip assignment** of Civilian vs. Undercover word per round, preventing pattern recognition across replays.
- **Seeded Mulberry32 PRNG** for deterministic, reproducible shuffles and test coverage.

## Category Identifiers (`@game/words`)

The `@game/words` package defines the 15 categories using the following exact `Category` identifiers:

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

## Contributing Word Pairs

See [Adding Custom Word Packs](./word-packs.md) for instructions on adding or updating word pairs in `@game/words`.
