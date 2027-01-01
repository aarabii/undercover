import { useState, useEffect, type ReactNode } from "react";
import { useGameStore, useIsConnecting } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import { checkRoom, type RoomStatus } from "@/lib/api";
import { getStoredRoomCredentials } from "@/lib/storage";
import { errorCopy } from "@/lib/errorCopy";
import ProfileEditor from "@/components/modals/ProfileEditor";
import StatusBanner from "@/components/common/StatusBanner";
import ServerUnreachable, { HostNotReady } from "@/components/room/ServerUnreachable";
import FlowHeader from "@/components/room/FlowHeader";
import EnterRoomButton from "@/components/room/EnterRoomButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { Loader2 } from "lucide-react";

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
      setIsChecking(false);
    }
  }, [code, checkAttempt]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isJoinDisabled) return;
    const trimmed = name.trim() || profile.name || "Player";
    setProfile({ ...profile, name: trimmed });
    connection.connect(code);
  };

  const isBusy = useIsConnecting();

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

  // What to say under the code box. The order of the checks matters.
  const lookupMessage = (): { variant: "info" | "success" | "warning" | "danger"; text: string; action?: ReactNode } | null => {
    if (roomError && !lookupSaysMissing) return { variant: "danger", text: errorCopy(roomError) };
    if (!hasStatus || !roomStatus) return null;
    if (roomStatus.error) {
      return {
        variant: "warning",
        text: roomStatus.error,
        action: (
          <Button type="button" variant="outline" size="sm" onClick={() => setCheckAttempt((n) => n + 1)}>
            Try again
          </Button>
        ),
      };
    }
    if (!roomStatus.exists) return { variant: "danger", text: "No room with that code. Check your spelling or host your own." };
    if (hasSeat && (roomStatus.locked || roomStatus.full)) {
      return { variant: "info", text: "You already have a seat. Walk right back in." };
    }
    if (roomStatus.locked) return { variant: "danger", text: "Room is locked. The host is having trust issues." };
    if (roomStatus.full) return { variant: "warning", text: "Room at capacity. No more seats at this interrogation table." };
    if (roomStatus.inGame) {
      return { variant: "info", text: "Game already started. You'll spectate until the current round finishes." };
    }
    return { variant: "success", text: "Room found. Proceed at your own risk." };
  };
  const lookup = lookupMessage();

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 short:gap-4">
      <FlowHeader title="Join a room" onBack={onBack} />

      <form onSubmit={handleJoin} className="flex flex-col gap-6 short:gap-4 short:[&_:is(input,button)]:scroll-mb-24">
        <Panel className="flex flex-col gap-4">
          <label htmlFor="room-code-input" className="type-label block text-center">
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
              className="type-code h-16 bg-paper text-center text-display tracking-code"
            />
            {isChecking && (
              <div className="absolute inset-y-0 right-4 flex items-center">
                <Loader2 className="size-6 animate-spin text-ink-muted" />
              </div>
            )}
          </div>

          {/* One dot per character typed */}
          <div aria-hidden="true" className="flex h-2 items-center justify-center gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`h-2 rounded-full border-hair transition-all ${
                  i < code.length ? "w-6 border-ink bg-sky-base" : "w-2 border-ink/30 bg-line"
                }`}
              />
            ))}
          </div>

          <div id="room-code-status" className="empty:hidden">
            {lookup && (
              <StatusBanner variant={lookup.variant} action={lookup.action}>
                {lookup.text}
              </StatusBanner>
            )}
          </div>
        </Panel>

        <Panel>
          <ProfileEditor name={name} onNameChange={setName} />
        </Panel>

        {connectionStatus === "reconnecting" && <ServerUnreachable />}

        {hostNotReady && <HostNotReady />}

        {error && !roomError && <StatusBanner variant="danger">{errorCopy(error)}</StatusBanner>}

        {/* On short phones it stays in view while the form scrolls behind it. */}
        <div className="short:sticky short:bottom-0 short:z-above short:-mx-4 short:px-4 short:py-4 short:glass-bar">
          <EnterRoomButton disabled={isJoinDisabled} busyText="Sneaking In..." />
        </div>
      </form>
    </div>
  );
}
