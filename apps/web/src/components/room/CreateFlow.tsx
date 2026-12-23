import { useState, useEffect, useRef } from "react";
import { useGameStore } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import { reserveRoom } from "@/lib/reservation";
import { getReservation } from "@/lib/storage";
import { errorCopy } from "@/lib/errorCopy";
import RoomCodeShare from "@/components/room/RoomCodeShare";
import ProfileEditor from "@/components/modals/ProfileEditor";
import StatusBanner from "@/components/common/StatusBanner";
import ServerUnreachable from "@/components/room/ServerUnreachable";
import { Button } from "@/components/ui/button";
import { ArrowRight, Loader2, ArrowLeft } from "lucide-react";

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
  const isBusy = connectionStatus === "connecting" || connectionStatus === "reconnecting";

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
    <div className="w-full max-w-md mx-auto space-y-5">
      {/* Top Navigation Row */}
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBack}
          className="flex items-center gap-1.5"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          <span>Back to Menu</span>
        </Button>
        <h1 className="font-heading text-lg font-black text-ink">Host a room</h1>
      </div>

      {isCreating ? (
        <div className="p-8 text-center bg-paper border-[3px] border-black rounded-base shadow-brutal space-y-3">
          <Loader2 className="size-8 animate-spin mx-auto text-ink" />
          <p className="font-heading font-black text-lg text-ink">
            Securing a room code. Sabotaging trust...
          </p>
          {/* Cloudflare's bot check draws itself here */}
          <div ref={widgetRef} className="flex justify-center empty:hidden" />
        </div>
      ) : createError ? (
        <div role="alert" className="p-6 text-center bg-crimson-fade border-[3px] border-black rounded-base shadow-brutal space-y-4">
          <p className="font-heading font-black text-crimson-ink text-lg">Room Creation Failed</p>
          <p className="text-xs font-bold text-ink">{createError}</p>
          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={retry}
          >
            Give It Another Shot
          </Button>
        </div>
      ) : roomGone ? (
        <div className="space-y-4">
          <StatusBanner variant="danger">{errorCopy(error!)}</StatusBanner>
          <Button type="button" size="lg" variant="primary" className="w-full" onClick={createAnother}>
            Create a new room
          </Button>
        </div>
      ) : (
        <>
          <form onSubmit={handleGoToRoom} className="space-y-5">
            {/* Profile Section */}
            <div className="rounded-base border-[3px] border-black bg-paper p-4 shadow-brutal sm:p-6">
              <ProfileEditor name={name} onNameChange={setName} />
            </div>

            {connectionStatus === "reconnecting" && <ServerUnreachable />}

            {hostNotReady && (
              <StatusBanner variant="info">
                The host is still setting up. Knocking again every few seconds.
              </StatusBanner>
            )}

            {/* Error Message banner */}
            {error && <StatusBanner variant="danger">{errorCopy(error)}</StatusBanner>}

            {/* Go to the Room CTA Button */}
            <Button
              type="submit"
              size="lg"
              variant="primary"
              disabled={!name.trim() || isBusy}
              className="w-full flex items-center justify-center gap-2"
            >
              {isBusy ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  <span>
                    {connectionStatus === "reconnecting"
                      ? "Still Trying..."
                      : hostNotReady
                        ? "Waiting on the Host..."
                        : "Taking Your Seat..."}
                  </span>
                </>
              ) : (
                <>
                  <span>Go to the Room</span>
                  <ArrowRight className="size-5" />
                </>
              )}
            </Button>
          </form>

          {/* After the form, so a host on a small phone meets their name and the button first */}
          <RoomCodeShare code={code} variant="full" />
        </>
      )}
    </div>
  );
}
