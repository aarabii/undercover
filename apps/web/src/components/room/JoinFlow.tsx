import { useState, useEffect } from "react";
import { useGameStore } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import { checkRoom, type RoomStatus } from "@/lib/api";
import { getStoredRoomCredentials } from "@/lib/storage";
import { errorCopy } from "@/lib/errorCopy";
import ProfileEditor from "@/components/modals/ProfileEditor";
import StatusBanner from "@/components/common/StatusBanner";
import ServerUnreachable from "@/components/room/ServerUnreachable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, Loader2, ArrowLeft } from "lucide-react";

const ROOM_ERRORS = new Set(["ROOM_NOT_FOUND", "ROOM_LOCKED", "ROOM_FULL", "BANNED"]);

interface JoinFlowProps {
  initialCode?: string;
  isLockedCode?: boolean;
  onBack: () => void;
}

export default function JoinFlow({
  initialCode = "",
  isLockedCode = false,
  onBack,
}: JoinFlowProps) {
  const { profile, setProfile, connectionStatus, error, hostNotReady } = useGameStore();
  const [code, setCode] = useState(initialCode.toUpperCase().slice(0, 6));
  const [name, setName] = useState(profile.name || "Player");
  const [roomStatus, setRoomStatus] = useState<RoomStatus | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [isLocked, setIsLocked] = useState(isLockedCode);

  const seat = code.length === 6 ? getStoredRoomCredentials(code) : null;
  const banned = Boolean(seat?.banned);
  const hasSeat = seat !== null && !banned;
  // A failed lookup says nothing about the room, so let the server's hello decide
  const notFound =
    error?.code === "ROOM_NOT_FOUND" || Boolean(roomStatus && !roomStatus.exists && !roomStatus.error);

  // A wrong invite link, or a room that threw you out, has to be replaceable
  useEffect(() => {
    if (notFound || banned) setIsLocked(false);
  }, [notFound, banned]);

  // Sanitize room code: alphanumeric uppercase, strip 0, O, 1, I
  const handleCodeChange = (raw: string) => {
    const sanitized = raw
      .toUpperCase()
      .replace(/[^23456789ABCDEFGHJKLMNPQRSTUVWXYZ]/g, "")
      .slice(0, 6);
    if (connectionStatus !== "disconnected") connection.disconnect();
    useGameStore.setState({ error: null, hostNotReady: false });
    setCode(sanitized);
  };

  useEffect(() => {
    if (code.length === 6) {
      let isMounted = true;
      setIsChecking(true);
      checkRoom(code)
        .then((status) => {
          if (isMounted) {
            setRoomStatus(status);
            setIsChecking(false);
          }
        })
        .catch(() => {
          if (isMounted) {
            setRoomStatus(null);
            setIsChecking(false);
          }
        });

      return () => {
        isMounted = false;
      };
    } else {
      setRoomStatus(null);
    }
  }, [code, checkAttempt]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isJoinDisabled) return;
    const trimmed = name.trim() || profile.name || "Player";
    setProfile({ ...profile, name: trimmed });
    connection.connect(code);
  };

  const isBusy = connectionStatus === "connecting" || connectionStatus === "reconnecting";
  const isUnreachable = connectionStatus === "reconnecting";

  // Refusals about the room itself belong under the code box, the rest by the button
  const roomError = banned
    ? { code: "BANNED", message: "" }
    : error && ROOM_ERRORS.has(error.code)
      ? error
      : null;
  const lookupSaysMissing = Boolean(roomStatus && !roomStatus.exists && !roomStatus.error);
  const hasStatus = code.length === 6 && !isChecking && roomStatus !== null;
  const codeInvalid =
    notFound || Boolean(roomError) || Boolean(!hasSeat && roomStatus && (roomStatus.locked || roomStatus.full));

  const isJoinDisabled =
    code.length !== 6 ||
    !name.trim() ||
    isBusy ||
    notFound ||
    banned ||
    Boolean(!hasSeat && roomStatus && (roomStatus.locked || roomStatus.full));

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
        <h1 className="font-heading text-lg font-black text-ink">Join a room</h1>
      </div>

      <form
        onSubmit={handleJoin}
        className="space-y-5 [@media(max-height:700px)]:[&_:is(input,button)]:scroll-mb-24"
      >
        {/* Code Input Card */}
        <div className="space-y-3 rounded-base border-[3px] border-black bg-paper p-4 shadow-brutal sm:p-6">
          <label
            htmlFor="room-code-input"
            className="block text-xs font-black uppercase tracking-wider text-ink text-center font-mono"
          >
            Enter the 6-character room code
          </label>

          <div className="relative">
            <Input
              id="room-code-input"
              type="text"
              readOnly={isLocked}
              aria-invalid={codeInvalid || undefined}
              aria-describedby="room-code-status"
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              value={code}
              onChange={(e) => handleCodeChange(e.target.value)}
              placeholder="ABCXYZ"
              maxLength={6}
              className="font-mono text-center tracking-widest text-3xl font-black uppercase h-14 bg-canvas-fade border-[3px] border-black text-ink"
            />
            {isChecking && (
              <div className="absolute right-3 top-4">
                <Loader2 className="size-6 animate-spin text-ink-muted" />
              </div>
            )}
          </div>

          {/* 6-Slot Character Progress Dots */}
          <div aria-hidden="true" className="flex items-center justify-center gap-1.5 pt-0.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i < code.length
                    ? "w-5 bg-sky-base border border-black"
                    : "w-2.5 bg-line border border-black/30"
                }`}
              />
            ))}
          </div>

          <div id="room-code-status" className="empty:hidden">
            {roomError && !lookupSaysMissing ? (
              <StatusBanner variant="danger">{errorCopy(roomError)}</StatusBanner>
            ) : hasStatus && roomStatus ? (
              roomStatus.error ? (
                <StatusBanner
                  variant="warning"
                  action={
                    <Button type="button" variant="outline" size="sm" onClick={() => setCheckAttempt((n) => n + 1)}>
                      Try again
                    </Button>
                  }
                >
                  {roomStatus.error}
                </StatusBanner>
              ) : !roomStatus.exists ? (
                <StatusBanner variant="danger">
                  No room with that code. Check your spelling or host your own.
                </StatusBanner>
              ) : hasSeat && (roomStatus.locked || roomStatus.full) ? (
                <StatusBanner variant="info">You already have a seat. Walk right back in.</StatusBanner>
              ) : roomStatus.locked ? (
                <StatusBanner variant="danger">
                  Room is locked. The host is having trust issues.
                </StatusBanner>
              ) : roomStatus.full ? (
                <StatusBanner variant="warning">
                  Room at capacity. No more seats at this interrogation table.
                </StatusBanner>
              ) : roomStatus.inGame ? (
                <StatusBanner variant="info">
                  Game already started. You'll spectate until the current round finishes.
                </StatusBanner>
              ) : (
                <StatusBanner variant="success">
                  Room found. Proceed at your own risk.
                </StatusBanner>
              )
            ) : null}
          </div>
        </div>

        {/* Profile Section */}
        <div className="rounded-base border-[3px] border-black bg-paper p-4 shadow-brutal sm:p-6">
          <ProfileEditor name={name} onNameChange={setName} />
        </div>

        {isUnreachable && <ServerUnreachable />}

        {hostNotReady && (
          <StatusBanner variant="info">
            The host is still setting up. Knocking again every few seconds.
          </StatusBanner>
        )}

        {error && !roomError && <StatusBanner variant="danger">{errorCopy(error)}</StatusBanner>}

        {/* On short phones it stays in view while the form scrolls behind it. */}
        <div className="[@media(max-height:700px)]:sticky [@media(max-height:700px)]:bottom-0 [@media(max-height:700px)]:z-10 [@media(max-height:700px)]:-mx-1 [@media(max-height:700px)]:bg-canvas [@media(max-height:700px)]:px-1 [@media(max-height:700px)]:py-3">
          <Button
            type="submit"
            size="lg"
            variant="secondary"
            disabled={isJoinDisabled}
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
                      : "Sneaking In..."}
                </span>
              </>
            ) : (
              <>
                <span>Go to the Room</span>
                <ArrowRight className="size-5" />
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
