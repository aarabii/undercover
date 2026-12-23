import { useEffect, useRef, useState } from "react";
import { DEFAULT_ELIMINATION_SECONDS, DEFAULT_ROLE_REVEAL_SECONDS, type Phase, type RoomView } from "@game/types";
import GameCountdown, { useCountdown } from "@/components/game/GameCountdown";
import { missNews } from "@/components/game/news";
import { LiveMessage } from "@/components/ui/live-message";
import { pinBar } from "@/lib/pinnedBars";
import { useRescuedFocus } from "@/lib/useRescuedFocus";
import { cn } from "@/lib/utils";

const PHASES: Partial<Record<Phase, { name: string; colour: string }>> = {
  ROLE_REVEAL: { name: "Intel Drop", colour: "bg-sky-base" },
  DISCUSSION: { name: "Discussion", colour: "bg-lime-base" },
  VOTING: { name: "Voting", colour: "bg-rose-base" },
  ELIMINATION: { name: "The Verdict", colour: "bg-amber-base" },
  MRWHITE_GUESS: { name: "Last Chance", colour: "bg-crimson-tint" },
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
  const { name, colour } = PHASES[phase] ?? { name: "Game", colour: "bg-paper" };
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
        "sticky top-(--header-h,3.75rem) z-30 -mx-4 -mt-4 border-b-[3px] border-black px-4 py-1.5 text-left transition-colors duration-200 sm:mx-0 sm:mt-0 sm:rounded-base sm:border-[3px] sm:px-3 lg:static loose-bars:static",
        paused ? "bg-canvas-fade" : colour,
        className
      )}
    >
      {/* Wraps when large text leaves the clock no room beside the name. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <div className="min-w-[min(9rem,100%)] flex-1">
          <h1 ref={heading} tabIndex={-1} className="font-heading text-xl leading-6 font-black text-ink uppercase">
            {/* Remounted on each phase so the name lands with a jolt; the heading keeps focus. */}
            <span key={key} className="inline-block origin-left animate-in zoom-in-125 duration-200">
              {name}
            </span>
          </h1>
          <p className="text-xs leading-4 font-bold text-ink">
            Round {round}
            {isVoting && ` · ${voted} of ${voters} voted`}
            {paused && " · Paused"}
          </p>
        </div>
        <GameCountdown seconds={seconds} paused={Boolean(paused)} urgent={total > 10} />
      </div>
      <div aria-hidden="true" className="mt-1.5 h-2 [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:h-1.5 overflow-hidden rounded-full border-2 border-black bg-paper">
        <div
          className="h-full origin-left bg-ink transition-transform duration-200"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
      <LiveMessage message={`${name}. Round ${round}.${news && ` ${news}`}`} />
      <LiveMessage message={warned === key ? "10 seconds left" : ""} />
    </div>
  );
}
