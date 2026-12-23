import { useEffect, useState } from "react";
import type { RoomView } from "@game/types";
import { connection } from "@/lib/connection";
import { useGameStore } from "@/stores/gameStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LiveMessage } from "@/components/ui/live-message";
import { HelpCircle, Send, Loader2 } from "lucide-react";

const ANSWER_WAIT_MS = 6000;

type Attempt = "idle" | "sent" | "refused" | "lost";

const RETRY: Partial<Record<Attempt, string>> = {
  refused: "That didn't go through. Send it again.",
  lost: "No answer from the server. Send it again.",
};

export default function MrWhiteGuessScreen({ roomView }: { roomView: RoomView }) {
  const [guess, setGuess] = useState("");
  const [attempt, setAttempt] = useState<Attempt>("idle");
  const sent = attempt === "sent";
  const isVotedMrWhite = roomView.lastElimination?.eliminatedId === roomView.me.id;

  // An accepted guess ends this screen. Anything else has to hand the button back.
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => setAttempt("lost"), ANSWER_WAIT_MS);
    const stop = useGameStore.subscribe((state, before) => {
      if (state.error && state.error !== before.error) setAttempt("refused");
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [sent]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guess.trim();
    if (!trimmed || sent) return;
    setAttempt("sent");
    connection.mrWhiteGuess(trimmed);
  };

  if (!isVotedMrWhite) {
    return (
      <div className="w-full space-y-2 rounded-base border-[3px] border-black bg-paper p-5 text-center shadow-brutal">
        <Loader2 aria-hidden="true" className="mx-auto size-8 animate-spin text-ink" />
        <h2 className="font-heading text-xl font-black text-ink uppercase">Mr. White is Guessing...</h2>
        <p className="text-xs font-bold text-ink-muted">
          Hold your breath. If Mr. White cracks your secret word right now, all your detective work was for nothing.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-3 rounded-base border-[3px] border-black bg-paper p-4 text-center shadow-brutal">
      <div className="space-y-1">
        <HelpCircle aria-hidden="true" className="mx-auto size-8 text-ink" />
        <h2 className="font-heading text-2xl font-black text-ink uppercase">Final Guess!</h2>
        <p className="text-xs font-bold text-ink-muted">
          You've been caught, but you have one parting shot: guess the civilian word and you steal the entire match.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <Input
          type="text"
          aria-label="Your guess"
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="send"
          disabled={sent}
          value={guess}
          maxLength={50}
          onChange={(e) => setGuess(e.target.value)}
          placeholder="Enter your word guess"
          className="h-14 border-2 border-black bg-canvas text-center font-heading text-xl font-black text-ink uppercase placeholder:font-para placeholder:text-sm placeholder:normal-case"
        />
        {RETRY[attempt] && <p className="text-xs font-bold text-crimson-ink">{RETRY[attempt]}</p>}
        <Button type="submit" size="lg" disabled={!guess.trim() || sent} className="w-full gap-2">
          {sent ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
          {sent ? "Guess Sent" : "Submit Guess"}
        </Button>
        <LiveMessage message={RETRY[attempt] ?? ""} />
      </form>
    </div>
  );
}
