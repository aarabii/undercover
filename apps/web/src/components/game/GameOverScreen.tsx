import type { RoomView, WinReason } from "@game/types";
import AvatarTile from "@/components/common/AvatarTile";
import { RoleTag } from "@/components/common/Tag";
import RoomScreen from "@/components/common/RoomScreen";
import HostBar from "@/components/game/HostBar";
import { LiveMessage } from "@/components/ui/live-message";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { hasLongWord } from "@/lib/longWords";
import { ROLES } from "@/lib/roles";
import { Trophy } from "lucide-react";

const WIN_REASONS: Record<WinReason, string> = {
  ALL_INFILTRATORS_ELIMINATED: "All infiltrators were eliminated! Peer pressure works. Respect.",
  INFILTRATORS_EQUAL_OR_GREATER:
    "Infiltrators survived to equal or outnumber the civilians! They walked so calmly through that interrogation you'd think they were innocent. They were not.",
  MR_WHITE_GUESSED: "Mr. White correctly guessed the civilian secret word! Absolute highway robbery on the final buzzer.",
};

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
  const longWords = hasLongWord(summary.civilianWord) || hasLongWord(summary.undercoverWord);

  return (
    // From lg the roster gets its own column, so who was who is visible without scrolling.
    <RoomScreen className="text-center lg:grid lg:grid-cols-[var(--game-sidebar)_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:items-start lg:gap-x-6">
      <div
        data-testid="phase-bar"
        data-phase={roomView.phase}
        className={`-mx-4 -mt-4 space-y-2 border-b-thick border-ink p-4 sm:mx-0 sm:mt-0 sm:rounded-base sm:border-thick lg:col-start-1 lg:row-start-1 ${ROLES[civiliansWon ? "CIVILIAN" : "UNDERCOVER"].fill}`}
      >
        <div className="flex animate-in items-center justify-center gap-2 zoom-in-125">
          <Trophy aria-hidden="true" className="size-8 shrink-0 fill-paper" />
          <h1 className="type-title">{winner}</h1>
        </div>
        {verdict && <p className="type-heading">{verdict}</p>}
        <p className="mx-auto max-w-md">{WIN_REASONS[summary.reason]}</p>
        {/* Worded differently from the heading, so the result is on screen only once. */}
        <LiveMessage message={`Game over. The ${civiliansWon ? "civilians" : "infiltrators"} won.${verdict ? ` ${verdict}` : ""}`} />
      </div>

      <Panel className="flex w-full flex-col gap-4 lg:col-start-1 lg:row-start-2">
        <PanelHeader title="The Evidence" />
        <div className={`grid gap-2 ${longWords ? "grid-cols-1" : "grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))]"}`}>
          {(
            [
              ["Civilian Word", summary.civilianWord, "CIVILIAN"],
              ["Undercover Word", summary.undercoverWord, "UNDERCOVER"],
            ] as const
          ).map(([label, word, role]) => (
            <Panel key={label} level="inset" tone={ROLES[role].tone} className="min-w-0 p-2">
              <span className="type-label block">{label}</span>
              <span className="type-title select-all wrap-anywhere">{word}</span>
            </Panel>
          ))}
        </div>
      </Panel>

      <Panel className="flex w-full flex-col gap-4 lg:col-start-2 lg:row-span-4 lg:row-start-1">
        <PanelHeader title="Roster & True Roles" className="text-left" />
        <ul
          className={`grid gap-2 ${longWords ? "grid-cols-[repeat(auto-fill,minmax(min(8rem,100%),1fr))]" : "grid-cols-[repeat(auto-fill,minmax(min(5.5rem,100%),1fr))]"}`}
        >
          {played.map((player) => {
            const { role, word } = summary.playerRoles[player.id];
            return (
              <Panel as="li" level="inset" tone="canvas" key={player.id} className="flex min-w-0 flex-col items-center gap-1 px-1 py-2">
                <AvatarTile
                  avatar={player.avatar}
                  name={player.name}
                  isHost={player.isHost}
                  isMe={player.id === roomView.me.id}
                  size="md"
                />
                <RoleTag role={role} />
                {word && (
                  <span className="type-code max-w-full text-center text-caption text-ink-muted wrap-anywhere">"{word}"</span>
                )}
              </Panel>
            );
          })}
        </ul>
      </Panel>

      <HostBar roomView={roomView} className="lg:col-start-1 lg:row-start-3" />
    </RoomScreen>
  );
}
