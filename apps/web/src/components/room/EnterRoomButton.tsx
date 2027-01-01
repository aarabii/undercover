import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGameStore, useIsConnecting } from "@/stores/gameStore";

interface EnterRoomButtonProps {
  disabled: boolean;
  /** Shown while the first connection is being made. */
  busyText: string;
}

/** The submit button of both ways into a room. */
export default function EnterRoomButton({ disabled, busyText }: EnterRoomButtonProps) {
  const { connectionStatus, hostNotReady } = useGameStore();
  const isBusy = useIsConnecting();

  return (
    <Button type="submit" size="lg" disabled={disabled} className="w-full">
      {isBusy ? (
        <>
          <Loader2 className="size-6 animate-spin" />
          <span>
            {connectionStatus === "reconnecting" ? "Still Trying..." : hostNotReady ? "Waiting on the Host..." : busyText}
          </span>
        </>
      ) : (
        <>
          <span>Go to the Room</span>
          <ArrowRight className="size-6" />
        </>
      )}
    </Button>
  );
}
