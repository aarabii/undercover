import { useState, useEffect, useRef } from "react";
import { useGameStore, useIsConnecting } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import { reserveRoom } from "@/lib/reservation";
import { getReservation } from "@/lib/storage";
import { errorCopy } from "@/lib/errorCopy";
import RoomCodeShare from "@/components/room/RoomCodeShare";
import ProfileEditor from "@/components/modals/ProfileEditor";
import StatusBanner from "@/components/common/StatusBanner";
import NoticeCard from "@/components/common/NoticeCard";
import ServerUnreachable, { HostNotReady } from "@/components/room/ServerUnreachable";
import FlowHeader from "@/components/room/FlowHeader";
import EnterRoomButton from "@/components/room/EnterRoomButton";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Loader2 } from "lucide-react";

interface CreateFlowProps {
  initialCode?: string;
  onBack: () => void;
}

export default function CreateFlow({ initialCode, onBack }: CreateFlowProps) {
  const { profile, setProfile, connectionStatus, error, hostNotReady } = useGameStore();
  const [code, setCode] = useState(() => initialCode || getReservation()?.code || "");
  const [name, setName] = useState(profile.name || "Host");
  const [createError, setCreateError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const widgetRef = useRef<HTMLDivElement>(null);
  const isCreating = !code && !createError;
  const roomGone = error?.code === "ROOM_NOT_FOUND";
  const isBusy = useIsConnecting();

  useEffect(() => {
    if (code) return;
    const abort = new AbortController();
    reserveRoom(widgetRef.current, abort.signal)
      .then((reserved) => !abort.signal.aborted && setCode(reserved))
      .catch((err) => {
        if (!abort.signal.aborted) setCreateError(err.message || "Failed to create room");
      });
    return () => abort.abort();
  }, [code, attempt]);

  const retry = () => {
    setCreateError(null);
    setAttempt((n) => n + 1);
  };

  const createAnother = () => {
    useGameStore.getState().setError(null);
    setCode("");
    retry();
  };

  const handleGoToRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !name.trim() || isBusy) return;
    const trimmed = name.trim();
    setProfile({ ...profile, name: trimmed });
    connection.connect(code);
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 short:gap-4">
      <FlowHeader title="Host a room" onBack={onBack} />

      {isCreating ? (
        <NoticeCard
          as="h2"
          icon={<Loader2 className="size-8 animate-spin" />}
          title="Securing a room code. Sabotaging trust..."
        >
          {/* Cloudflare's bot check draws itself here */}
          <div ref={widgetRef} className="flex justify-center empty:hidden" />
        </NoticeCard>
      ) : createError ? (
        <NoticeCard role="alert" as="h2" title="Room Creation Failed" text={createError}>
          <Button type="button" onClick={retry}>
            Give It Another Shot
          </Button>
        </NoticeCard>
      ) : roomGone ? (
        <div className="flex flex-col gap-4">
          <StatusBanner variant="danger">{errorCopy(error!)}</StatusBanner>
          <Button type="button" size="lg" className="w-full" onClick={createAnother}>
            Create a new room
          </Button>
        </div>
      ) : (
        <>
          <form onSubmit={handleGoToRoom} className="flex flex-col gap-6 short:gap-4">
            <Panel>
              <ProfileEditor name={name} onNameChange={setName} />
            </Panel>

            {connectionStatus === "reconnecting" && <ServerUnreachable />}

            {hostNotReady && <HostNotReady />}

            {error && <StatusBanner variant="danger">{errorCopy(error)}</StatusBanner>}

            <EnterRoomButton disabled={!name.trim() || isBusy} busyText="Taking Your Seat..." />
          </form>

          {/* After the form, so a host on a small phone meets their name and the button first */}
          <RoomCodeShare code={code} />
        </>
      )}
    </div>
  );
}
