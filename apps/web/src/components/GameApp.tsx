import { useState, useEffect, useRef } from "react";
import { useGameStore, type Refusal } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import { getReservation, getStoredRoomCredentials } from "@/lib/storage";
import { roomCodeFromPath, showPlayAddress, showRoomAddress } from "@/lib/address";
import { useWakeLock } from "@/lib/wakeLock";
import { useScreenFocus } from "@/lib/useScreenFocus";
import { ErrorBoundary } from "@/components/common/ErrorScreen";
import RejoinScreen from "@/components/room/RejoinScreen";
import RoomNotices from "@/components/room/RoomNotices";
import CreateFlow from "@/components/room/CreateFlow";
import JoinFlow from "@/components/room/JoinFlow";
import PendingScreen from "@/components/screens/PendingScreen";
import StatusNoticeScreen from "@/components/screens/StatusNoticeScreen";
import LobbyScreen from "@/components/lobby/LobbyScreen";
import WaitingScreen from "@/components/screens/WaitingScreen";
import InGameScreen from "@/components/game/InGameScreen";
import { ROOM_CODE_LENGTH } from "@game/types";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BrandLogo } from "@/components/common/BrandLogo";
import { GiPadlock, GiEntryDoor } from "react-icons/gi";

interface Route {
  mode: "menu" | "create" | "join" | "rejoin";
  code: string;
  locked: boolean;
}

// Read before the first render, so a saved seat never flashes the join form
function readRoute(): Route {
  const to = (mode: Route["mode"], code = "", locked = false) => ({ mode, code, locked });
  const params = new URLSearchParams(window.location.search);
  // Stored before any form copies the old name
  const name = params.get("name")?.slice(0, 16);
  if (name) {
    const { profile, setProfile } = useGameStore.getState();
    setProfile({ ...profile, name });
  }
  const pathCode = roomCodeFromPath(window.location.pathname);
  if (pathCode) {
    const seat = getStoredRoomCredentials(pathCode);
    if (seat?.banned) return to("join", pathCode);
    if (seat) return to("rejoin", pathCode);
    if (getReservation(pathCode)) return to("create", pathCode);
    return to("join", pathCode, true);
  }
  const urlCode = params.get("code");
  if (urlCode) return to("join", urlCode.toUpperCase().slice(0, ROOM_CODE_LENGTH), true);
  const action = params.get("action");
  return to(action === "create" || action === "join" ? action : "menu");
}

export default function GameApp() {
  const [initialRoute] = useState(readRoute);
  return (
    <ErrorBoundary>
      <Screens initialRoute={initialRoute} />
    </ErrorBoundary>
  );
}

