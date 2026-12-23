import { MAX_PLAYERS, MIN_PLAYERS, WORD_CATEGORIES, type Difficulty, type Settings } from "@game/types";

/** Civilians must outnumber the infiltrators. */
export const infiltratorsAllowed = (players: number) => Math.floor(Math.max(0, players - 1) / 2);

/** Until a game is possible, roles are chosen for the group that's coming. */
export function roleLimit(settings: Settings, players: number) {
  if (players >= MIN_PLAYERS) {
    return {
      max: infiltratorsAllowed(players),
      reason: `${players} players allow ${infiltratorsAllowed(players)} infiltrators.`,
    };
  }
  const max = infiltratorsAllowed(settings.maxPlayers);
  return { max, reason: `A limit of ${settings.maxPlayers} players allows ${max} infiltrators.` };
}

export function playerLimitBounds(settings: Settings, admitted: number) {
  const infiltrators = settings.undercoverCount + settings.mrWhiteCount;
  const forRoles = infiltrators * 2 + 1;
  const min = Math.max(MIN_PLAYERS, admitted, forRoles);
  let minReason = `A game needs ${MIN_PLAYERS}.`;
  if (min === admitted && min > MIN_PLAYERS) minReason = `${admitted} players are already in.`;
  else if (min === forRoles && min > MIN_PLAYERS) minReason = `${infiltrators} infiltrators need at least ${forRoles}.`;
  return { min, max: MAX_PLAYERS, minReason, maxReason: `${MAX_PLAYERS} is all a room holds.` };
}

/** One short sentence saying why Start Game is off, or null when it isn't. */
export function startBlocker(settings: Settings, players: number, someoneAway: boolean) {
  if (players < MIN_PLAYERS) return `Need ${MIN_PLAYERS} players, you have ${players}.`;
  if (someoneAway) return "Someone is away. Wait, or remove them.";
  const allowed = infiltratorsAllowed(players);
  if (settings.undercoverCount + settings.mrWhiteCount > allowed) {
    return `Too many infiltrators: ${players} players allow ${allowed}.`;
  }
  return null;
}

/** How many word pairs a room can draw from. No category chosen means all of them. */
export function countPairs(categories: readonly string[], difficulty: Difficulty): number {
  return WORD_CATEGORIES.filter(({ id }) => categories.length === 0 || categories.includes(id)).reduce(
    (sum, { pairs }) =>
      sum + (difficulty === "mixed" ? Object.values(pairs).reduce((a, b) => a + b, 0) : pairs[difficulty]),
    0
  );
}
