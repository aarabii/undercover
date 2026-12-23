import { useEffect, useRef, useState } from "react";
import type { PlayerPublicView } from "@game/types";
import { connection } from "@/lib/connection";
import { useRescuedFocus } from "@/lib/useRescuedFocus";
import { useGameStore } from "@/stores/gameStore";
import AvatarTile from "@/components/common/AvatarTile";
import { Button } from "@/components/ui/button";
import { LiveMessage } from "@/components/ui/live-message";
import { Check, UserPlus, X } from "lucide-react";

interface PendingRequestsPanelProps {
  pendingRequests: PlayerPublicView[];
}

const SHOWN_AT_FIRST = 3;

/** Speaks up only when somebody new knocks, not when the queue shrinks. */
function useKnockAnnouncement(requests: PlayerPublicView[]) {
  const seen = useRef(new Set<string>());
  const [message, setMessage] = useState("");

  useEffect(() => {
    const newcomers = requests.filter((r) => !seen.current.has(r.id));
    newcomers.forEach((r) => seen.current.add(r.id));
    if (newcomers.length === 0) return;
    setMessage(
      requests.length === 1
        ? `${newcomers[0].name} wants to join.`
        : `${requests.length} people are waiting to join.`
    );
  }, [requests]);

  return requests.length ? message : "";
}

export default function PendingRequestsPanel({ pendingRequests }: PendingRequestsPanelProps) {
  const announcement = useKnockAnnouncement(pendingRequests);
  const [expanded, setExpanded] = useState(false);
  const roomView = useGameStore((s) => s.roomView);
  const heading = useRef<HTMLHeadingElement>(null);
  useRescuedFocus(pendingRequests.map((r) => r.id).join(), heading);

  // Kept mounted with an empty queue, so the first knock is read out too.
  if (pendingRequests.length === 0) return <LiveMessage message="" />;

  const seats = roomView
    ? roomView.settings.maxPlayers - roomView.players.filter((p) => p.status !== "pending").length
    : pendingRequests.length;
  const full = seats <= 0;
  const hidden = expanded ? 0 : Math.max(0, pendingRequests.length - SHOWN_AT_FIRST);
  const shown = pendingRequests.slice(0, pendingRequests.length - hidden);

  return (
    <>
      <LiveMessage message={announcement} />
      <section className="w-full space-y-3 rounded-base border-[3px] border-black bg-rose-fade p-3 text-left shadow-brutal sm:p-4">
        <div className="flex min-h-9 items-center justify-between gap-2">
          <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2 outline-none font-heading text-sm font-black uppercase tracking-wider text-ink">
            <UserPlus aria-hidden="true" className="size-4 shrink-0" />
            At the door ({pendingRequests.length})
          </h2>
          {pendingRequests.length > 1 && !full && (
            <Button
              type="button"
              variant="lime"
              size="compact"
              className="shrink-0"
              onClick={() => pendingRequests.slice(0, seats).forEach((r) => connection.hostApprove(r.id))}
            >
              Approve all
            </Button>
          )}
        </div>

        {full && (
          <p className="text-xs font-bold text-ink">
            The room is full. Raise the player limit or remove someone first.
          </p>
        )}

        <ul className="space-y-2">
          {shown.map((request) => (
            <li
              key={request.id}
              data-testid={`pending-request-${request.name}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-base border-2 border-black bg-paper p-2 shadow-brutal-sm"
            >
              <div aria-hidden="true" className="shrink-0">
                <AvatarTile avatar={request.avatar} name="" size="sm" />
              </div>
              <span className="min-w-0 flex-1 text-sm font-bold text-ink [overflow-wrap:anywhere]">
                {request.name}
              </span>
              <div className="flex w-full gap-3 sm:w-auto">
                <Button
                  type="button"
                  variant="lime"
                  size="sm"
                  disabled={full}
                  onClick={() => connection.hostApprove(request.id)}
                  className="flex-1 gap-1.5"
                >
                  <Check aria-hidden="true" className="size-4" />
                  Approve
                </Button>
                <Button
                  type="button"
                  variant="subtleDanger"
                  size="sm"
                  onClick={() => connection.hostDecline(request.id)}
                  className="flex-1 gap-1.5"
                >
                  <X aria-hidden="true" className="size-4" />
                  Decline
                </Button>
              </div>
            </li>
          ))}
        </ul>

        {hidden > 0 && (
          <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setExpanded(true)}>
            Show {hidden} more
          </Button>
        )}
      </section>
    </>
  );
}
