import { useEffect, useRef, useState } from "react";
import type { PlayerPublicView } from "@game/types";
import { connection } from "@/lib/connection";
import { useRescuedFocus } from "@/lib/useRescuedFocus";
import { useGameStore } from "@/stores/gameStore";
import AvatarTile from "@/components/common/AvatarTile";
import { Button } from "@/components/ui/button";
import { LiveMessage } from "@/components/ui/live-message";
import { Panel, PanelHeader } from "@/components/ui/panel";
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
      {/* Tighter on the narrowest phones, so both answers fit on one row, even inside a dialog. */}
      <Panel as="section" tone="sky" className="flex w-full flex-col gap-4 max-2xs:p-2">
        <PanelHeader
          headingRef={heading}
          icon={<UserPlus aria-hidden="true" className="size-4 shrink-0" />}
          title={`At the door (${pendingRequests.length})`}
          action={
            pendingRequests.length > 1 &&
            !full && (
              <Button
                type="button"
                variant="secondary"
                size="compact"
                className="shrink-0"
                onClick={() => pendingRequests.slice(0, seats).forEach((r) => connection.hostApprove(r.id))}
              >
                Approve all
              </Button>
            )
          }
        />

        {full && <p className="font-bold">The room is full. Raise the player limit or remove someone first.</p>}

        <ul className="flex flex-col gap-2">
          {shown.map((request) => (
            <Panel
              as="li"
              level="inset"
              key={request.id}
              data-testid={`pending-request-${request.name}`}
              className="flex flex-wrap items-center gap-2 p-2"
            >
              <div aria-hidden="true" className="shrink-0">
                <AvatarTile avatar={request.avatar} name={request.name} hideName size="sm" />
              </div>
              <span className="min-w-0 flex-1 font-bold wrap-anywhere">{request.name}</span>
              <div className="flex w-full gap-2 sm:w-auto">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={full}
                  onClick={() => connection.hostApprove(request.id)}
                  className="flex-1 px-2"
                >
                  <Check aria-hidden="true" className="size-4" />
                  Approve
                </Button>
                <Button
                  type="button"
                  variant="quietDanger"
                  size="sm"
                  onClick={() => connection.hostDecline(request.id)}
                  className="flex-1 px-2"
                >
                  <X aria-hidden="true" className="size-4" />
                  Decline
                </Button>
              </div>
            </Panel>
          ))}
        </ul>

        {hidden > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => setExpanded(true)}>
            Show {hidden} more
          </Button>
        )}
      </Panel>
    </>
  );
}
