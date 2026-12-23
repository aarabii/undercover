import { useRef, useState, useSyncExternalStore } from "react";
import type { RoomView, PlayerPublicView } from "@game/types";
import { connection } from "@/lib/connection";
import { useRescuedFocus } from "@/lib/useRescuedFocus";
import RoomCodeShare from "@/components/room/RoomCodeShare";
import RoomScreen from "@/components/common/RoomScreen";
import AvatarTile from "@/components/common/AvatarTile";
import PendingRequestsPanel from "@/components/lobby/PendingRequestsPanel";
import LobbySettings from "@/components/lobby/LobbySettings";
import PlayerManageModal from "@/components/lobby/PlayerManageModal";
import SelfEditModal from "@/components/lobby/SelfEditModal";
import { useSettingsDraft } from "@/components/lobby/useSettingsDraft";
import { startBlocker } from "@/components/lobby/limits";
import { BottomBar } from "@/components/ui/bottom-bar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Play, Lock, Unlock, LogOut, Users } from "lucide-react";

interface LobbyScreenProps {
  roomView: RoomView;
}

const WIDE = "(min-width: 1024px)";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// Two real columns, so that reading and tab order follow what is on screen.
const useTwoColumns = () =>
  useSyncExternalStore(subscribeToWidth, () => window.matchMedia(WIDE).matches);

export default function LobbyScreen({ roomView }: LobbyScreenProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerPublicView | null>(null);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [selfEditOpen, setSelfEditOpen] = useState(false);
  const [editingRules, setEditingRules] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [settings, updateSettings] = useSettingsDraft(roomView.settings);
  const wide = useTwoColumns();

  const me = roomView.players.find((p) => p.id === roomView.me.id);
  const isHost = me?.isHost ?? false;
  const activePlayers = roomView.players.filter((p) => p.status === "active");
  const admitted = roomView.players.filter((p) => p.status !== "pending");
  const blocker = startBlocker(
    settings,
    activePlayers.length,
    admitted.some((p) => p.presence === "away")
  );

  const handlePlayerClick = (player: PlayerPublicView) => {
    if (player.id === roomView.me.id) {
      setSelfEditOpen(true);
    } else if (isHost) {
      setSelectedPlayer(player);
      setManageModalOpen(true);
    }
  };

  // The requests panel goes once the last one is answered, and its button with it.
  const playersHeading = useRef<HTMLHeadingElement>(null);
  useRescuedFocus(String(roomView.pendingRequests?.length ?? 0), playersHeading);

  const code = <RoomCodeShare code={roomView.code} />;

  const requests = isHost && (
    <PendingRequestsPanel pendingRequests={roomView.pendingRequests ?? []} />
  );

  const players = (
    <section className="w-full space-y-3 rounded-base border-[3px] border-black bg-paper p-3 text-left shadow-brutal sm:p-4">
      <div className="flex min-h-9 items-center justify-between gap-2 border-b-2 border-black pb-2">
        <h2 ref={playersHeading} tabIndex={-1} className="flex items-center gap-2 whitespace-nowrap outline-none font-heading text-sm font-black uppercase tracking-wider text-ink max-[359px]:tracking-normal">
          <Users aria-hidden="true" className="size-4 shrink-0 max-[359px]:hidden" />
          Players ({activePlayers.length} / {settings.maxPlayers})
        </h2>
        {isHost && (
          <Button
            type="button"
            variant="outline"
            size="compact"
            onClick={() => connection.hostLock(!roomView.locked)}
            className="shrink-0 gap-1.5"
          >
            {roomView.locked ? (
              <Unlock aria-hidden="true" className="size-3.5" />
            ) : (
              <Lock aria-hidden="true" className="size-3.5" />
            )}
            {roomView.locked ? "Unlock room" : "Lock room"}
          </Button>
        )}
      </div>

      <p className="text-xs font-medium text-ink-muted">
        {roomView.locked && "Locked: nobody new gets in. "}
        {activePlayers.length === 1
          ? "Just you so far. Send the code."
          : isHost
            ? "Tap a face to manage it. Tap yours to change it."
            : "Tap your face to change it."}
      </p>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] justify-items-center gap-x-1 gap-y-3">
        {activePlayers.map((player) => {
          const isMe = player.id === roomView.me.id;
          return (
            <AvatarTile
              key={player.id}
              avatar={player.avatar}
              name={player.name}
              isHost={player.isHost}
              isMe={isMe}
              isAway={player.presence === "away"}
              canEdit={isMe}
              actionLabel={isMe ? "edit" : "manage"}
              onClick={isMe || isHost ? () => handlePlayerClick(player) : undefined}
            />
          );
        })}
      </div>
    </section>
  );

  const rules = (
    <LobbySettings
      settings={settings}
      playerCount={admitted.length}
      onChange={isHost ? updateSettings : undefined}
      editing={editingRules}
      onEditingChange={setEditingRules}
    />
  );

  const leave = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => setLeaving(true)}
      className="gap-1.5 self-center text-ink-muted"
    >
      <LogOut aria-hidden="true" className="size-3.5" />
      Leave room
    </Button>
  );

  const bar = (
    <BottomBar>
      {isHost ? (
        <>
          {blocker && (
            <p id="start-blocker" className="text-center text-xs font-bold text-ink">
              {blocker}
            </p>
          )}
          <Button
            type="button"
            size="lg"
            disabled={Boolean(blocker)}
            aria-describedby={blocker ? "start-blocker" : undefined}
            onClick={() => connection.hostStart()}
            className="w-full gap-2"
          >
            <Play aria-hidden="true" className="size-5 fill-black" />
            Start Game
          </Button>
        </>
      ) : (
        <p className="text-center text-sm font-bold text-ink">
          Waiting on the host. They hold all the power and they know it.
        </p>
      )}
    </BottomBar>
  );

  return (
    <RoomScreen>
      <h1 className="sr-only">Lobby</h1>

      {wide ? (
        <div className="grid grid-cols-2 items-start gap-6 pb-6">
          <div className="flex min-w-0 flex-col gap-4">
            {code}
            {requests}
            {rules}
            {leave}
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            {players}
            {bar}
          </div>
        </div>
      ) : (
        <>
          {code}
          {requests}
          {players}
          {rules}
          {leave}
          {bar}
        </>
      )}

      <PlayerManageModal
        player={selectedPlayer}
        open={manageModalOpen}
        onOpenChange={setManageModalOpen}
      />
      <SelfEditModal open={selfEditOpen} onOpenChange={setSelfEditOpen} />
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title="Leave this room?"
        description={
          isHost && activePlayers.length > 1
            ? "You give up your seat, and the crown passes to someone else."
            : "You give up your seat. To come back you have to join again."
        }
        cancelLabel="Stay"
        confirmLabel="Leave room"
        onConfirm={() => connection.leave()}
      />
    </RoomScreen>
  );
}
