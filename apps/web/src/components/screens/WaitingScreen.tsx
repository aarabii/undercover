import type { RoomView } from "@game/types";
import InGameScreen from "@/components/game/InGameScreen";

/** A spectator sees the same phase, clock and lineup as everyone else, with nothing to press. */
export default function WaitingScreen({ roomView }: { roomView: RoomView }) {
  return <InGameScreen roomView={roomView} />;
}
