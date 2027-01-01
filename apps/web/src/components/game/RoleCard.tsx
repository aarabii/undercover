import type { CardView } from "@game/types";
import { useGameStore } from "@/stores/gameStore";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { Eye, EyeOff } from "lucide-react";
import { hasLongWord } from "@/lib/longWords";
import { ROLES } from "@/lib/roles";
import { cn } from "@/lib/utils";

// Closed by the store, not by an effect: the card must be shut before a new phase is painted,
// including phases that have no card on screen at all.
useGameStore.subscribe((state, before) => {
  const moved =
    state.roomView?.phase !== before.roomView?.phase || state.roomView?.round !== before.roomView?.round;
  if (moved && state.isInfoCardVisible) state.setInfoCardVisible(false);
});

const CARDS: Record<CardView["variant"], { title: string; text: string; fill: string }> = {
  // No role colour: this player has not been told which side they are on.
  WORD_ONLY: {
    title: "YOUR WORD",
    text: "Someone here has a different word, and it could be you. Listen before you commit.",
    fill: "bg-canvas-fade",
  },
  CIVILIAN: {
    title: "CIVILIAN",
    text: "This is the common word. Describe it without giving it away to Mr. White, and vote out anyone giving shady answers.",
    fill: ROLES.CIVILIAN.tint,
  },
  UNDERCOVER: {
    title: "UNDERCOVER",
    text: "Your word is slightly different from the civilians'. Blend in, pretend you belong, and deflect suspicion onto literally anyone else.",
    fill: ROLES.UNDERCOVER.tint,
  },
  MR_WHITE: {
    title: "YOU ARE MR. WHITE",
    text: "You have no word. You know nothing. Nod thoughtfully, drop a generic clue, and if they catch you, guess their word to steal victory.",
    fill: ROLES.MR_WHITE.tint,
  },
};

interface RoleCardProps {
  card?: CardView;
  /** True while looking at the card is the thing to do. */
  isMainAction: boolean;
}

export default function RoleCard({ card, isMainAction }: RoleCardProps) {
  const { isInfoCardVisible, setInfoCardVisible } = useGameStore();

  if (!card) return null;

  const { title, text, fill } = CARDS[card.variant] ?? CARDS.WORD_ONLY;

  return (
    <div className="select-none">
      <Button
        type="button"
        variant={isMainAction ? "primary" : "outline"}
        onClick={() => setInfoCardVisible(true)}
        className="h-auto min-h-12 w-full py-1 whitespace-normal short:min-h-10"
      >
        <Eye aria-hidden="true" className="size-4 shrink-0" />
        <span>Show Secret Info</span>
      </Button>

      <Dialog open={isInfoCardVisible} onOpenChange={setInfoCardVisible}>
        <DialogContent
          className="max-w-md"
          header={
            <DialogHeader
              title={title}
              titleTestId="role-card-title"
              description="Angle your screen down. Peeking eyes are everywhere."
              descriptionClassName="type-quip"
            />
          }
        >
          <div className="flex flex-col gap-4 text-center">
            {card.word ? (
              <Panel level="inset" data-testid="secret-word" className={cn("py-6 wrap-anywhere select-all", hasLongWord(card.word) ? "type-title" : "type-display", fill)}>
                {card.word}
              </Panel>
            ) : (
              <Panel level="inset" tone="blank" className="type-code text-balance text-ink-muted">
                [&nbsp;ABSOLUTELY NOTHING&nbsp;]
              </Panel>
            )}
            <p className="text-ink-muted">{text}</p>
            <p className="type-hint">(Auto-hides if you switch tabs)</p>
          </div>

          <Button type="button" variant="outline" size="lg" onClick={() => setInfoCardVisible(false)}>
            <EyeOff aria-hidden="true" className="size-6" />
            <span>Hide Secret Info</span>
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
