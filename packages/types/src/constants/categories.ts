// What the lobby may know about the word bank, which the website may not import: the categories,
// and how many pairs each has at every level. tests/words guards the drift.
export const WORD_CATEGORIES = [
  { id: "Food", label: "Food", pairs: { easy: 10, medium: 10, hard: 10, expert: 10, party: 10 } },
  { id: "Animals", label: "Animals", pairs: { easy: 10, medium: 11, hard: 12, expert: 10, party: 10 } },
  { id: "Objects", label: "Objects", pairs: { easy: 10, medium: 10, hard: 10, expert: 10, party: 11 } },
  { id: "Places", label: "Places", pairs: { easy: 10, medium: 10, hard: 10, expert: 10, party: 10 } },
  { id: "Entertainment", label: "Entertainment", pairs: { easy: 10, medium: 10, hard: 10, expert: 10, party: 10 } },
  { id: "Companies", label: "Brands and apps", pairs: { easy: 10, medium: 10, hard: 10, expert: 10, party: 10 } },
  { id: "Technology", label: "Technology", pairs: { easy: 10, medium: 10, hard: 11, expert: 14, party: 10 } },
  { id: "Sports", label: "Sports", pairs: { easy: 11, medium: 16, hard: 14, expert: 10, party: 10 } },
  { id: "PopCulture", label: "Pop culture", pairs: { easy: 10, medium: 15, hard: 15, expert: 10, party: 10 } },
  { id: "TravelAndNature", label: "Travel and nature", pairs: { easy: 11, medium: 15, hard: 14, expert: 10, party: 10 } },
  { id: "JobsAndRoles", label: "Jobs and roles", pairs: { easy: 10, medium: 15, hard: 15, expert: 10, party: 10 } },
  { id: "Funny", label: "Funny", pairs: { easy: 10, medium: 15, hard: 15, expert: 10, party: 10 } },
  { id: "Gaming", label: "Gaming", pairs: { easy: 10, medium: 15, hard: 15, expert: 10, party: 10 } },
  { id: "MoviesAndSeries", label: "Movies and series", pairs: { easy: 10, medium: 15, hard: 15, expert: 10, party: 10 } },
  { id: "FamousPersons", label: "Famous people", pairs: { easy: 10, medium: 15, hard: 15, expert: 10, party: 10 } },
] as const;

export type WordCategoryId = (typeof WORD_CATEGORIES)[number]["id"];
