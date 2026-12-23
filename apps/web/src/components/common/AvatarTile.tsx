import type { AvatarConfig, Role, ElimReason } from "@game/types";
import { useAvatarDataUri } from "@/components/common/useAvatarDataUri";
import { Crown, Skull, Check, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AvatarTileProps {
  avatar: AvatarConfig;
  name: string;
  isHost?: boolean;
  isMe?: boolean;
  isEliminated?: boolean;
  eliminatedInfo?: {
    reason: ElimReason;
    role?: Role;
  };
  isAway?: boolean;
  /** Pass true or false when the tile is one of several choices; leave it out otherwise. */
  isSelected?: boolean;
  voteCount?: number;
  /** Shows the pencil. It is only a badge: the whole tile is the control. */
  canEdit?: boolean;
  /** What a tap does, read out after the name. */
  actionLabel?: string;
  onClick?: () => void;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const ROLE_TAGS: Record<Role, { label: string; className: string }> = {
  CIVILIAN: { label: "Civilian", className: "bg-lime-base" },
  UNDERCOVER: { label: "Undercover", className: "bg-sky-base" },
  MR_WHITE: { label: "Mr. White", className: "bg-paper border-dashed" },
};

const TAG = "inline-block whitespace-nowrap rounded-tight border border-black text-xs leading-4 text-ink";

export default function AvatarTile({
  avatar,
  name,
  isHost = false,
  isMe = false,
  isEliminated = false,
  eliminatedInfo,
  isAway = false,
  isSelected,
  voteCount,
  canEdit = false,
  actionLabel = canEdit ? "edit" : undefined,
  onClick,
  size = "md",
  className,
}: AvatarTileProps) {
  const dataUri = useAvatarDataUri(avatar);
  const isClickable = Boolean(onClick && !isEliminated);
  const role = isEliminated && eliminatedInfo?.role ? ROLE_TAGS[eliminatedInfo.role] : null;
  const votes = voteCount ? `${voteCount} ${voteCount === 1 ? "vote" : "votes"}` : null;

  const ringClasses = isEliminated
    ? "border-2 opacity-75 grayscale"
    : isSelected
    ? "border-4 bg-sky-tint shadow-[3px_3px_0px_#000]"
    : isAway
    ? "border-2 border-dashed opacity-60"
    : isMe
    ? "border-[3px] bg-mint-fade shadow-[2px_2px_0px_#10B981]"
    : "border-2 bg-paper shadow-[2px_2px_0px_#000]";

  const content = (
    <>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-full border-black p-1",
          { sm: "size-14", md: "size-15", lg: "size-28 p-1.5" }[size],
          ringClasses
        )}
      >
        <span className="flex size-full items-center justify-center overflow-hidden rounded-full">
          {/* Empty alt: the name is written underneath. */}
          <img
            src={dataUri}
            alt=""
            className={cn("pointer-events-none size-full object-contain", isEliminated && "grayscale contrast-125")}
          />
        </span>

        {isHost && (
          <span aria-hidden="true" title="Host" className="absolute -top-1.5 -right-1.5 z-10 flex size-6 items-center justify-center rounded-full border-2 border-black bg-amber-base shadow-[1px_1px_0px_#000]">
            <Crown className="size-3.5 fill-black text-black" />
          </span>
        )}

        {isSelected && !isEliminated && (
          <span aria-hidden="true" title="Your vote" className="absolute -top-1.5 -left-1.5 z-10 flex size-6 items-center justify-center rounded-full border-2 border-black bg-lime-base shadow-[1px_1px_0px_#000]">
            <Check className="size-3.5 stroke-[3] text-black" />
          </span>
        )}

        {isEliminated && (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
            <span className="flex rotate-[-8deg] rounded-full border-2 border-black bg-crimson-base p-1.5 shadow-[2px_2px_0px_#000]">
              <Skull className="size-5 text-white" />
            </span>
          </span>
        )}

        {canEdit && (
          <span aria-hidden="true" className="absolute -right-1 -bottom-1 z-10 flex rounded-full border-2 border-black bg-amber-base p-1 shadow-[2px_2px_0px_#000]">
            <Pencil className={cn("text-black", size === "lg" ? "size-4" : "size-3")} />
          </span>
        )}
      </span>

      <span className="flex w-full flex-col items-center gap-0.5">
        {name && (
          <span
            className={cn(
              "line-clamp-2 w-full text-xs leading-4 font-bold tracking-tight [overflow-wrap:anywhere]",
              isEliminated ? "text-ink-muted line-through" : "text-ink"
            )}
          >
            {name}
          </span>
        )}
        {isMe && !isEliminated && <span className={cn(TAG, "bg-mint-tint px-1 font-black uppercase")}>You</span>}
        {isAway && !isEliminated && <span className="text-xs leading-4 font-bold text-ink-muted">away</span>}
        {/* Tight and in normal case, so that "Undercover" fits a 64 px tile. */}
        {role && <span className={cn(TAG, "px-px font-bold tracking-[-0.06em]", role.className)}>{role.label}</span>}
        {votes && <span className={cn(TAG, "bg-crimson-base px-1 font-mono font-bold tracking-tighter")}>{votes}</span>}
      </span>
    </>
  );

  const classes = cn(
    "relative flex flex-col items-center gap-1 rounded-base py-1 text-center select-none",
    { sm: "w-16", md: "w-full min-w-16 max-w-24", lg: "w-32" }[size],
    isSelected && !isEliminated && "bg-sky-fade",
    className
  );

  if (isClickable) {
    return (
      <button
        type="button"
        data-testid="player-tile"
        title={name || undefined}
        aria-label={[name, isMe && "you", isHost && "host", isAway && "away", role?.label, votes, actionLabel]
          .filter(Boolean)
          .join(", ")}
        aria-pressed={isSelected}
        onClick={onClick}
        className={cn(
          classes,
          "min-h-18 cursor-pointer transition-transform active:translate-y-0.5 focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black"
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-testid="player-tile" title={name || undefined} className={classes}>
      {content}
      {isHost && <span className="sr-only">, host</span>}
      {isEliminated && <span className="sr-only">, eliminated</span>}
      {isSelected && <span className="sr-only">, your vote</span>}
    </div>
  );
}
