import type { EliminationRecord, EliminationResult, PlayerPublicView } from "@game/types";
import AvatarTile from "@/components/common/AvatarTile";
import { RoleTag } from "@/components/common/Tag";
import { Panel } from "@/components/ui/panel";
import { Scale } from "lucide-react";

interface EliminationResultCardProps {
  lastElimination?: EliminationResult;
  players: PlayerPublicView[];
}

const REASONS: Record<EliminationRecord["reason"], string> = {
  VOTED: "Voted out. The jury has spoken, and the jury was ruthless.",
  DISCONNECTED: "Never came back for the vote. Out by default.",
  LEFT: "Walked out of the room. Suspicious.",
  KICKED: "Removed by the host. No appeal.",
};

export default function EliminationResultCard({ lastElimination, players }: EliminationResultCardProps) {
  if (!lastElimination) return null;

  const { eliminations, eliminatedId, role, reason, isTie } = lastElimination;
  const records: EliminationRecord[] =
    eliminations ?? (eliminatedId && reason ? [{ id: eliminatedId, role, reason }] : []);
  // The vote is the news; anyone else who dropped out comes after it.
  const ordered = [...records].sort((a, b) => Number(b.reason === "VOTED") - Number(a.reason === "VOTED"));

  return (
    <div className="flex w-full flex-col gap-4 animate-in fade-in">
      {isTie && (
        <Panel tone="amber" className="flex flex-col items-center gap-2 text-center">
          <Scale aria-hidden="true" className="size-8" />
          <h2 className="type-heading">TIE — Nobody Eliminated</h2>
          <p className="type-quip">
            A deadlock. Nobody could agree on who looked the shadiest. Everyone survives to lie another round.
          </p>
        </Panel>
      )}

      {ordered.map((record) => {
        const player = players.find((p) => p.id === record.id);
        if (!player) return null;
        return (
          <Panel key={record.id} className="flex items-center gap-4 text-left">
            <span className="w-16 shrink-0">
              <AvatarTile avatar={player.avatar} name={player.name} hideName isEliminated size="sm" />
            </span>
            <div className="min-w-0 space-y-1">
              <h2 className="type-heading wrap-anywhere">{player.name} is out</h2>
              {record.role && (
                <p className="text-caption font-bold">
                  Actual identity: <RoleTag role={record.role} />
                </p>
              )}
              <p className="type-quip">
                {record.reason === "VOTED" && record.role === "MR_WHITE"
                  ? "Voted out. Mr. White gets one last guess."
                  : REASONS[record.reason]}
              </p>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
