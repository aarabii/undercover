/** How close the two words of a pair are. "mixed" is a choice in the lobby, not a level. */
export const LEVELS = ["easy", "medium", "hard", "expert", "party"] as const;
export type Level = (typeof LEVELS)[number];

/** One category's pairs. Which word goes to the Undercover is decided by a coin flip. */
export type CategoryWords = Record<Level, readonly (readonly [string, string])[]>;
