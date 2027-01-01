import { useState, type ReactNode } from "react";
import type { AvatarConfig, Role, ElimReason } from "@game/types";
import { Check, Crown, Pencil, Skull } from "lucide-react";
import { RoleTag, Tag } from "@/components/common/Tag";
import { useAvatarDataUri } from "@/components/common/useAvatarDataUri";
import { secretFace } from "@/lib/easterEgg";
import { ROLES } from "@/lib/roles";
import { cn } from "@/lib/utils";

export interface AvatarTileProps {
  avatar: AvatarConfig;
  name: string;
  /** Leaves the name out, also for screen readers, where it is already written beside the tile. */
  hideName?: boolean;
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

const TILE = { sm: "w-16", md: "w-full min-w-16 max-w-24", lg: "w-32" };
const FACE = { sm: "size-14", md: "size-14", lg: "size-28" };

/** A small round mark on the edge of the face. */
function Mark({ title, className, children }: { title?: string; className: string; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      title={title}
      className={cn("absolute z-above flex size-6 items-center justify-center rounded-full border-thin border-ink [&>svg]:size-4", className)}
    >
      {children}
    </span>
  );
}

function faceLook({ isEliminated, isSelected, isAway, isMe }: Partial<AvatarTileProps>): string {
  if (isEliminated) return "border-thin opacity-75 grayscale";
  if (isSelected) return "border-thick bg-sky-tint shadow-brutal-sm";
  if (isAway) return "border-thin border-dashed opacity-60";
  if (isMe) return "border-thick bg-amber-tint shadow-brutal-sm";
  return "border-thin bg-paper shadow-brutal-sm";
}

export default function AvatarTile({
  avatar,
  name: fullName,
  hideName = false,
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
  const picked = useAvatarDataUri(avatar);
  const [secretFailed, setSecretFailed] = useState(false);
  const secret = secretFailed ? null : secretFace(fullName);
  const name = hideName ? "" : fullName;
  const isClickable = Boolean(onClick && !isEliminated);
  const role = isEliminated ? eliminatedInfo?.role : undefined;
  const votes = voteCount ? `${voteCount} ${voteCount === 1 ? "vote" : "votes"}` : null;

  const content = (
    <>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center rounded-full border-ink p-1",
          FACE[size],
          faceLook({ isEliminated, isSelected, isAway, isMe })
        )}
      >
        {/* Empty alt: the name is written underneath. */}
        <img
          src={secret ?? picked}
          // Whatever goes wrong with the easter egg, the player's own pick is always there
          onError={() => secret && setSecretFailed(true)}
          alt=""
          className={cn("pointer-events-none size-full rounded-full object-contain", isEliminated && "contrast-125")}
        />

        {isHost && (
          <Mark title="Host" className="-top-2 -right-2 bg-amber-base">
            <Crown className="fill-ink" />
          </Mark>
        )}
        {isSelected && !isEliminated && (
          <Mark title="Your vote" className="-top-2 -left-2 bg-ink text-paper">
            <Check strokeWidth={4} />
          </Mark>
        )}
        {isEliminated && (
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center rounded-full bg-scrim">
            <span className="flex -rotate-8 rounded-full border-thin border-ink bg-paper p-1">
              <Skull className="size-6" />
            </span>
          </span>
        )}
        {canEdit && (
          <Mark className="-right-2 -bottom-2 bg-amber-base">
            <Pencil />
          </Mark>
        )}
      </span>

      <span className="flex w-full flex-col items-center">
        {name && (
          <span
            className={cn(
              "line-clamp-2 w-full text-caption font-bold tracking-tight wrap-anywhere",
              isEliminated && "text-ink-muted line-through"
            )}
          >
            {name}
          </span>
        )}
        {isMe && !isEliminated && <Tag className="bg-amber-tint">You</Tag>}
        {isAway && !isEliminated && <span className="type-hint">away</span>}
        {/* Tight, so that "Undercover" fits a 64 px tile. */}
        {role && <RoleTag role={role} className="px-0 tracking-squeezed" />}
        {votes && <Tag className="bg-ink tracking-tight text-paper">{votes}</Tag>}
      </span>
    </>
  );

  const classes = cn(
    "relative flex flex-col items-center gap-1 rounded-base py-1 text-center text-ink select-none",
    TILE[size],
    isSelected && !isEliminated && "bg-sky-fade",
    className
  );

  if (isClickable) {
    return (
      <button
        type="button"
        data-testid="player-tile"
        title={name || undefined}
        aria-label={[name, isMe && "you", isHost && "host", isAway && "away", role && ROLES[role].label, votes, actionLabel]
          .filter(Boolean)
          .join(", ")}
        aria-pressed={isSelected}
        onClick={onClick}
        className={cn(classes, "min-h-18 cursor-pointer transition-transform hover:-translate-y-px active:translate-y-px")}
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
