export const MIN_PLAYERS = 4 as const;
export const MAX_PLAYERS = 20 as const;
export const DEFAULT_MAX_PLAYERS = 12 as const;
export const MAX_PENDING_PLAYERS = 20 as const;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" as const;
export const ROOM_CODE_LENGTH = 6 as const;
export const MAX_NAME_LENGTH = 16 as const;

// Default Timer Durations (seconds)
export const DEFAULT_DISCUSSION_SECONDS = 180 as const;
export const DEFAULT_VOTING_SECONDS = 60 as const;
export const DEFAULT_MRWHITE_GUESS_SECONDS = 30 as const;
export const DEFAULT_ROLE_REVEAL_SECONDS = 10 as const;
export const DEFAULT_ELIMINATION_SECONDS = 6 as const;
export const LOBBY_DISCONNECT_GRACE_SECONDS = 15 as const;
export const HOST_DISCONNECT_GRACE_SECONDS = 15 as const;
