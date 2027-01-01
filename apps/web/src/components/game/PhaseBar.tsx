import { useEffect, useRef, useState } from "react";
import { DEFAULT_ELIMINATION_SECONDS, DEFAULT_ROLE_REVEAL_SECONDS, type Phase, type RoomView } from "@game/types";
import GameCountdown, { useCountdown } from "@/components/game/GameCountdown";
import { missNews } from "@/components/game/news";
import { LiveMessage } from "@/components/ui/live-message";
import { pinBar } from "@/lib/pinnedBars";
import { useRescuedFocus } from "@/lib/useRescuedFocus";
import { cn } from "@/lib/utils";

const PHASES: Partial<Record<Phase, { name: string; fill: string }>> = {
  ROLE_REVEAL: { name: "Intel Drop", fill: "bg-sky-tint" },
  DISCUSSION: { name: "Discussion", fill: "bg-sky-base" },
  VOTING: { name: "Voting", fill: "bg-amber-base" },
  ELIMINATION: { name: "The Verdict", fill: "bg-amber-tint" },
  MRWHITE_GUESS: { name: "Last Chance", fill: "bg-paper" },
};

function phaseSeconds({ phase, settings }: RoomView): number {
  switch (phase) {
    case "ROLE_REVEAL":
      return DEFAULT_ROLE_REVEAL_SECONDS;
    case "DISCUSSION":
      return settings.discussionSeconds;
    case "VOTING":
      return settings.votingSeconds;
    case "ELIMINATION":
      return DEFAULT_ELIMINATION_SECONDS;
    default:
      return settings.mrWhiteGuessSeconds;
  }
}

/** The one place that says where the game is: phase, round, time and progress. */
export default function PhaseBar({ roomView, className }: { roomView: RoomView; className?: string }) {
  const { phase, round, paused, endsAt, serverNow } = roomView;
  const { name, fill } = PHASES[phase] ?? { name: "Game", fill: "bg-paper" };
  const seconds = useCountdown(endsAt, serverNow, paused);
  const total = phaseSeconds(roomView);
  const key = `${phase}-${round}`;

  const [warned, setWarned] = useState("");
  if (warned !== key && !paused && seconds > 0 && seconds <= 10 && total > 10) setWarned(key);

  const heading = useRef<HTMLHeadingElement>(null);
  useRescuedFocus(key, heading);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => (bar.current ? pinBar(bar.current) : undefined), []);
  const news = missNews(roomView);

  const voted = roomView.votedCount ?? 0;
  const voters = roomView.totalVoters ?? 0;
  const isVoting = phase === "VOTING";
  const progress = Math.min(1, isVoting ? voted / Math.max(1, voters) : seconds / total);

  return (
    <div
      ref={bar}
      data-testid="phase-bar"
      data-phase={phase}
      className={cn(
        "sticky top-(--header-h) z-bar -mx-4 -mt-4 border-b-thick border-ink px-4 py-2 text-left transition-colors sm:mx-0 sm:mt-0 sm:rounded-base sm:border-thick lg:static loose-bars:static",
        paused ? "bg-canvas-fade" : fill,
        className
      )}
    >
      {/* Wraps when large text leaves the clock no room beside the name. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <div className="min-w-[min(9rem,100%)] flex-1">
          <h1 ref={heading} tabIndex={-1} className="type-title">
            {/* Remounted on each phase so the name lands with a jolt; the heading keeps focus. */}
            <span key={key} className="inline-block origin-left animate-in zoom-in-125">
              {name}
            </span>
          </h1>
          <p className="text-caption font-bold">
            Round {round}
            {isVoting && ` · ${voted} of ${voters} voted`}
            {paused && " · Paused"}
          </p>
        </div>
        <GameCountdown seconds={seconds} paused={Boolean(paused)} urgent={total > 10} />
      </div>
      <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full border-thin border-ink bg-paper short:mt-1">
        <div
          className="h-full origin-left bg-ink transition-transform"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
      <LiveMessage message={`${name}. Round ${round}.${news && ` ${news}`}`} />
      <LiveMessage message={warned === key ? "10 seconds left" : ""} />
    </div>
  );
}
