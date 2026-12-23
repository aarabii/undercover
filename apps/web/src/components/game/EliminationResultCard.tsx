import type { EliminationRecord, EliminationResult, PlayerPublicView } from "@game/types";
import AvatarTile from "@/components/common/AvatarTile";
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

const ROLES = {
  CIVILIAN: { label: "Civilian", colour: "bg-lime-base" },
  UNDERCOVER: { label: "Undercover", colour: "bg-sky-base" },
  MR_WHITE: { label: "Mr. White", colour: "bg-paper border-dashed" },
};

export default function EliminationResultCard({ lastElimination, players }: EliminationResultCardProps) {
  if (!lastElimination) return null;

  const { eliminations, eliminatedId, role, reason, isTie } = lastElimination;
  const records: EliminationRecord[] =
    eliminations ?? (eliminatedId && reason ? [{ id: eliminatedId, role, reason }] : []);
  // The vote is the news; anyone else who dropped out comes after it.
  const ordered = [...records].sort((a, b) => Number(b.reason === "VOTED") - Number(a.reason === "VOTED"));

  return (
    <div className="flex w-full flex-col gap-3 animate-in fade-in duration-200">
      {isTie && (
        <div className="rounded-base border-[3px] border-black bg-amber-fade p-4 text-center shadow-brutal">
          <Scale aria-hidden="true" className="mx-auto size-8 text-ink" />
          <h2 className="font-heading text-xl font-black text-ink uppercase">TIE — Nobody Eliminated</h2>
          <p className="text-xs font-bold text-ink-muted">
            A deadlock. Nobody could agree on who looked the shadiest. Everyone survives to lie another round.
          </p>
        </div>
      )}

      {ordered.map((record) => {
        const player = players.find((p) => p.id === record.id);
        if (!player) return null;
        const identity = record.role ? ROLES[record.role] : null;
        return (
          <div
            key={record.id}
            className="flex items-center gap-3 rounded-base border-[3px] border-black bg-paper p-3 text-left shadow-brutal"
          >
            <span className="w-16 shrink-0">
              <AvatarTile avatar={player.avatar} name="" isEliminated size="sm" />
            </span>
            <div className="min-w-0 space-y-1">
              <h2 className="font-heading text-lg leading-6 font-black text-ink uppercase [overflow-wrap:anywhere]">
                {player.name} is out
              </h2>
              {identity && (
                <p className="text-xs font-bold text-ink">
                  Actual identity:{" "}
                  <span className={`inline-block rounded-tight border-2 border-black px-1.5 font-heading uppercase ${identity.colour}`}>
                    {identity.label}
                  </span>
                </p>
              )}
              <p className="text-xs font-bold text-ink-muted">
                {record.reason === "VOTED" && record.role === "MR_WHITE"
                  ? "Voted out. Mr. White gets one last guess."
                  : REASONS[record.reason]}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
