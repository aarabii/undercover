import type { RoomView } from "@game/types";

export function caughtMrWhite({ lastElimination }: RoomView) {
  return lastElimination?.eliminations?.find((e) => e.reason === "VOTED" && e.role === "MR_WHITE");
}

// A right guess ends the game, so a discussion that still carries a caught Mr. White means a miss.
export function missNews(view: RoomView): string {
  return view.phase === "DISCUSSION" && caughtMrWhite(view) ? "Mr. White missed. The game goes on." : "";
}
