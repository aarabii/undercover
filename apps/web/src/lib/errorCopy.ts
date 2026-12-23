// These carry numbers or names only the server knows, so its own words stand.
const SERVER_WORDS = new Set([
  "PLAYER_AWAY",
  "NOT_ENOUGH_PLAYERS",
  "INVALID_ROLE_COUNTS",
  "INVALID_SETTINGS",
]);

const COPY: Record<string, string> = {
  ROOM_NOT_FOUND: "That room doesn't exist. It may have been shut down.",
  ROOM_LOCKED: "Room is locked. The host is having trust issues.",
  ROOM_FULL: "Room at capacity. No more seats at this interrogation table.",
  BANNED: "You're banned from this room. The host remembers.",
  SAVE_FAILED: "The server couldn't save that. Carry on, but don't count on it surviving.",
  PAUSED: "The clock is paused. Hold that thought.",
  TIMER_EXPIRED: "Too late. The clock already ran out.",
  FORBIDDEN: "You're not allowed to do that. Nice try.",
  INVALID_TARGET: "That suspect is off the table.",
  INVALID_PHASE: "Too late for that. The game has moved on.",
};

export const GENERIC_ERROR = "Something went sideways. Try that again.";

export function errorCopy(error: { code: string; message: string }): string {
  if (SERVER_WORDS.has(error.code)) return error.message;
  return COPY[error.code] ?? GENERIC_ERROR;
}
