import { useEffect, useState } from "react";
import type { RoomView } from "@game/types";
import { connection } from "@/lib/connection";
import NoticeCard from "@/components/common/NoticeCard";
import { useGameStore } from "@/stores/gameStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LiveMessage } from "@/components/ui/live-message";
import { Panel } from "@/components/ui/panel";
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
      <NoticeCard
        as="h2"
        icon={<Loader2 aria-hidden="true" className="size-8 animate-spin" />}
        title="Mr. White is Guessing..."
        text="Hold your breath. If Mr. White cracks your secret word right now, all your detective work was for nothing."
      />
    );
  }

  return (
    <Panel className="flex w-full flex-col gap-4 text-center">
      <div className="flex flex-col items-center gap-2">
        <HelpCircle aria-hidden="true" className="size-8" />
        <h2 className="type-title">Final Guess!</h2>
        <p className="text-ink-muted">
          You've been caught, but you have one parting shot: guess the civilian word and you steal the entire match.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
          className="type-title h-16 text-center text-title font-normal uppercase placeholder:font-para placeholder:text-body placeholder:normal-case"
        />
        {RETRY[attempt] && <p className="text-caption font-bold text-danger">{RETRY[attempt]}</p>}
        <Button type="submit" size="lg" disabled={!guess.trim() || sent}>
          {sent ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Send aria-hidden="true" className="size-4" />}
          {sent ? "Guess Sent" : "Submit Guess"}
        </Button>
        <LiveMessage message={RETRY[attempt] ?? ""} />
      </form>
    </Panel>
  );
}
