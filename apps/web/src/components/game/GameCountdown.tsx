import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { serverClock } from "@/lib/serverClock";

function secondsLeft(endsAt: number | null, serverNow: number, paused: { remainingMs: number } | null) {
  const offset = serverClock.offset(serverNow - Date.now());
  const ms = paused ? paused.remainingMs : endsAt ? endsAt - (Date.now() + offset) : 0;
  return Math.max(0, Math.ceil(ms / 1000));
}

export function useCountdown(endsAt: number | null, serverNow: number, paused: { remainingMs: number } | null) {
  const [, setTick] = useState(0);
  const timeLeft = secondsLeft(endsAt, serverNow, paused);

  useEffect(() => {
    if (paused || !endsAt) return;
    const interval = setInterval(() => setTick((tick) => tick + 1), 250);
    return () => clearInterval(interval);
  }, [endsAt, paused]);

  return timeLeft;
}

interface GameCountdownProps {
  seconds: number;
  paused: boolean;
  /** False for phases so short that every second of them would be marked urgent. */
  urgent: boolean;
}

export default function GameCountdown({ seconds, paused, urgent }: GameCountdownProps) {
  const isCritical = urgent && seconds <= 10 && seconds > 0 && !paused;

  return (
    <span
      role="timer"
      className={cn(
        "type-code min-w-24 shrink-0 rounded-base border-thin border-ink px-2 text-center text-display lg:min-w-36",
        paused ? "bg-canvas-fade text-ink-muted" : isCritical ? "bg-danger text-on-danger" : "bg-paper text-ink"
      )}
    >
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
