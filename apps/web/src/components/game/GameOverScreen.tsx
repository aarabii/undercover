import type { RoomView, WinReason } from "@game/types";
import AvatarTile from "@/components/common/AvatarTile";
import RoomScreen from "@/components/common/RoomScreen";
import HostBar from "@/components/game/HostBar";
import { LiveMessage } from "@/components/ui/live-message";
import { Trophy } from "lucide-react";

const WIN_REASONS: Record<WinReason, string> = {
  ALL_INFILTRATORS_ELIMINATED: "All infiltrators were eliminated! Peer pressure works. Respect.",
  INFILTRATORS_EQUAL_OR_GREATER:
    "Infiltrators survived to equal or outnumber the civilians! They walked so calmly through that interrogation you'd think they were innocent. They were not.",
  MR_WHITE_GUESSED: "Mr. White correctly guessed the civilian secret word! Absolute highway robbery on the final buzzer.",
};

const ROLES = {
  CIVILIAN: { label: "Civilian", colour: "bg-lime-base" },
  UNDERCOVER: { label: "Undercover", colour: "bg-sky-base" },
  MR_WHITE: { label: "Mr. White", colour: "bg-paper border-dashed" },
};

const CARD = "w-full rounded-base border-[3px] border-black bg-paper p-3 shadow-brutal sm:p-5";

export default function GameOverScreen({ roomView }: { roomView: RoomView }) {
  const summary = roomView.gameOver;
  if (!summary) return null;

  const civiliansWon = summary.winner === "CIVILIANS";
  const winner = civiliansWon ? "Civilians Win" : "Infiltrators Win";
  // Spectators had no part in this one.
  const played = roomView.players.filter((p) => summary.playerRoles[p.id]);
  const mine = summary.playerRoles[roomView.me.id]?.role;
  const verdict =
    mine &&
    `You were ${{ CIVILIAN: "a Civilian", UNDERCOVER: "the Undercover", MR_WHITE: "Mr. White" }[mine]}. You ${
      (mine === "CIVILIAN") === civiliansWon ? "won" : "lost"
    }.`;
  // Long words get the full width, or they break in the middle.
  const longWords = [summary.civilianWord, summary.undercoverWord].some((w) => w.split(/[\s-]/).some((part) => part.length > 9));

  return (
    // From lg the roster gets its own column, so who was who is visible without scrolling.
    <RoomScreen className="text-center lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:items-start lg:gap-x-6">
      <div
        data-testid="phase-bar"
        data-phase={roomView.phase}
        className={`-mx-4 -mt-4 space-y-1 border-b-[3px] border-black px-4 py-4 sm:mx-0 sm:mt-0 sm:border-[3px] lg:col-start-1 lg:row-start-1 ${civiliansWon ? "bg-lime-base" : "bg-sky-base"}`}
      >
        <div className="flex animate-in items-center justify-center gap-2 zoom-in-125 duration-200">
          <Trophy aria-hidden="true" className="size-7 shrink-0 fill-amber-base text-ink" />
          <h1 className="font-heading text-2xl font-black text-ink uppercase sm:text-4xl lg:text-2xl">{winner}</h1>
        </div>
        {verdict && <p className="font-heading text-base font-black text-ink">{verdict}</p>}
        <p className="mx-auto max-w-md text-sm font-bold text-ink">{WIN_REASONS[summary.reason]}</p>
        {/* Worded differently from the heading, so the result is on screen only once. */}
        <LiveMessage message={`Game over. The ${civiliansWon ? "civilians" : "infiltrators"} won.${verdict ? ` ${verdict}` : ""}`} />
      </div>

      <div className={`${CARD} lg:col-start-1 lg:row-start-2`}>
        <h2 className="mb-2 font-heading text-sm font-black text-ink uppercase">The Evidence</h2>
        <div className={`grid gap-3 ${longWords ? "grid-cols-1" : "grid-cols-[repeat(auto-fit,minmax(min(7rem,100%),1fr))]"}`}>
          {[
            ["Civilian Word", summary.civilianWord, "bg-lime-fade"],
            ["Undercover Word", summary.undercoverWord, "bg-sky-fade"],
          ].map(([label, word, colour]) => (
            <div key={label} className={`min-w-0 rounded-base border-2 border-black p-2 ${colour}`}>
              <span className="block text-xs font-bold text-ink">{label}</span>
              <span className="font-heading text-lg font-black text-ink select-all [overflow-wrap:anywhere]">{word}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={`${CARD} lg:col-start-2 lg:row-span-4 lg:row-start-1`}>
        <h2 className="mb-2 text-left font-heading text-sm font-black text-ink uppercase">Roster & True Roles</h2>
        <ul
          className={`grid gap-2 ${longWords ? "grid-cols-[repeat(auto-fill,minmax(min(8rem,100%),1fr))]" : "grid-cols-[repeat(auto-fill,minmax(min(5.5rem,100%),1fr))]"}`}
        >
          {played.map((player) => {
            const { role, word } = summary.playerRoles[player.id];
            return (
              <li key={player.id} className="flex min-w-0 flex-col items-center gap-1 rounded-base border-2 border-black bg-canvas px-0.5 py-1.5">
                <AvatarTile
                  avatar={player.avatar}
                  name={player.name}
                  isHost={player.isHost}
                  isMe={player.id === roomView.me.id}
                  size="md"
                />
                <span className={`rounded-tight border border-black px-1 text-xs font-bold whitespace-nowrap text-ink ${ROLES[role].colour}`}>
                  {ROLES[role].label}
                </span>
                {word && (
                  <span className="max-w-full text-center font-mono text-xs font-bold text-ink-muted [overflow-wrap:anywhere]">
                    "{word}"
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <HostBar roomView={roomView} className="lg:col-start-1 lg:row-start-3" />
    </RoomScreen>
  );
}
