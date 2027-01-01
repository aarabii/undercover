import { useState, useEffect, useRef } from "react";
import { useGameStore, type Refusal } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import { getReservation, getStoredRoomCredentials } from "@/lib/storage";
import { roomCodeFromPath, showPlayAddress, showRoomAddress } from "@/lib/address";
import { useWakeLock } from "@/lib/wakeLock";
import { useScreenFocus } from "@/lib/useScreenFocus";
import { setMood } from "@/lib/ambientLight";
import { ErrorBoundary } from "@/components/common/ErrorScreen";
import RejoinScreen from "@/components/room/RejoinScreen";
import RoomNotices from "@/components/room/RoomNotices";
import CreateFlow from "@/components/room/CreateFlow";
import JoinFlow from "@/components/room/JoinFlow";
import MenuScreen from "@/components/screens/MenuScreen";
import PendingScreen from "@/components/screens/PendingScreen";
import StatusNoticeScreen from "@/components/screens/StatusNoticeScreen";
import LobbyScreen from "@/components/lobby/LobbyScreen";
import WaitingScreen from "@/components/screens/WaitingScreen";
import InGameScreen from "@/components/game/InGameScreen";
import { ROOM_CODE_LENGTH } from "@game/types";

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
  const { roomView, declined, kicked, replaced, roomClosed, refusal, hostNotReady } = useGameStore();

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

  const phase = terminal ? undefined : roomView?.phase;
  useEffect(() => setMood(phase), [phase]);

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
    if (terminal) return <StatusNoticeScreen onHome={() => goTo("menu")} />;

    if (roomView) {
      if (roomView.me.status === "pending") return <PendingScreen />;
      if (roomView.me.status === "waiting") return <WaitingScreen roomView={roomView} />;
      if (roomView.phase === "LOBBY") return <LobbyScreen roomView={roomView} />;
      return <InGameScreen roomView={roomView} />;
    }

    switch (route.mode) {
      case "rejoin":
        return <RejoinScreen code={route.code} hostNotReady={hostNotReady} onBack={backToMenu} />;
      case "create":
        return <CreateFlow initialCode={route.code} onBack={backToMenu} />;
      case "join":
        return <JoinFlow initialCode={route.code} isLockedCode={route.locked} onBack={backToMenu} />;
      default:
        return <MenuScreen onHost={() => goTo("create")} onJoin={() => goTo("join")} />;
    }
  };

  return (
    <>
      {inRoom && <RoomNotices />}
      <div ref={screenRef} className={fillsHeight ? "flex flex-1 flex-col" : "my-auto flex w-full flex-col py-4"}>
        {renderScreen()}
      </div>
    </>
  );
}
