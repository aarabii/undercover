import { useEffect, useRef, useState } from "react";
import type { RoomView } from "@game/types";
import { connection } from "@/lib/connection";
import PendingRequestsPanel from "@/components/lobby/PendingRequestsPanel";
import { BottomBar } from "@/components/ui/bottom-bar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { LiveMessage } from "@/components/ui/live-message";
import { CheckCircle2, FastForward, Pause, Play, RotateCcw, UserPlus } from "lucide-react";

const HOLD_MS = 2000;
// The first tap can change the phase before the second lands, so a new one ignores taps briefly
const SETTLE_MS = 1000;

/** Stops a double tap from skipping two phases. */
function useTapGuard(phaseKey: string) {
  const [settled, setSettled] = useState("");
  const [tapped, setTapped] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSettled(phaseKey), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [phaseKey]);
  useEffect(() => {
    if (!tapped) return;
    const timer = setTimeout(() => setTapped(""), HOLD_MS);
    return () => clearTimeout(timer);
  }, [tapped]);
  // Compared while rendering, so a new phase is guarded from its first frame
  const settling = settled !== phaseKey;
  const busy = settling || tapped === phaseKey;
  const hold = (action: () => void) => {
    if (busy) return;
    setTapped(phaseKey);
    action();
  };
  return { settling, busy, hold };
}

/** Announces each person who knocks, once. */
function useKnock(pending: { id: string; name: string }[]) {
  const seen = useRef(new Set<string>());
  const [message, setMessage] = useState("");
  useEffect(() => {
    const fresh = pending.filter((p) => !seen.current.has(p.id));
    fresh.forEach((p) => seen.current.add(p.id));
    if (fresh.length) setMessage(`${fresh.map((p) => p.name).join(", ")} is waiting at the door.`);
  }, [pending]);
  return message;
}

/** What sits under the thumb during a game: the host's controls, or a word for everyone at the end. */
export default function HostBar({ roomView, className }: { roomView: RoomView; className?: string }) {
  const { phase, paused } = roomView;
  const isHost = roomView.players.some((p) => p.id === roomView.me.id && p.isHost);
  const pending = (isHost && roomView.pendingRequests) || [];
  const missing = (roomView.totalVoters ?? 0) - (roomView.votedCount ?? 0);
  const [doorOpen, setDoorOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const knock = useKnock(pending);
  const { settling, busy, hold } = useTapGuard(`${phase}:${roomView.round}`);

  // Neither question means anything once the moment has passed.
  useEffect(() => setEnding(false), [phase]);
  useEffect(() => {
    if (pending.length === 0) setDoorOpen(false);
  }, [pending.length]);

  const isOver = phase === "GAME_OVER";
  const canPause = phase === "DISCUSSION" || phase === "VOTING" || phase === "MRWHITE_GUESS";
  const canSkip = phase === "ROLE_REVEAL" || phase === "DISCUSSION";
  const hasControls = isHost && (canPause || canSkip);
  const visible = isOver || hasControls || pending.length > 0;

  return (
    <>
      <LiveMessage message={knock} />
      {visible && (
        <BottomBar className={className}>
          {pending.length > 0 && (
            <Button type="button" variant="secondary" size="sm" onClick={() => setDoorOpen(true)}>
              <UserPlus aria-hidden="true" className="size-4 shrink-0" />
              {pending.length} waiting at the door
            </Button>
          )}

          {isOver &&
            (isHost ? (
              <Button type="button" size="lg" onClick={() => connection.hostPlayAgain()}>
                <RotateCcw aria-hidden="true" className="size-6" />
                Play Again
              </Button>
            ) : (
              <p className="type-quip text-center">
                Waiting for the host to hit rematch and ruin more friendships.
              </p>
            ))}

          {hasControls && (
            <div className="flex flex-wrap gap-2 [&>*]:flex-1">
              {canPause && (
                <Button
                  type="button"
                  variant="outline"
                  // It can appear right under a finger that is tapping Skip
                  aria-disabled={settling}
                  onClick={() => !settling && (paused ? connection.hostResume() : connection.hostPause())}
                >
                  {paused ? <Play aria-hidden="true" className="size-4 shrink-0" /> : <Pause aria-hidden="true" className="size-4 shrink-0" />}
                  {paused ? "Resume" : "Pause"}
                </Button>
              )}
              {canSkip && (
                // Not disabled, which would drop the keyboard's place
                <Button
                  type="button"
                  variant="secondary"
                  aria-disabled={busy}
                  onClick={() => hold(() => connection.hostSkip())}
                >
                  <FastForward aria-hidden="true" className="size-4 shrink-0" />
                  Skip Timer
                </Button>
              )}
              {phase === "VOTING" && (
                <Button
                  type="button"
                  aria-disabled={busy}
                  onClick={() => !busy && (missing > 0 ? setEnding(true) : hold(() => connection.hostEndVoting()))}
                >
                  <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
                  End voting
                </Button>
              )}
            </div>
          )}
        </BottomBar>
      )}

      <ConfirmDialog
        open={ending && phase === "VOTING"}
        onOpenChange={setEnding}
        title="End voting now?"
        description={`${missing === 1 ? "1 player has" : `${missing} players have`} not voted. Their say is lost, and the votes already in decide it.`}
        cancelLabel="Keep voting"
        confirmLabel="End voting"
        confirmVariant="primary"
        onConfirm={() => hold(() => connection.hostEndVoting())}
      />

      <Dialog open={doorOpen} onOpenChange={setDoorOpen}>
        <DialogContent
          className="max-w-sm max-2xs:p-2"
          header={
            <DialogHeader title="Let them in?" description="Anyone you approve watches until the next game." />
          }
        >
          <PendingRequestsPanel pendingRequests={pending} />
        </DialogContent>
      </Dialog>
    </>
  );
}
