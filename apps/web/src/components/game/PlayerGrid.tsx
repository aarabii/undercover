import { useState } from "react";
import type { PlayerPublicView, RoomView } from "@game/types";
import { connection } from "@/lib/connection";
import AvatarTile from "@/components/common/AvatarTile";
import { LiveMessage } from "@/components/ui/live-message";
import { cn } from "@/lib/utils";

const GONE: Partial<Record<string, string>> = {
  LEFT: "left the room",
  KICKED: "was removed by the host",
  DISCONNECTED: "lost connection",
};

/** Whoever this player had accused, once they are gone and the server has dropped the vote. */
function useLostVote({ phase, round, me, players }: RoomView): string | null {
  const [accused, setAccused] = useState<{ round: number; id: string; name: string } | null>(null);
  if (me.myVote && accused?.id !== me.myVote) {
    setAccused({ round, id: me.myVote, name: players.find((p) => p.id === me.myVote)?.name ?? "That player" });
  }
  return phase === "VOTING" && !me.myVote && accused?.round === round ? accused.name : null;
}

function lineupStatus(roomView: RoomView, lineup: PlayerPublicView[]): string {
  const alive = lineup.filter((p) => p.status === "active").length;
  if (roomView.phase !== "VOTING") return `${alive} still in play`;
  if (roomView.me.status === "eliminated") return "You're out. No vote for you.";
  if (roomView.me.status !== "active") return "Watching the vote.";
  if (roomView.paused) return "Paused. Votes wait for the clock.";
  const accused = lineup.find((p) => p.id === roomView.me.myVote);
  return accused ? `You accused: ${accused.name}` : "Tap a face to accuse them.";
}

export default function PlayerGrid({ roomView, className }: { roomView: RoomView; className?: string }) {
  const { phase, me, players } = roomView;
  const lineup = players.filter((p) => p.status !== "waiting");
  const watching = players.filter((p) => p.status === "waiting");
  const gone = lineup.filter((p) => p.eliminated && GONE[p.eliminated.reason]);
  const canVote = phase === "VOTING" && me.status === "active" && !roomView.paused;
  // Last round's counts would read as this round's votes, so they stay with the verdict.
  const voteCounts = phase === "ELIMINATION" ? roomView.lastElimination?.voteCounts : undefined;
  const lost = useLostVote(roomView);
  const lostVote = canVote && lost ? `Vote again: ${lost} is gone.` : "";

  return (
    <div className={cn("w-full rounded-base border-[3px] border-black bg-paper p-0.5 pt-1.5 text-left shadow-brutal sm:p-4", className)}>
      <div className="mb-2 border-b-2 border-black px-1 pb-1 [@media(max-height:700px)]:mb-1">
        <h2 className="font-heading text-sm font-black text-ink uppercase [@media(max-height:700px)]:sr-only">The Lineup</h2>
        {/* One line in every phase, so nothing below it moves when it changes. */}
        <p className={cn("truncate text-xs leading-4 font-bold loose-bars:whitespace-normal", lostVote ? "text-crimson-ink" : "text-ink")}>
          {lostVote || lineupStatus(roomView, lineup)}
        </p>
        <LiveMessage message={lostVote} />
      </div>

      <div className="grid auto-rows-[minmax(6.5rem,auto)] grid-cols-[repeat(auto-fill,minmax(max(4.5rem,calc((100%-2rem)/5)),1fr))] items-start justify-items-center gap-x-0.5 gap-y-1 sm:gap-x-2 [@media(max-height:700px)]:auto-rows-auto [@media(max-height:700px)]:gap-y-0">
        {lineup.map((player) => {
          const isMe = player.id === me.id;
          const isVotedByMe = phase === "VOTING" && me.myVote === player.id;
          const canVoteFor = canVote && !isMe && player.status === "active";

          return (
            <AvatarTile
              key={player.id}
              avatar={player.avatar}
              name={player.name}
              isHost={player.isHost}
              isMe={isMe}
              isEliminated={player.status === "eliminated"}
              eliminatedInfo={player.eliminated}
              isAway={player.presence === "away"}
              isSelected={phase === "VOTING" ? isVotedByMe : undefined}
              voteCount={voteCounts?.[player.id]}
              actionLabel={canVoteFor ? "accuse" : undefined}
              onClick={canVoteFor ? () => connection.castVote(player.id) : undefined}
              size="md"
            />
          );
        })}
      </div>

      {gone.length > 0 && (
        <ul className="mt-2 px-1 text-xs font-bold text-ink-muted">
          {gone.map((p) => (
            <li key={p.id}>
              {p.name} {GONE[p.eliminated!.reason]}.
            </li>
          ))}
        </ul>
      )}
      {watching.length > 0 && (
        <p className="mt-2 px-1 text-xs font-bold text-ink-muted [overflow-wrap:anywhere]">
          Watching: {watching.map((p) => p.name).join(", ")}
        </p>
      )}
    </div>
  );
}
