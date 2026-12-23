import type { RoomView } from "@game/types";
import RoomScreen from "@/components/common/RoomScreen";
import PhaseBar from "@/components/game/PhaseBar";
import RoleCard from "@/components/game/RoleCard";
import PlayerGrid from "@/components/game/PlayerGrid";
import HostBar from "@/components/game/HostBar";
import EliminationResultCard from "@/components/game/EliminationResultCard";
import MrWhiteGuessScreen from "@/components/game/MrWhiteGuessScreen";
import GameOverScreen from "@/components/game/GameOverScreen";
import { caughtMrWhite, missNews } from "@/components/game/news";

const NOTE = "rounded-base border-2 border-black bg-paper p-3 text-center";

/** Everything between Start Game and the rematch, for players and spectators alike. */
export default function InGameScreen({ roomView }: { roomView: RoomView }) {
  const { phase, me } = roomView;
  if (phase === "GAME_OVER") return <GameOverScreen roomView={roomView} />;

  const caught = phase === "ELIMINATION" && caughtMrWhite(roomView)?.id === me.id;
  const missed = missNews(roomView);

  return (
    // From lg the lineup gets its own column; the last row takes up its height.
    <RoomScreen className="gap-3 [@media(max-height:700px)]:gap-2 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_auto_auto_auto_1fr] lg:items-start lg:gap-x-6">
      <PhaseBar roomView={roomView} className="lg:col-start-1 lg:row-start-1" />

      <div className="empty:hidden lg:col-start-1 lg:row-start-2">
        {me.status === "waiting" ? (
          <div className={NOTE}>
            <h2 className="font-heading text-lg font-black text-ink uppercase">Round in Progress</h2>
            <p className="text-xs font-bold text-ink-muted">
              Grab some popcorn and watch the accusations fly. You're in from the next game.
            </p>
          </div>
        ) : me.status === "eliminated" && phase !== "MRWHITE_GUESS" ? (
          <p className={`${NOTE} text-sm font-bold text-ink`}>
            {caught ? "Caught. You get one guess at their word. Start thinking." : "You're out. Watch, and keep a straight face."}
          </p>
        ) : (
          phase !== "MRWHITE_GUESS" && <RoleCard card={me.card} className="!max-w-none" />
        )}
      </div>

      <div className="empty:hidden lg:col-start-1 lg:row-start-3">
        {phase === "ELIMINATION" && (
          <EliminationResultCard lastElimination={roomView.lastElimination} players={roomView.players} />
        )}
        {phase === "MRWHITE_GUESS" && <MrWhiteGuessScreen roomView={roomView} />}
        {phase === "DISCUSSION" && (missed || me.status === "active") && (
          <div className={`${NOTE} space-y-1 text-sm font-bold text-ink`}>
            {missed && <p className="font-black">{missed}</p>}
            {me.status === "active" && <p>Take turns giving one clue about your word. Don't say the word itself.</p>}
          </div>
        )}
      </div>

      <PlayerGrid roomView={roomView} className="lg:col-start-2 lg:row-span-5 lg:row-start-1" />

      <HostBar roomView={roomView} className="lg:col-start-1 lg:row-start-4" />
    </RoomScreen>
  );
}
