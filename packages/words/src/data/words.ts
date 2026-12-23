import type { WordPair } from "@game/types";
import { CATEGORIES, type Category } from "../constants/categories";
import { LEVELS, type CategoryWords } from "../types";
import { ANIMALS } from "./animals";
import { COMPANIES } from "./companies";
import { ENTERTAINMENT } from "./entertainment";
import { FAMOUS_PERSONS } from "./famous-persons";
import { FOOD } from "./food";
import { FUNNY } from "./funny";
import { GAMING } from "./gaming";
import { JOBS_AND_ROLES } from "./jobs-and-roles";
import { MOVIES_AND_SERIES } from "./movies-and-series";
import { OBJECTS } from "./objects";
import { PLACES } from "./places";
import { POP_CULTURE } from "./pop-culture";
import { SPORTS } from "./sports";
import { TECHNOLOGY } from "./technology";
import { TRAVEL_AND_NATURE } from "./travel-and-nature";

export const WORDS: Record<Category, CategoryWords> = {
  Food: FOOD,
  Animals: ANIMALS,
  Objects: OBJECTS,
  Places: PLACES,
  Entertainment: ENTERTAINMENT,
  Companies: COMPANIES,
  Technology: TECHNOLOGY,
  Sports: SPORTS,
  PopCulture: POP_CULTURE,
  TravelAndNature: TRAVEL_AND_NATURE,
  JobsAndRoles: JOBS_AND_ROLES,
  Funny: FUNNY,
  Gaming: GAMING,
  MoviesAndSeries: MOVIES_AND_SERIES,
  FamousPersons: FAMOUS_PERSONS,
};

/** Every pair in the bank. Ids stay on the server, and say nothing about the words. */
export const WORD_PAIRS: WordPair[] = CATEGORIES.flatMap((category) =>
  LEVELS.flatMap((level) =>
    WORDS[category][level].map(([a, b], index) => ({
      id: `${category.toLowerCase()}-${level}-${index + 1}`,
      category,
      difficulty: level,
      a,
      b,
    }))
  )
);
