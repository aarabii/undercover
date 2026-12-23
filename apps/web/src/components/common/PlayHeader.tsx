import { useEffect, useState } from "react";
import type { RoomView } from "@game/types";
import AppHeader from "@/components/common/AppHeader";
import RulesDialog from "@/components/modals/RulesDialog";
import ShareDialog from "@/components/room/ShareDialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { connection } from "@/lib/connection";
import { pinBar } from "@/lib/pinnedBars";
import { useGameStore } from "@/stores/gameStore";
import { GiSecretBook } from "react-icons/gi";
import { LogOut, Menu, Share2, StopCircle } from "lucide-react";

/** Publishes the header's height, which changes when a message bar joins it, for what sticks below. */
function useHeaderHeight() {
  useEffect(() => {
    const header = document.getElementById("play-header")?.parentElement;
    if (!header) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--header-h", `${header.offsetHeight}px`));
    observer.observe(header);
    const unpin = pinBar(header);
    return () => {
      observer.disconnect();
      unpin();
    };
  }, []);
}

function leaveWarning(view: RoomView, isHost: boolean): string {
  if (view.me.status === "pending") return "Your request is dropped. The host will not see it again.";
  const next = isHost ? " Someone else becomes host." : "";
  if (view.phase === "LOBBY" || view.phase === "GAME_OVER") return `You give up your seat.${next}`;
  if (view.me.status === "active") return `You're out of this game for good, and everyone learns your role.${next}`;
  return `You give up your seat for good.${next}`;
}

function RoomHeader({ roomView }: { roomView: RoomView }) {
  const [share, setShare] = useState(false);
  const [rules, setRules] = useState(false);
  const [menu, setMenu] = useState(false);
  const [asking, setAsking] = useState<"leave" | "end" | null>(null);
  const [menuShare, setMenuShare] = useState(false);

  const isHost = roomView.players.some((p) => p.id === roomView.me.id && p.isHost);
  const canEnd = isHost && roomView.phase !== "LOBBY" && roomView.phase !== "GAME_OVER";
  const everyone = roomView.players.length;

  return (
    <header data-in-room className="flex w-full flex-wrap items-center gap-2 select-none">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-base border-[3px] border-black bg-amber-base p-0.5 shadow-brutal-sm">
        <img src="/favicon.svg" alt="Undercover" className="size-full" />
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setShare(true)}
        aria-label={`Invite friends: room code ${roomView.code}`}
        className="gap-1.5 px-2 font-mono text-base tracking-widest"
      >
        {roomView.code}
        <Share2 aria-hidden="true" className="size-3.5 shrink-0 max-[359px]:hidden" />
      </Button>

      <nav className="ml-auto flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setRules(true)} className="gap-1.5">
          <GiSecretBook aria-hidden="true" className="size-4 shrink-0" />
          Rules
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Room menu"
          aria-haspopup="dialog"
          onClick={() => setMenu(true)}
          className="w-11 px-0"
        >
          <Menu aria-hidden="true" className="size-5" />
        </Button>
      </nav>

      <ShareDialog code={roomView.code} open={share} onOpenChange={setShare} />
      <RulesDialog open={rules} onOpenChange={setRules} />

      <Dialog open={menu} onOpenChange={setMenu}>
        <DialogContent className="max-w-xs">
          <DialogHeader className="text-left">
            <DialogTitle>Room {roomView.code}</DialogTitle>
            <DialogDescription>Choose carefully. People are watching.</DialogDescription>
          </DialogHeader>
          <Button type="button" variant="rose" onClick={() => setMenuShare(true)} className="w-full gap-2">
            <Share2 aria-hidden="true" className="size-4" />
            Invite friends
          </Button>
          <Button type="button" variant="subtleDanger" onClick={() => setAsking("leave")} className="w-full gap-2">
            <LogOut aria-hidden="true" className="size-4" />
            Leave room
          </Button>
          {canEnd && (
            <Button type="button" variant="subtleDanger" onClick={() => setAsking("end")} className="mt-4 w-full gap-2">
              <StopCircle aria-hidden="true" className="size-4" />
              End game
            </Button>
          )}

          {/* Nested, so that backing out returns to the menu. */}
          <ShareDialog code={roomView.code} open={menuShare} onOpenChange={setMenuShare} />
          <ConfirmDialog
            open={asking === "leave"}
            onOpenChange={() => setAsking(null)}
            title="Leave the room?"
            description={leaveWarning(roomView, isHost)}
            cancelLabel="Stay"
            confirmLabel="Leave room"
            onConfirm={() => {
              setMenu(false);
              connection.leave();
            }}
          />
          <ConfirmDialog
            open={asking === "end" && canEnd}
            onOpenChange={() => setAsking(null)}
            title="End the game for everyone?"
            description={`All ${everyone} players go back to the lobby. These roles, words and votes are thrown away.`}
            cancelLabel="Keep playing"
            confirmLabel="End game"
            onConfirm={() => {
              setMenu(false);
              connection.hostEndGame();
            }}
          />
        </DialogContent>
      </Dialog>
    </header>
  );
}

/** /play's header. The landing page keeps AppHeader, so that it never downloads the game. */
export default function PlayHeader() {
  const roomView = useGameStore((s) => (s.declined || s.kicked || s.replaced || s.roomClosed ? null : s.roomView));
  useHeaderHeight();

  return roomView ? <RoomHeader roomView={roomView} /> : <AppHeader variant="play" />;
}
