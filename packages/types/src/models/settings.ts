import type { Difficulty } from "../enums/game";

export interface Settings {
  undercoverCount: number;
  mrWhiteCount: number;
  /** Ids from WORD_CATEGORIES. Empty means any. */
  categories: string[];
  difficulty: Difficulty;
  showRoles: boolean;
  discussionSeconds: number;
  votingSeconds: number;
  mrWhiteGuessSeconds: number;
  requireApproval: boolean;
  maxPlayers: number;
}