function Screens({ initialRoute }: { initialRoute: Route }) {
  const {
    roomView,
    declined,
    kicked,
    replaced,
    roomClosed,
    refusal,
    hostNotReady,
  } = useGameStore();

  const [route, setRoute] = useState(initialRoute);
  const [seenRefusal, setSeenRefusal] = useState<Refusal | null>(null);
  const terminal = Boolean(declined || kicked || replaced || roomClosed);
  const goTo = (mode: Route["mode"], code = "", locked = false) =>
    setRoute({ mode, code, locked });

  // Adjusted during render, so the screen we leave a room for is already right
  if (roomView && route.mode !== "menu") goTo("menu");
  if (refusal && refusal !== seenRefusal) {
    setSeenRefusal(refusal);
    const creator = refusal.isCreator && refusal.errorCode === "ROOM_NOT_FOUND";
    goTo(
      creator ? "create" : "join",
      refusal.roomCode,
      refusal.errorCode !== "ROOM_NOT_FOUND"
    );
  }

  useEffect(() => {
    if (route.mode === "rejoin") connection.connect(route.code);
  }, []);

  const roomCode = roomView?.code;
  useEffect(() => {
    if (terminal || refusal?.errorCode === "ROOM_NOT_FOUND") showPlayAddress();
    else if (roomCode) showRoomAddress(roomCode);
  }, [roomCode, terminal, refusal]);

  const [wasInRoom, setWasInRoom] = useState(false);
  useEffect(() => {
    if (roomView) return setWasInRoom(true);
    if (wasInRoom && !refusal && !terminal) showPlayAddress();
    setWasInRoom(false);
  }, [Boolean(roomView)]);

  useWakeLock(
    Boolean(
      roomView &&
        !terminal &&
        roomView.me.status !== "pending" &&
        roomView.phase !== "LOBBY" &&
        roomView.phase !== "GAME_OVER"
    )
  );

  const backToMenu = () => {
    connection.disconnect();
    useGameStore.getState().resetGame();
    showPlayAddress();
    goTo("menu");
  };

  const inRoom = !terminal && Boolean(roomView || route.mode === "rejoin");

  // One name per screen: a change of name moves focus, a change of data doesn't
  const screen = terminal
    ? "notice"
    : !roomView
      ? route.mode
      : roomView.me.status !== "active"
        ? roomView.me.status
        : roomView.phase === "LOBBY"
          ? "lobby"
          : "game";
  const fillsHeight = ["lobby", "game", "waiting", "eliminated"].includes(screen);
  const screenRef = useRef<HTMLDivElement>(null);
  useScreenFocus(screen, screenRef);

  const renderScreen = () => {
    // 1. Terminal / Disconnected / Notice states
    if (terminal) {
      return <StatusNoticeScreen onHome={() => goTo("menu")} />;
    }

    // 2. Connected Room View handling
    if (roomView) {
      // If pending host approval
      if (roomView.me.status === "pending") {
        return <PendingScreen />;
      }

      // If waiting spectator
      if (roomView.me.status === "waiting") {
        return <WaitingScreen roomView={roomView} />;
      }

      // Lobby Phase
      if (roomView.phase === "LOBBY") {
        return <LobbyScreen roomView={roomView} />;
      }

      // In-game Phases (ROLE_REVEAL, DISCUSSION, VOTING, ELIMINATION, MRWHITE_GUESS, GAME_OVER)
      return <InGameScreen roomView={roomView} />;
    }

    // 3. Pre-connection Flow States
    if (route.mode === "rejoin") {
      return <RejoinScreen code={route.code} hostNotReady={hostNotReady} onBack={backToMenu} />;
    }

    if (route.mode === "create") {
      return <CreateFlow initialCode={route.code} onBack={backToMenu} />;
    }

    if (route.mode === "join") {
      return <JoinFlow initialCode={route.code} isLockedCode={route.locked} onBack={backToMenu} />;
    }

    // 4. Default Menu Mode
    return renderMenu();
  };

  return (
    <>
      {inRoom && <RoomNotices />}
      <div ref={screenRef} className={fillsHeight ? "flex flex-1 flex-col" : "my-auto flex w-full flex-col py-4"}>
        {renderScreen()}
      </div>
    </>
  );

  function renderMenu() {
    return (
      <div className="mx-auto w-full max-w-md text-center font-para">
        <Card className="w-full text-left bg-paper border-[3px] border-black shadow-[6px_6px_0px_#000]">
          <CardHeader className="border-b-2 border-black pb-4">
            <div className="flex items-center justify-between">
              <div role="heading" aria-level={1}>
                <BrandLogo size="sm" showTagline={false} />
              </div>
              <Badge variant="primary" className="bg-amber-base text-ink">No Login</Badge>
            </div>
            <CardDescription className="text-xs font-bold text-ink-muted uppercase tracking-wider mt-1 font-mono">
              A game of trust, betrayal, and looking guilty for blinking.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-6">
            <Button
              type="button"
              size="lg"
              variant="primary"
              onClick={() => goTo("create")}
              className="w-full flex items-center justify-center gap-2"
            >
              <GiPadlock aria-hidden="true" className="size-5 shrink-0" />
              <span>Host a Room</span>
            </Button>

            <Button
              type="button"
              size="lg"
              variant="secondary"
              onClick={() => goTo("join")}
              className="w-full flex items-center justify-center gap-2"
            >
              <GiEntryDoor aria-hidden="true" className="size-5 shrink-0" />
              <span>Join Room by Code</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
}
